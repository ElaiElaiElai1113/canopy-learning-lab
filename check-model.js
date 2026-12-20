// Optional local integration run. The normal suite never calls a model.
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { start } from "./server.js";
const app = await start(0, { model: true });
async function act(action, data, persona = "reed") {
  const r = await fetch(app.url + "/studio/api", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, request: randomUUID(), persona, ...data }),
  });
  assert.equal(r.status, 200);
  return (await r.json()).result;
}
try {
  const item = await act("import", {
    title: "Survey",
    track: "field",
    text: "Mangrove roots slow tidal currents and trap fine sediment.\nTo measure sediment, compare markers before and after each high tide.",
  });
  const q = {
    agent: "advisor",
    text: "How do mangrove roots help trap sediment?",
  };
  assert.equal((await act("run", q)).engine, "Abstained");
  await act("approve", { id: item.id });
  const response = await act("run", q);
  assert.equal(
    response.retrieval,
    "Keyword + vector rerank",
    "Requires local Ollama embedding support",
  );
  assert.equal(
    response.engine,
    "Qwen 2.5 · 3B",
    "No validated local answer. Check Ollama and model availability.",
  );
  assert.match(response.body, /\[[12]\]$/);
  assert.equal((await act("run", q, "fern")).engine, "Abstained");
  console.log(
    "Verified local generation, vector ranking, citation bounds and learner separation.",
  );
} finally {
  await app.close();
}
