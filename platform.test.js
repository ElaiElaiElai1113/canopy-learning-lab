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
test("staged interviews require review and applied context belongs to the learner", async () => {
  assert.equal((await act("profile", { text: "" })).status, 400);
  const d = await act("run", {
    agent: "interview",
    text: "Train the tide crew",
  });
  assert.equal(d.status, 200);
  assert.equal(
    (await act("state")).events.some((e) => e.kind === "profile"),
    false,
  );
  await act("profile", { text: "Map ten sites" });
  assert.equal((await act("state", "", "fern")).events.length, 0);
});
test("transcript approval, ranking, track isolation and unsupported questions", async () => {
  const source = {
    title: "Morning survey",
    text: "09:00 Mira: Always carry a blue quadrat.\n09:30 Leo: Walk slowly along the transect.",
    track: "field",
  };
  assert.equal((await act("import", source, "fern")).status, 403);
  const item = await act("import", source);
  assert.equal(item.result.parts, 2);
  const ask = { agent: "advisor", text: "quadrat" };
  assert.equal((await act("run", ask)).result.sources.length, 0);
  assert.equal(
    (await act("approve", { id: item.result.id }, "fern")).status,
    403,
  );
  await act("approve", { id: item.result.id });
  const out = await act("run", ask);
  assert.match(out.result.sources[0].excerpt, /blue quadrat/);
  assert.equal((await act("run", ask, "fern")).result.sources.length, 0);
  assert.equal(
    (await act("run", { ...ask, text: "astronomy" })).result.sources.length,
    0,
  );
});
test("lesson publication rolls into the catalog and completion awards once", async () => {
  const unit = {
    title: "Dunes",
    text: "Observe sand ripples.",
    track: "field",
    course: "Landforms",
    module: "Coast",
  };
  assert.equal((await act("publish", unit, "fern")).status, 403);
  const { result } = await act("publish", unit);
  assert.ok((await act("state")).lessons.some((l) => l.id === result.id));
  assert.equal((await act("complete", { id: result.id }, "fern")).status, 403);
  const replies = await Promise.all([
    act("complete", { id: result.id }),
    act("complete", { id: result.id }),
  ]);
  assert.deepEqual(replies.map((r) => r.status).sort(), [200, 409]);
  assert.equal(
    (await act("state")).events.filter((e) => e.kind === "complete").length,
    1,
  );
});
test("concurrent generations share one charge, changed payload conflicts, quota enforced", async () => {
  const call = { agent: "writer", text: "Low tide", request: randomUUID() };
  const runs = await Promise.all(
    Array.from({ length: 8 }, () => act("run", call, "fern")),
  );
  assert.equal(runs.filter((x) => x.replayed).length, 7);
  assert.equal(
    (await act("run", { ...call, text: "new" }, "fern")).status,
    409,
  );
  assert.equal((await act("state", {}, "fern")).spent, 1);
  assert.equal((await act("run", { agent: "rogue", text: "x" })).status, 400);
  const more = await Promise.all(
    Array.from({ length: 5 }, () =>
      act("run", { agent: "writer", text: "Survey" }, "fern"),
    ),
  );
  assert.equal(more.filter((x) => x.status === 429).length, 3);
});
test("one weekly check-in and one task, even across repeated submissions", async () => {
  const times = await Promise.all([
    act("schedule", { zone: "Asia/Manila" }),
    act("schedule", { zone: "Asia/Manila" }),
  ]);
  assert.deepEqual(times.map((x) => x.status).sort(), [200, 409]);
  const task = { text: "Collect observations" };
  assert.equal((await act("task", task)).status, 200);
  assert.equal((await act("task", task)).status, 409);
  assert.equal((await act("task", task, "fern")).status, 409);
});
test("replayed provider events and uncertain delivery never cause a second dispatch", async () => {
  const evt = { external: "sample-09", channel: "CRM", text: "Reserve a tour" };
  const requests = await Promise.all([
    act("receive", evt),
    act("receive", evt),
  ]);
  assert.deepEqual(requests.map((x) => x.status).sort(), [200, 409]);
  const id = requests.find((x) => x.status === 200).result.id;
  assert.equal((await act("dispatch", { id }, "fern")).status, 403);
  const send = await act("dispatch", { id, lost: true });
  assert.equal(send.result.delivery, "uncertain");
  assert.equal((await act("dispatch", { id })).status, 409);
  assert.equal((await act("verify", { id })).result.delivery, "confirmed");
});
test("review queue enforces separate authors and reviewers", async () => {
  const item = await act("submit", { text: "Tide club proposal" }, "fern");
  assert.equal(
    (await act("review", { id: item.result.id, decision: "approved" }, "fern"))
      .status,
    403,
  );
  assert.equal(
    (await act("review", { id: item.result.id, decision: "approved" })).status,
    200,
  );
  assert.equal(
    (await act("review", { id: item.result.id, decision: "approved" })).status,
    409,
  );
});
test("a structured answer must point to a real passage, even if the model invents a citation", async () => {
  const { grounded } = await import("./inference.js");
  const docs = [{ excerpt: "Mud collects at the roots." }];
  assert.equal(
    grounded('{"answer":"Roots slow the flow.","source":1}', docs),
    "Roots slow the flow. [1]",
  );
  for (const bad of [
    "{}",
    '{"source":7,"answer":"Unknown"}',
    '{"source":1,"answer":"See [9]"}',
    '{"source":0,"answer":"Guess"}',
  ])
    assert.throws(() => grounded(bad, docs));
});
test("expedition check-ins persist across accounts but one daily reward cannot be claimed twice", async () => {
  assert.equal((await act("visit", { site: "unknown" })).status, 400);
  await act("visit", { site: "River" }, "fern");
  assert.ok(
    (await act("state")).crew.some(
      (c) => c.site === "River" && c.learner === "fern",
    ),
  );
  const claims = await Promise.all([
    act("mission", { text: "Plot 1" }),
    act("mission", { text: "Plot 2" }),
  ]);
  assert.deepEqual(claims.map((x) => x.status).sort(), [200, 409]);
});
test("a draft pack needs two reviewed fields and stores each revision separately", async () => {
  assert.equal((await act("pack", { text: "unreviewed" })).status, 400);
  const payload = { invitation: "Bring boots.", confirmation: "Meet at 9." };
  assert.equal((await act("pack", payload)).status, 200);
  assert.equal(
    (await act("pack", { ...payload, confirmation: "Meet at 10." })).status,
    200,
  );
  const versions = (await act("state")).events.filter((e) => e.kind === "pack");
  assert.deepEqual(
    versions.map((e) => e.result.confirmation),
    ["Meet at 10.", "Meet at 9."],
  );
});
test("an operator cannot forge a peer response as a learner or resolve their own submission", async () => {
  const r = await act(
    "question",
    { text: "How does the tide change?" },
    "fern",
  );
  assert.equal(
    (await act("review", { id: r.result.id, decision: "approved" })).status,
    400,
  );
  const peer = {
    id: r.result.id,
    decision: "accepted",
    text: "Compare the shore at noon.",
  };
  assert.equal((await act("review", peer, "fern")).status, 403);
  assert.equal((await act("review", peer)).status, 200);
  assert.match(
    (await act("state", {}, "fern")).board.find((b) => b.id === r.result.id)
      .response,
    /^AI peer · /,
  );
  assert.equal(
    (await act("question", { text: "My own question" })).status,
    403,
  );
});
test("the evaluator ignores production directions and signups cannot exceed visits", async () => {
  const score = await act("evaluate", {
    text: "# Opening\n[Waves at night] Swim at noon.",
  });
  assert.equal(score.result.spoken, 3);
  assert.equal(score.result.passed, false);
  assert.equal(
    (await act("metrics", { visits: 10, bookings: 11, attended: 10 })).status,
    400,
  );
  assert.deepEqual(
    (await act("metrics", { visits: 160, bookings: 40, attended: 12 })).result,
    {
      visits: 160,
      bookings: 40,
      attended: 12,
      bookingRate: 25,
      attendance: 30,
    },
  );
});
test("the same retry after an injected timeout returns the existing study version", async () => {
  const revision = {
    text: "Third visit",
    loseReply: true,
    request: randomUUID(),
  };
  assert.equal((await act("revision", revision)).status, 504);
  const retry = await act("revision", revision);
  assert.equal(retry.replayed, true);
  assert.equal(
    (await act("state")).events.filter(
      (e) => e.kind === "revision" && e.result.text === revision.text,
    ).length,
    1,
  );
});
