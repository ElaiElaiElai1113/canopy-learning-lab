import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { platform } from "./platform.js";
import { database } from "./database.js";

async function processRequest(client, path, { q, lesson, request, body }) {
  if (path === "/list") {
    const { rows } = await client.query(
      "SELECT id,lesson,body FROM notes ORDER BY id DESC",
    );
    return [200, { notes: rows }];
  }
  if (path === "/search") {
    if (typeof q !== "string" || !q.trim() || q.length > 80) return [400];
    const { rows } = await client.query(
      `SELECT id, title, excerpt
   FROM lessons, plainto_tsquery('english',$1) query
   WHERE terms @@ query ORDER BY ts_rank(terms,query) DESC,id LIMIT 5`,
      [q],
    );
    return [200, { lessons: rows }];
  }
  if (path !== "/notes") return [404];
  if (
    !Number.isSafeInteger(lesson) ||
    lesson < 1 ||
    lesson > 2147483647 ||
    typeof request !== "string" ||
    !/^[a-zA-Z0-9-]{8,64}$/.test(request) ||
    typeof body !== "string" ||
    !body.trim() ||
    body.length > 240 ||
    body.includes("\0")
  )
    return [400];
  const { rows } = await client.query(
    `INSERT INTO notes (request,lesson,body)
  VALUES ($1,$2,$3) ON CONFLICT (learner,request) DO NOTHING RETURNING id`,
    [request, lesson, body],
  );
  if (rows.length) return [201, { id: rows[0].id, replayed: false }];
  // Under READ COMMITTED the next statement sees the winning transaction.
  const {
    rows: [prior],
  } = await client.query("SELECT id,lesson,body FROM notes WHERE request=$1", [
    request,
  ]);
  if (!prior || prior.lesson !== lesson || prior.body !== body) return [409];
  return [200, { id: prior.id, replayed: true }];
}

const files = new Map([
  ["/", "index.html"],
  ["/studio", "studio.html"],
  ["/studio.js", "studio.js"],
  ["/evidence.js", "evidence.js"],
  ["/media.js", "media.js"],
  ["/studio.css", "studio.css"],
  ["/style.css", "style.css"],
  ["/app.js", "app.js"],
]);
export async function start(port = 4178, { model = false } = {}) {
  const db = await database();
  const server = createServer(async (req, res) => {
    const reply = (code, value = {}) => {
      res.writeHead(code, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(value));
    };
    try {
      if (
        req.headers.host !== new URL(url).host ||
        (req.headers.origin && req.headers.origin !== url)
      )
        return reply(403);
      if (req.method === "GET" && files.has(req.url)) {
        const file = files.get(req.url);
        const data = await readFile(
          new URL("./public/" + file, import.meta.url),
        );
        res.writeHead(200, {
          "Content-Type": file.endsWith("html")
            ? "text/html; charset=utf-8"
            : file.endsWith("css")
              ? "text/css"
              : "text/javascript",
          "Content-Security-Policy":
            "default-src 'self'; frame-ancestors 'none'",
        });
        return res.end(data);
      }
      if (
        req.method !== "POST" ||
        req.headers["content-type"] !== "application/json"
      )
        return reply(400);
      let raw = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 4096) return reply(413);
      }
      const data = JSON.parse(raw);
      // These are explicitly selectable fixtures, never an authentication mechanism.
      if (!["fern", "reed"].includes(data?.persona)) return reply(403);
      const [code, result] = await db.transaction(data.persona, (client) =>
        req.url === "/studio/api"
          ? platform(client, data, model)
          : processRequest(client, req.url, data),
      );
      // Fault injection happens after COMMIT. The caller has no receipt.
      if (
        (code === 201 ||
          (req.url === "/studio/api" &&
            data.action !== "state" &&
            code === 200 &&
            !result.replayed)) &&
        data.loseReply === true
      )
        return reply(504, { uncertain: true });
      reply(code, result);
    } catch (error) {
      reply(
        error.code === "42501" ? 403 : error instanceof SyntaxError ? 400 : 500,
      );
    }
  });
  try {
    await new Promise((resolve, reject) =>
      server.once("error", reject).listen(port, "127.0.0.1", resolve),
    );
  } catch (error) {
    await db.close();
    throw error;
  }
  const url = "http://127.0.0.1:" + server.address().port;
  return {
    url,
    async close() {
      await new Promise((resolve) => server.close(resolve));
      await db.close();
    },
  };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const app = await start(4178, {
    model: process.argv.includes("--local-model"),
  });
  console.log("Canopy is running at " + app.url + "/studio");
  const stop = () => app.close();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}
