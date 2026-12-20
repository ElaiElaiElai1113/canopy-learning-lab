import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { start } from "./server.js";
let app;
before(async () => {
  app = await start(0);
});
after(async () => {
  await app?.close();
});
async function call(action, fields = {}, persona = "fern") {
  const res = await fetch(app.url + "/" + action, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ persona, ...fields }),
  });
  return { code: res.status, ...(await res.json()) };
}
const search = (persona, q = "mangrove") => call("search", { q }, persona);
const save = { lesson: 1, request: "note-0001", body: "Watch the tide." };
test("same query returns only published, enrolled sources and grounded excerpts", async () => {
  const pro = await search("reed");
  assert.deepEqual(pro.lessons.map((x) => x.id).sort(), [1, 2]);
  const free = await search("fern");
  assert.deepEqual(
    free.lessons.map((x) => x.id),
    [1],
  );
  assert.match(free.lessons[0].excerpt, /mangrove/i);
  assert.deepEqual((await search("fern", "alpine")).lessons, []);
  assert.deepEqual((await search("reed", "unpublished")).lessons, []);
});
test("rejects unknown identities, malformed requests and direct writes to hidden lessons", async () => {
  assert.equal((await search("owner")).code, 403);
  assert.equal((await search("fern", " ")).code, 400);
  assert.equal((await call("notes", { ...save, body: "" })).code, 400);
  assert.equal((await call("notes", { ...save, lesson: 2 })).code, 403);
  assert.deepEqual((await call("list")).notes, []);
});
test("a lost acknowledgement leaves one durable note and an exact retry returns it", async () => {
  const a = await call("notes", { ...save, loseReply: true });
  assert.equal(a.code, 504);
  const b = await call("notes", save);
  assert.equal(b.code, 200);
  assert.equal(b.replayed, true);
  const visible = (await call("list")).notes;
  assert.equal(visible.length, 1);
  assert.equal(visible[0].id, b.id);
  assert.equal(visible[0].body, save.body);
  assert.equal((await call("notes", { ...save, body: "Changed" })).code, 409);
  assert.equal((await call("list")).notes[0].body, save.body);
  assert.deepEqual((await call("list", {}, "reed")).notes, []);
});
test("parallel retries converge per learner, even with the same request ID", async () => {
  const results = await Promise.all(
    Array.from({ length: 16 }, (_, i) =>
      call("notes", { ...save, request: "note-0002" }, i % 2 ? "fern" : "reed"),
    ),
  );
  assert.equal(results.filter((x) => x.code === 201).length, 2);
  assert.equal(results.filter((x) => x.replayed).length, 14);
  assert.equal(new Set(results.map((x) => x.id)).size, 2);
  assert.equal((await call("list", {}, "reed")).notes.length, 1);
});
test("competing payloads for one ID cannot replace a committed note", async () => {
  const write = (body) =>
    call("notes", { ...save, request: "race-003", body }, "reed");
  const replies = await Promise.all([write("High tide"), write("Low tide")]);
  assert.deepEqual(replies.map((r) => r.code).sort(), [201, 409]);
  const saved = (await call("list", {}, "reed")).notes.filter(
    (n) => n.body.endsWith("tide") && !n.body.endsWith("."),
  );
  assert.equal(saved.length, 1);
  assert.equal(
    saved[0].body,
    replies[0].code === 201 ? "High tide" : "Low tide",
  );
});
test("the search comparison keeps ordering identical and checks both roles", async () => {
  const { compare } = await import("./compare.js");
  const report = await compare(40, 2);
  assert.deepEqual(
    report.map((x) => x.persona),
    ["fern", "reed"],
  );
  for (const row of report) {
    assert.equal(row.samples, 2);
    assert.equal(row.equal, true);
    assert.ok(row.storedMs > 0 && row.parsedMs > 0);
  }
  assert.ok(report[0].matches < report[1].matches);
});
