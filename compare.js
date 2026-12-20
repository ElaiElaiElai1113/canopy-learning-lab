import { database } from "./database.js";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";

const vector =
  "setweight(to_tsvector('english', title), 'A') || setweight(to_tsvector('english', excerpt), 'B')";
const query = (expr) => `SELECT id, ts_rank((${expr}), q) AS score
 FROM lessons, plainto_tsquery('english','estuary') q
 WHERE (${expr}) @@ q ORDER BY score DESC, id`;
const variants = { parsed: query(vector), stored: query("terms") };
export async function compare(size = 1200, samples = 8) {
  const db = await database(size);
  const report = [];
  try {
    for (const persona of ["fern", "reed"]) {
      await db.transaction(persona, async (client) => {
        const sums = { parsed: 0, stored: 0 };
        let reference;
        // Warm both paths, alternate order, and check every ordered result.
        for (let i = -1; i < samples; i++) {
          const order = i % 2 ? ["parsed", "stored"] : ["stored", "parsed"];
          for (const version of order) {
            const start = performance.now();
            const { rows } = await client.query(variants[version]);
            const elapsed = performance.now() - start;
            if (i >= 0) sums[version] += elapsed;
            reference ??= rows;
            assert.deepEqual(rows, reference);
          }
        }
        assert.ok(reference.length);
        report.push({
          persona,
          samples,
          matches: reference.length,
          equal: true,
          parsedMs: sums.parsed / samples,
          storedMs: sums.stored / samples,
        });
      });
    }
    return report;
  } finally {
    await db.close();
  }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href)
  console.table(await compare());
