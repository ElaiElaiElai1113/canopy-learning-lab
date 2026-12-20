import { judge } from "./judgment.js";
import { isDeepStrictEqual } from "node:util";
import { agents, passages, rank, infer } from "./inference.js";

const message = (code, error) => [code, { error }];
const invalid = message(400, "Check the required fields.");
const denied = message(403, "This action is unavailable for this learner.");
const duplicate = message(
  409,
  "Already recorded or no longer pending. Refresh to see the latest state.",
);
const valid = (s, n = 1200) =>
  typeof s === "string" &&
  s.trim().length > 0 &&
  s.length <= n &&
  !s.includes("\0");
const validId = (n) => Number.isInteger(n) && n > 0 && n <= 2147483647;
export function evaluate(text) {
  const spoken = text
    .replace(/\[[^\]]*\]|^#.*$/gm, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return {
    spoken,
    seconds: Math.round(spoken / 2),
    passed: spoken >= 20 && spoken <= 30,
  };
}

export async function platform(
  client,
  { action, persona, request, loseReply, ...input },
  model,
) {
  const rows = async (sql, args = []) => (await client.query(sql, args)).rows;
  const first = async (...args) => (await rows(...args))[0];
  const trainer = persona === "reed";
  const limit = trainer ? 24 : 3;
  const { text, title, id, track, agent } = input;
  const { day, week } = await first(
    "select to_char(now() at time zone 'UTC','YYYY-MM-DD') AS day, to_char(now() at time zone 'UTC','IYYY-IW') AS week",
  );
  if (action !== "state") {
    if (!valid(request, 80) || !valid(action, 30)) return invalid;
    // Serialize local fixture mutations per learner, including usage admission.
    await rows("select pg_advisory_xact_lock($1)", [trainer ? 1 : 2]);
    const prior = await first("select * from history where request=$1", [
      request,
    ]);
    if (action === "receipt") {
      if (!prior || prior.kind !== "run" || prior.result.agent !== agent)
        return message(
          404,
          "No matching run was found for this learner and role.",
        );
      return [200, { result: prior.result, replayed: true }];
    }
    if (prior)
      return prior.kind === action && isDeepStrictEqual(input, prior.input)
        ? [200, { result: prior.result, replayed: true }]
        : duplicate;
  }
  const { spent } = await first(
    "select coalesce(sum(units),0)::int spent from history where (created at time zone 'UTC')::date=$1::date",
    [day],
  );
  const events = await rows(
    "select id,kind,result,units,created from history order by id desc",
  );
  if (action === "state")
    return [
      200,
      {
        model,
        limit,
        spent,
        week,
        events,
        lessons: await rows(
          "select id,title,excerpt,track from lessons order by id desc",
        ),
        crew: await rows("select * from crew order by seen desc"),
        docs: await rows("select * from library order by id desc"),
        board: await rows("select * from board order by id desc"),
      },
    ];
  let result = {},
    guard = null,
    units = 0;
  const typed = valid(text);
  const access = ["field", "open"].includes(track);
  if (
    [
      "import",
      "approve",
      "withdraw",
      "publish",
      "review",
      "connector",
      "receive",
      "dispatch",
      "verify",
      "billing",
    ].includes(action) &&
    !trainer
  )
    return denied;
  const connected = (channel) =>
    events.find((x) => x.kind === "connector" && x.result.channel === channel)
      ?.result.enabled !== false;
  switch (action) {
    case "connector":
      if (
        !["CRM", "Mail", "Calendar", "Chat"].includes(input.channel) ||
        typeof input.enabled !== "boolean"
      )
        return invalid;
      result = { channel: input.channel, enabled: input.enabled };
      break;
    case "feedback":
      if (!events.some((e) => e.kind === "run" && e.id === id)) return denied;
      if (!["helpful", "review"].includes(input.vote)) return invalid;
      guard = "vote:" + id;
      result = { id, vote: input.vote };
      break;
    case "preference":
      if (typeof input.enabled !== "boolean") return invalid;
      result = { enabled: input.enabled };
      break;
    case "reminder":
      if (
        !events.some((e) => e.kind === "schedule" && e.result.week === week) ||
        !events.find((e) => e.kind === "preference")?.result.enabled
      )
        return message(409, "Schedule a check-in and enable reminders first.");
      guard = "reminder:" + week;
      result = { week, delivery: "simulated" };
      break;
    // Each round has one six-minute allocation. All mutations use the learner
    // transaction lock above. Unique guards also protect against duplicate writes.
    case "reserve": {
      if (!valid(input.round, 64)) return invalid;
      const slot = "hold:" + input.round;
      if (
        events.some(
          (e) => e.kind === "reserve" && e.result.round === input.round,
        )
      )
        return message(409, "This round has no unclaimed minutes.");
      guard = slot;
      result = { id: request, round: input.round, held: 6 };
      break;
    }
    case "expire":
    case "settle": {
      if (!valid(id, 80)) return invalid;
      const hold = events.find(
        (e) => e.kind === "reserve" && e.result.id === id,
      )?.result;
      if (!hold) return denied;
      const used = action === "expire" ? 0 : input.used;
      if (!Number.isInteger(used) || used < 0 || used > hold.held)
        return invalid;
      const prior = events.find(
        (e) => ["settle", "expire"].includes(e.kind) && e.result.id === id,
      );
      if (prior)
        return prior.kind === action && prior.result.used === used
          ? [200, { replayed: true, result: prior.result }]
          : message(
              409,
              "Session closed. Late or conflicting report rejected.",
            );
      guard = "close:" + id;
      result = {
        id,
        used,
        released: hold.held - used,
        held: hold.held,
        round: hold.round,
      };
      break;
    }
    case "withdraw":
      if (!validId(id)) return invalid;
      result = await first(
        "update library set approved=false where id=$1 and approved returning id,title",
        [id],
      );
      if (!result) return duplicate;
      break;
    case "audit":
      if (!trainer) return denied;
      if (spent + 3 > limit)
        return message(429, "Three units are required to run this evaluation.");
      result = await judge(model);
      units = 3;
      break;
    case "visit":
      if (!["Cove", "Marsh", "River"].includes(input.site)) return invalid;
      result = await first(
        "insert into crew(site) values($1) on conflict(learner) do update set site=excluded.site, seen=now() returning site",
        [input.site],
      );
      break;
    case "pack":
      if (!valid(input.invitation) || !valid(input.confirmation))
        return invalid;
      result = {
        invitation: input.invitation,
        confirmation: input.confirmation,
        text: input.invitation + "\n\n" + input.confirmation,
      };
      break;
    case "profile":
    case "revision":
    case "experiment":
    case "mission":
      if (!typed) return invalid;
      result = { text };
      if (action === "mission") guard = "mission:" + day;
      break;
    case "import": {
      if (!valid(title, 80) || !typed || !access) return invalid;
      const parts = passages(text);
      if (!parts.length) return invalid;
      result = await first(
        "insert into library(title,track,passages) values ($1,$2,$3) returning id,title,cardinality(passages) parts",
        [title, track, parts],
      );
      break;
    }
    case "approve":
      if (!validId(id)) return invalid;
      result = await first(
        "update library set approved=true where id=$1 and not approved returning id,title",
        [id],
      );
      if (!result) return duplicate;
      break;
    case "run": {
      if (!Object.hasOwn(agents, agent) || typeof agent !== "string" || !typed)
        return invalid;
      if (!trainer && ["scout", "offer", "briefing"].includes(agent))
        return denied;
      if (
        agent === "outreach" &&
        ![
          "SMS",
          "Email",
          "Community",
          "Direct message",
          "Network post",
        ].includes(input.channel)
      )
        return invalid;
      if (spent >= limit)
        return message(
          429,
          "Daily demo allowance used. Try the other learner or start a fresh lab.",
        );
      const profile =
        events.find((x) => x.kind === "profile")?.result.text || "";
      let context = {};
      if (agent === "advisor") {
        const docs = await rows(
          "select id,title,passages from library where approved order by id desc",
        );
        context = await rank(text, docs, model);
      }
      let prompt = text;
      if (agent === "briefing") {
        context.worksheet = events.find((e) => e.kind === "metrics")?.result;
        if (!context.worksheet)
          return message(409, "Save a worksheet in Strategy first.");
        prompt = JSON.stringify(context.worksheet);
      }
      if (agent === "outreach") {
        context.channel = input.channel;
        prompt = input.channel + ": " + text;
      }
      const output = await infer({
        agent,
        text: prompt,
        profile: ["advisor", "briefing", "interview", "followup"].includes(
          agent,
        )
          ? ""
          : profile,
        enabled: model,
        ...context,
      });
      units = output.units;
      result = { ...output, ...context, agent, prompt: text };
      break;
    }
    case "evaluate":
      if (!typed) return invalid;
      result = { text, ...evaluate(text) };
      break;
    case "metrics": {
      const { visits, bookings, attended } = input;
      if (
        ![visits, bookings, attended].every(
          (x) => Number.isInteger(x) && x >= 0 && x <= 1000000,
        ) ||
        !visits ||
        bookings > visits ||
        attended > bookings
      )
        return invalid;
      result = {
        visits,
        bookings,
        attended,
        bookingRate: Math.round((bookings / visits) * 100),
        attendance: bookings ? Math.round((attended / bookings) * 100) : null,
      };
      break;
    }
    case "publish":
      if (
        !valid(title, 80) ||
        !valid(input.course, 80) ||
        !valid(input.module, 80) ||
        !typed ||
        !access
      )
        return invalid;
      result = await first(
        "insert into lessons(id,title,excerpt,track,published) values (nextval('published_ids'),$1,$2,$3,true) returning id,title",
        [title, text, track],
      );
      result = { ...result, course: input.course, module: input.module };
      break;
    case "complete":
      if (!validId(id)) return invalid;
      result = await first(
        "select id,title,10 points from lessons where id=$1",
        [id],
      );
      if (!result) return denied;
      guard = "lesson:" + id;
      break;
    case "schedule": {
      if (
        !["Asia/Manila", "Europe/London", "America/New_York", "UTC"].includes(
          input.zone,
        )
      )
        return invalid;
      const { due } = await first(
        "select ((date_trunc('week', now() at time zone $1) + interval '7 days 9 hours') at time zone $1) due",
        [input.zone],
      );
      result = { week, zone: input.zone, due };
      guard = "schedule:" + week;
      break;
    }
    case "task":
      if (!typed) return invalid;
      if (!events.some((e) => e.kind === "schedule" && e.result.week === week))
        return message(409, "Schedule a check-in first.");
      result = { week, text };
      guard = "task:" + week;
      break;
    case "finish":
      if (!events.some((e) => e.kind === "task" && e.id === id)) return denied;
      guard = "finish:" + id;
      result = { id };
      break;
    case "submit":
    case "question":
      if (trainer) return denied;
      if (!typed) return invalid;
      result = await first(
        "insert into board(topic,content) values ($1,$2) returning id,topic,content",
        [action === "submit" ? "partner" : "forum", text],
      );
      break;
    case "review": {
      if (
        !validId(id) ||
        !["approved", "revise", "accepted"].includes(input.decision)
      )
        return invalid;
      const item = await first("select * from board where id=$1", [id]);
      if (!item || item.author === persona) return denied;
      if (item.decision) return duplicate;
      if ((item.topic === "forum") !== (input.decision === "accepted"))
        return invalid;
      if (input.decision !== "approved" && !typed) return invalid;
      result = await first(
        "update board set decision=$1,response=$2 where id=$3 and decision is null returning id,decision,response",
        [
          input.decision,
          typed ? (item.topic === "forum" ? "AI peer · " : "") + text : null,
          id,
        ],
      );
      if (!result) return duplicate;
      break;
    }
    case "receive":
      if (
        !valid(input.external, 60) ||
        !["CRM", "Mail", "Calendar", "Chat"].includes(input.channel) ||
        !typed
      )
        return invalid;
      if (!connected(input.channel)) return denied;
      guard = "incoming:" + input.channel + ":" + input.external;
      result = {
        channel: input.channel,
        external: input.external,
        text,
        id: request,
      };
      break;
    case "dispatch":
    case "verify": {
      if (!valid(id, 80)) return invalid;
      const received = events.find(
        (x) => x.kind === "receive" && x.result.id === id,
      );
      if (!received || !connected(received.result.channel)) return denied;
      const sent = events.find(
        (x) => x.kind === "dispatch" && x.result.id === id,
      );
      if (action === "dispatch" && sent) return duplicate;
      if (action === "verify" && sent?.result.delivery !== "uncertain")
        return duplicate;
      guard = action + ":" + id;
      result = {
        id,
        delivery:
          action === "dispatch" && input.lost ? "uncertain" : "confirmed",
        receipt: sent?.result.receipt || "local-" + received.id,
      };
      break;
    }
    case "billing":
      if (!["trial", "active", "ending"].includes(input.status)) return invalid;
      result = { status: input.status };
      break;
    default:
      return invalid;
  }
  const logged = await first(
    "insert into history(request,kind,input,result,guard,units) values($1,$2,$3,$4,$5,$6) on conflict do nothing returning id",
    [request, action, input, result, guard, units],
  );
  if (!logged) return duplicate;
  return [200, { result }];
}
