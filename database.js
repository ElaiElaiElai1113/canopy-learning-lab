import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { Pool, Client } from "pg";

// A fresh, socket-only cluster. Never connect to the developer's database.
export async function database(fixtureSize = 0) {
  const dir = mkdtempSync("/tmp/canopy-");
  const data = dir + "/data";
  const args = ["-D", data];
  const connect = (user) => ({
    host: dir,
    port: 55439,
    user,
    database: "postgres",
  });
  const run = (tool, ...args) =>
    execFileSync(tool, args, {
      env: { PATH: process.env.PATH, LC_ALL: "C" },
      stdio: "pipe",
    });
  let running = false;
  const pool = new Pool(connect("reader"));
  async function close() {
    await pool.end();
    if (running) run("pg_ctl", ...args, "-m", "fast", "-w", "stop");
    rmSync(dir, { recursive: true });
  }
  try {
    run(
      "initdb",
      ...args,
      "-U",
      "owner",
      "--encoding=UTF8",
      "--auth-local=trust",
      "--auth-host=reject",
    );
    run(
      "pg_ctl",
      ...args,
      "-l",
      dir + "/server.log",
      "-o",
      `-k ${dir} -p 55439 -h ''`,
      "-w",
      "start",
    );
    running = true;
    const owner = new Client(connect("owner"));
    await owner.connect();
    try {
      await owner.query(
        readFileSync(new URL("./schema.sql", import.meta.url), "utf8"),
      );
      if (fixtureSize) {
        await owner.query(
          `INSERT INTO lessons (id,title,excerpt,published,track)
    SELECT i+10, 'Survey '||i, repeat('Record waves and shoreline changes. ',40) ||
      CASE WHEN i%5=0 THEN 'Estuary' ELSE 'Coast' END,
      i%7 <> 0, CASE WHEN i%2=0 THEN 'field' ELSE 'open' END
    FROM generate_series(1,$1::integer) i`,
          [fixtureSize],
        );
        await owner.query("ANALYZE lessons");
      }
    } finally {
      await owner.end();
    }
  } catch (error) {
    await close();
    throw error;
  }
  async function transaction(persona, fn) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('lab.learner',$1,true)", [persona]);
      const value = await fn(client);
      await client.query("COMMIT");
      return value;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
  return { transaction, close };
}
