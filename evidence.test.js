import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { start } from "./server.js";
let app;
before(async () => {
  app = await start(0, { model: false });
});
after(async () => {
  await app?.close();
});
async function act(action, fields = {}, persona = "reed") {
  const r = await fetch(app.url + "/studio/api", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ persona, action, request: randomUUID(), ...fields }),
  });
  return { status: r.status, ...(await r.json()) };
}
test("only one hold wins, a lost settlement can be retried but never changed", async () => {
  const round = randomUUID();
  const reserve = () => act("reserve", { round });
  const rs = await Promise.all([reserve(), reserve()]);
  assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409]);
  const { id, held } = rs.find((r) => r.status === 200).result;
  assert.equal(held, 6);
  assert.equal((await act("settle", { id, used: 2 }, "fern")).status, 403);
  assert.equal((await act("settle", { id, used: 7 })).status, 400);
  const packet = { id, used: 4, loseReply: true };
  assert.equal((await act("settle", packet)).status, 504);
  const copies = await Promise.all([
    act("settle", packet),
    act("settle", { id, used: 4 }),
  ]);
  for (const r of copies) {
    assert.equal(r.replayed, true);
    assert.equal(r.result.used + r.result.released, held);
  }
  assert.equal((await act("settle", { id, used: 2 })).status, 409);
  assert.equal((await reserve()).status, 409);
  assert.equal(
    (await act("state")).events.filter(
      (e) => e.kind === "settle" && e.result.id === id,
    ).length,
    1,
  );
});
test("expiry closes a session, a late event cannot reopen it", async () => {
  const {
    result: { id },
  } = await act("reserve", { round: randomUUID() });
  const closed = await act("expire", { id });
  assert.equal(closed.result.released, 6);
  assert.equal((await act("settle", { id, used: 1 })).status, 409);
  const next = (await act("reserve", { round: randomUUID() })).result.id;
  const race = await Promise.all([
    act("settle", { id: next, used: 3 }),
    act("expire", { id: next }),
  ]);
  assert.deepEqual(race.map((x) => x.status).sort(), [200, 409]);
});
test("agent receipts after interruption are scoped to the original role and learner", async () => {
  const request = randomUUID(),
    agent = "writer",
    text = "Thursday shore patrol";
  assert.equal(
    (await act("run", { agent, text, request, loseReply: true })).status,
    504,
  );
  const lookup = (a, p) => act("receipt", { agent: a, request }, p);
  assert.equal((await lookup(agent, "fern")).status, 404);
  assert.equal((await lookup("editor")).status, 404);
  const r = await lookup(agent);
  assert.equal(r.status, 200);
  assert.equal(r.result.agent, agent);
  assert.equal((await act("run", { agent, text, request })).replayed, true);
  assert.equal(
    (await act("state")).events.filter((e) => e.kind === "run").length,
    1,
  );
});
test("evaluations log three separate cases and detect a plausible wrong answer", async () => {
  const r = await act("audit");
  assert.equal(r.status, 200);
  assert.deepEqual(
    r.result.cases.map((c) => c.decision),
    ["supported", "abstain", "review"],
  );
  assert.ok(r.result.cases.every((c) => c.pass));
  const { grade } = await import("./judgment.js");
  const conflict = { source: "Tide B", before: 40, after: 60, target: 75 };
  assert.equal(
    grade(conflict, {
      decision: "supported",
      source: "Tide B",
      before: 40,
      after: 60,
    }).pass,
    false,
  );
  assert.equal(
    grade(conflict, {
      decision: "review",
      source: "Tide A",
      before: 40,
      after: 60,
    }).pass,
    false,
  );
  assert.equal(
    grade(conflict, {
      decision: "review",
      source: "Tide B",
      before: 75,
      after: 60,
    }).pass,
    false,
  );
  assert.equal(
    grade(null, {
      decision: "abstain",
      source: "Tide A",
      before: null,
      after: null,
    }).pass,
    false,
  );
});
test("specialists enforce access, require a saved worksheet and snapshot it", async () => {
  assert.equal(
    (await act("run", { agent: "scout", text: "Tides" }, "fern")).status,
    403,
  );
  assert.equal(
    (await act("run", { agent: "briefing", text: "Report" })).status,
    409,
  );
  await act("metrics", { visits: 40, bookings: 20, attended: 7 });
  const r = await act("run", { agent: "briefing", text: "Report" });
  assert.equal(r.result.worksheet.attendance, 35);
  assert.equal(
    (await act("run", { agent: "outreach", text: "Tides", channel: "unknown" }))
      .status,
    400,
  );
  for (const agent of ["scout", "offer", "outreach", "script", "followup"]) {
    const resp = await act("run", { agent, text: "Tides", channel: "SMS" });
    assert.equal(resp.status, 200);
    assert.ok(resp.result.body);
  }
});
test("withdrawn documents disappear from new retrieval attempts", async () => {
  const id = (
    await act("import", {
      title: "Reef",
      text: "Corals build reefs.",
      track: "open",
    })
  ).result.id;
  await act("approve", { id });
  assert.equal((await act("withdraw", { id }, "fern")).status, 403);
  assert.equal((await act("withdraw", { id })).status, 200);
  assert.equal(
    (await act("run", { agent: "advisor", text: "Corals" })).result.engine,
    "Abstained",
  );
});
test("feedback belongs to the run owner and concurrent votes count once", async () => {
  const r = await act("run", { agent: "advisor", text: "tides" });
  assert.equal(r.status, 200);
  const id = (await act("state")).events[0].id;
  assert.equal(
    (await act("feedback", { id, vote: "review" }, "fern")).status,
    403,
  );
  const race = await Promise.all(
    ["review", "helpful"].map((vote) => act("feedback", { id, vote })),
  );
  assert.deepEqual(race.map((x) => x.status).sort(), [200, 409]);
});
test("a manual weekly reminder honors opt-out and cannot deliver twice", async () => {
  assert.equal((await act("reminder")).status, 409);
  await act("schedule", { zone: "UTC" });
  assert.equal((await act("reminder")).status, 409);
  await act("preference", { enabled: true });
  const rs = await Promise.all([act("reminder"), act("reminder")]);
  assert.deepEqual(rs.map((x) => x.status).sort(), [200, 409]);
  await act("preference", { enabled: false });
  assert.equal((await act("reminder")).status, 409);
});
test("deactivating a simulated connector stops new intake and queued deliveries", async () => {
  const fields = { channel: "Chat", external: "survey", text: "Meeting" };
  const id = (await act("receive", fields)).result.id;
  assert.equal(
    (await act("connector", { channel: "Chat", enabled: false }, "fern"))
      .status,
    403,
  );
  await act("connector", { channel: "Chat", enabled: false });
  assert.equal((await act("dispatch", { id })).status, 403);
  assert.equal(
    (await act("receive", { ...fields, external: "survey2" })).status,
    403,
  );
  await act("connector", { channel: "Chat", enabled: true });
  assert.equal((await act("dispatch", { id })).status, 200);
});
test("a model cannot replace computed attendance with the booking rate", async () => {
  const { buildBriefing } = await import("./inference.js");
  const worksheet = { bookingRate: 25, attendance: 30 };
  const report = buildBriefing(worksheet, "Attendance rate is 25%.");
  assert.match(report, /Attendance 30%/);
  assert.doesNotMatch(report, /is 25%/);
  assert.match(
    buildBriefing({ ...worksheet, attendance: null }, "survey"),
    /Attendance unknown/,
  );
});
