import { mountMedia } from "./media.js";
import { menuExtras, evidencePages } from "./evidence.js";
const $ = (s) => document.querySelector(s);
const content = $("#content"),
  feedback = $("#feedback"),
  persona = $("#persona");
const menu = {
  home: [
    "Field station",
    "Coordinate your coastal survey, from a learner’s first goal to the next field visit.",
  ],
  profile: [
    "Onboarding",
    "Interview a learner. Edit their first goal before it becomes shared context for their assistants.",
  ],
  library: [
    "Knowledge",
    "Split a transcript into passages. Only reviewed sources enter the advisor’s search.",
  ],
  ask: [
    "Ask Canopy",
    "Retrieve approved evidence for this learner, then inspect the passages behind the answer.",
  ],
  agents: [
    "Agents",
    "Turn a field brief into an invitation and a confirmation. Review each step before saving.",
  ],
  analysis: [
    "Strategy",
    "Measure a bottleneck before deciding which experiment to run.",
  ],
  creative: [
    "Creative studio",
    "Build a field poster, keep its revisions and check how long a spoken script will run.",
  ],
  coach: [
    "Weekly coach",
    "Schedule a local check-in, discuss a blocker and save one action per week.",
  ],
  class: [
    "Classroom",
    "Publish course material, record progress and collect practice points.",
  ],
  community: [
    "Community",
    "Post a field question. A trainer can review a labeled AI reply before accepting it.",
  ],
  partners: [
    "Partners",
    "A learner submits a project. A different person approves it or requests changes.",
  ],
  automation: [
    "Automations",
    "Replay a synthetic incoming event and reconcile a missing receipt without sending twice.",
  ],
  field: [
    "Expedition",
    "Join a survey station and record one mission per UTC day. Locations are shared with the demo crew.",
  ],
  ops: [
    "Operations",
    "Inspect the usage ledger, membership state and recent activity. Credits are simulated.",
  ],
  ...menuExtras,
};
const sections = {
  14: "Engineering lab",
  1: "AI workspace",
  7: "Field school",
  11: "Operations",
};
const art = $("#art").innerHTML;
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
let state,
  active = "home",
  busy = false,
  person = "reed",
  pending,
  spoken;
const trainer = () => person === "reed";
const events = (k) => state.events.filter((e) => e.kind === k);
const last = (k) => events(k)[0]?.result;
const runs = (a) => events("run").filter((e) => e.result.agent === a);
const latest = (a) => runs(a)[0]?.result;
const tag = (t) => '<span class="tag">' + esc(t) + "</span>";
const note = (t) => '<p class="muted">' + esc(t) + "</p>";
const box = (title, body) =>
  '<div class="block"><strong>' +
  esc(title) +
  "</strong><p>" +
  esc(body) +
  "</p></div>";
const btn = (label, job, alt = false) =>
  '<button type="button" data-job="' +
  esc(job) +
  '" class="' +
  (alt ? "alt" : "") +
  '">' +
  esc(label) +
  "</button>";
const link = (label, to) =>
  '<a class="btn alt" href="#' + to + '">' + esc(label) + " ↗</a>";
const group = (...items) => '<div class="action">' + items.join("") + "</div>";
const panel = (title, body, accent = false) =>
  '<section class="panel ' +
  (accent ? "accent" : "") +
  '"><h2>' +
  esc(title) +
  "</h2>" +
  body +
  "</section>";
const grid = (a, b) =>
  '<div class="grid"><div>' + a + "</div><div>" + b + "</div></div>";
const stat = (label, val) =>
  '<div class="stat"><span class="kicker">' +
  esc(label) +
  "</span><strong>" +
  esc(val) +
  "</strong></div>";
const area = (id, label, v, rows = 3) =>
  "<label>" +
  esc(label) +
  '<textarea maxlength="1200" rows="' +
  rows +
  '" id="' +
  id +
  '">' +
  esc(v) +
  "</textarea></label>";
const input = (id, label, v, number = false) =>
  "<label>" +
  esc(label) +
  '<input id="' +
  id +
  '" ' +
  (number ? 'type="number" min="0"' : 'maxlength="80"') +
  ' value="' +
  esc(v) +
  '"></label>';
const select = (id, label, items) =>
  "<label>" +
  esc(label) +
  '<select id="' +
  id +
  '">' +
  items
    .map(([k, v]) => '<option value="' + esc(k) + '">' + esc(v) + "</option>")
    .join("") +
  "</select></label>";
const tracks = () =>
  select("track", "Audience", [
    ["field", "Field track"],
    ["open", "All learners"],
  ]);
const details = (label, body) =>
  "<details><summary>" +
  esc(label) +
  "</summary><p>" +
  esc(body) +
  "</p></details>";
const engine = (r) =>
  tag(r.engine) + "<blockquote>" + esc(r.body) + "</blockquote>";
const empty = (t, to) => note(t) + (to ? link(menu[to][0], to) : "");
const controls = (a, label) => btn(label, "ai:" + a);
const history = (kind) =>
  events(kind)
    .slice(0, 6)
    .map((e, i) =>
      details("Revision " + (events(kind).length - i), e.result.text),
    )
    .join("");
const intro =
  "I want to teach volunteers to measure sediment at low tide and make their first visit easier.";
const transcript =
  "09:00 Mira: Mangrove roots slow tidal currents and trap fine sediment.\n09:15 Kai: To measure sediment, compare markers before and after each high tide.\n09:30 Mira: Record the survey date and photograph the same marked plot each week.";
const askText = "How do mangrove roots help trap sediment?";
const proposal =
  "Host a beginner shoreline walk on Saturday. Our team supplies six observation kits.";
const reader = (name) => btn("Read aloud", "read:" + name, true);
function home() {
  const tiles = [
    ["profile", "Build a profile", "Edit the learner’s goal before using it."],
    ["library", "Review knowledge", "Decide which passages are eligible."],
    ["ask", "Inspect an answer", "Trace a response back to its source."],
    ["agents", "Brief two agents", "Turn a brief into a reviewed draft."],
    ["checks", "Test a model", "Catch invented facts and conflicting targets."],
    ["voice", "Race two sessions", "Watch the usage ledger close once."],
    [
      "specialists",
      "Design a workshop",
      "Draft a report against saved counts.",
    ],
    ["recovery", "Recover an AI run", "Look up a lost reply after a reload."],
    ["images", "Review a print", "Cancel, reject or accept a render."],
    [
      "room",
      "Check live media",
      "Verify packets, playback and decoded frames.",
    ],
    ["class", "Publish a lesson", "Compare two learners’ access."],
    [
      "automation",
      "Test a lost receipt",
      "Recover without a duplicate delivery.",
    ],
  ];
  return (
    '<section class="hero"><div>' +
    tag("Estuary survey · 01") +
    '<h2>From a field note to a lesson.</h2><p>Start with a transcript. Review its sources, ask a question and turn the answer into a plan for your crew.</p><a class="btn" href="#library">Open the source desk →</a></div>' +
    art +
    '</section><div class="stats">' +
    stat("Approved sources", state.docs.filter((d) => d.approved).length) +
    stat("AI runs", events("run").length) +
    stat("Lessons done", events("complete").length) +
    stat("Units left", state.limit - state.spent) +
    '</div><div class="tiles">' +
    tiles
      .map(
        ([k, t, d]) =>
          '<a href="#' +
          k +
          '" class="tile"><h3>' +
          t +
          " ↗</h3>" +
          note(d) +
          "</a>",
      )
      .join("") +
    "</div>"
  );
}
function profile() {
  const p = last("profile"),
    draft = latest("interview");
  return grid(
    panel(
      "Welcome interview",
      area(
        "text",
        "What would you like to learn?",
        latest("followup")?.prompt || draft?.prompt || intro,
        4,
      ) +
        group(
          controls("interview", "Suggest a profile"),
          btn("Use sample dictation", "sample", true),
          controls("followup", "Ask a follow-up"),
        ) +
        note(
          "Sample dictation uses fictional text. Your microphone stays off.",
        ) +
        (latest("followup")
          ? box(
              "Follow-up · " + latest("followup").engine,
              latest("followup").body,
            )
          : ""),
    ),
    panel(
      "Review your profile",
      (draft
        ? tag(draft.engine)
        : note("Type a goal yourself or ask for a suggestion.")) +
        area("profile", "Editable goal", draft?.body || p?.text || "", 5) +
        btn("Apply profile", "profile") +
        (p ? box("Saved context", p.text) : note("No goal saved yet.")),
      true,
    ),
  );
}
function library() {
  return grid(
    panel(
      "Transcript intake",
      trainer()
        ? input("title", "Source title", "Estuary survey briefing") +
            tracks() +
            area("text", "Paste meeting notes", transcript, 6) +
            btn("Import transcript", "import")
        : empty("Only an instructor can import or approve sources."),
    ),
    panel(
      "Review queue",
      state.docs.length
        ? state.docs
            .map(
              (d) =>
                '<div class="flow">' +
                group(
                  tag(d.approved ? "Approved" : "Pending review"),
                  tag(d.track + " track"),
                ) +
                "<h3>" +
                esc(d.title) +
                "</h3>" +
                d.passages
                  .map((s, i) => box("Passage " + (i + 1), s))
                  .join("") +
                (d.approved
                  ? group(
                      link("Ask Canopy", "ask"),
                      trainer()
                        ? btn("Withdraw source", "withdraw:" + d.id, true)
                        : "",
                    )
                  : btn("Approve source", "approve:" + d.id)) +
                "</div>",
            )
            .join("")
        : empty(
            "No visible transcripts yet. Import the sample briefing as Reed.",
          ),
      true,
    ),
  );
}
function vote() {
  const event = runs("advisor")[0];
  if (!event) return "";
  const receipt = events("feedback").find((e) => e.result.id === event.id);
  return receipt
    ? tag("Feedback · " + receipt.result.vote)
    : group(
        btn("Helpful", "helpful:" + event.id, true),
        btn("Flag for review", "review:" + event.id, true),
      );
}
function ask() {
  const r = latest("advisor");
  return grid(
    panel(
      "Source search",
      tag(state.docs.filter((d) => d.approved).length + " approved documents") +
        area("text", "Question", r?.prompt || askText) +
        group(
          controls("advisor", "Find evidence"),
          link("Review sources", "library"),
        ) +
        note(
          "Access is checked before ranking. Unsupported questions return no answer.",
        ),
    ),
    panel(
      "Evidence and answer",
      r
        ? group(tag(r.retrieval), tag(r.engine)) +
            "<blockquote>" +
            esc(r.body) +
            "</blockquote>" +
            r.sources
              .map((s, i) =>
                box(
                  "[" + (i + 1) + "] " + s.title + " · Passage " + s.passage,
                  s.excerpt,
                ),
              )
              .join("") +
            (r.sources.length ? reader("advisor") : "") +
            vote()
        : note("The answer and supporting passages will appear here."),
      true,
    ),
  );
}
function agentsPage() {
  const w = latest("writer"),
    e = latest("editor");
  return grid(
    panel(
      "Outreach writer",
      area(
        "text",
        "Field brief",
        w?.prompt ||
          "Invite volunteers to a Saturday mangrove survey. Meet at the pier at 9 am.",
      ) +
        controls("writer", "Draft invitation") +
        (w ? engine(w) : ""),
    ),
    panel(
      "Booking editor",
      w
        ? area("copy", "Reviewed handoff", w.body, 4) +
            controls("editor", "Prepare confirmation") +
            (e
              ? tag(e.engine) +
                area("revision", "Final review", e.body, 4) +
                btn("Save draft pack", "pack")
              : "")
        : note(
            "Generate the first draft, review it here and pass it to the editor.",
          ),
      true,
    ) +
      panel(
        "Saved packs",
        history("pack") || note("Nothing sent. All drafts stay in this lab."),
      ),
  );
}
function analysis() {
  const m = last("metrics"),
    a = latest("analyst");
  return grid(
    panel(
      "Survey signups",
      input("visits", "Visits", m?.visits ?? 160, true) +
        input("bookings", "Booked", m?.bookings ?? 40, true) +
        input("attended", "Attended", m?.attended ?? 12, true) +
        btn("Calculate rates", "metrics") +
        (m
          ? group(
              stat("Booking", m.bookingRate + "%"),
              stat(
                "Attendance",
                m.attendance === null ? "N/A" : m.attendance + "%",
              ),
            )
          : ""),
    ),
    panel(
      "Experiment log",
      m
        ? controls("analyst", "Diagnose bottleneck") +
            (a
              ? tag(a.engine) +
                area("experiment", "Edit the proposed experiment", a.body, 6) +
                btn("Record experiment", "experiment")
              : "") +
            history("experiment")
        : note(
            "Save the real counts first. The analyst will use those values.",
          ),
      true,
    ),
  );
}
function creative() {
  const r = latest("designer"),
    rev = last("revision"),
    test = last("evaluate");
  return grid(
    panel(
      "Poster workshop",
      area(
        "text",
        "Creative brief",
        r?.prompt ||
          "Promote a sunrise shoreline walk. Include a simple invitation to join.",
        2,
      ) +
        controls("designer", "Create poster copy") +
        area(
          "revision",
          "Editable copy",
          r?.body || rev?.text || "Survey the shore at sunrise.",
          4,
        ) +
        btn("Save revision", "revision") +
        history("revision"),
    ),
    '<section class="poster">' +
      art +
      tag("Field school · " + (r?.engine || "Preview")) +
      '<h2>At first light</h2><p id="preview">' +
      esc(r?.body || rev?.text || "Survey the shore at sunrise.") +
      "</p></section>" +
      panel(
        "Script evaluator",
        area(
          "script",
          "Read time target · 10–15 seconds",
          test?.text ||
            "[Waves break on shore] Meet our survey crew at the pier. Bring boots, a field notebook and your curiosity. We leave at first light.",
          3,
        ) +
          btn("Check spoken words", "evaluate") +
          (test
            ? box(
                test.passed ? "Within target" : "Outside target",
                test.spoken +
                  " spoken words · " +
                  test.seconds +
                  " seconds at 120 wpm",
              )
            : ""),
      ),
  );
}
function coach() {
  const s = last("schedule"),
    r = latest("coach"),
    t = events("task")[0],
    done = events("finish").some((e) => e.result.id === t?.id);
  return grid(
    panel(
      "Weekly check-in",
      select(
        "zone",
        "Local time zone",
        ["Asia/Manila", "Europe/London", "America/New_York", "UTC"].map((v) => [
          v,
          v,
        ]),
      ) +
        (s
          ? box(
              "Next Monday · " + s.zone,
              new Date(s.due).toLocaleString("en-US", {
                timeZone: s.zone,
                dateStyle: "medium",
                timeStyle: "short",
              }),
            )
          : btn("Schedule check-in", "schedule")) +
        area(
          "text",
          "What is getting in the way?",
          r?.prompt ||
            "I have observations from three sites but no consistent way to compare them.",
        ) +
        controls("coach", "Ask the coach") +
        (s
          ? group(
              btn(
                last("preference")?.enabled
                  ? "Disable reminders"
                  : "Enable reminders",
                "preference",
                true,
              ),
              events("reminder").some((e) => e.result.week === state.week)
                ? tag("Reminder simulated")
                : last("preference")?.enabled
                  ? btn("Simulate reminder", "reminder")
                  : "",
            )
          : ""),
    ),
    panel(
      "Your next action",
      (r
        ? engine(r) + reader("coach")
        : note("The coach will suggest one practical step.")) +
        (t
          ? box(done ? "Completed" : "This week", t.result.text) +
            (done ? "" : btn("Complete task", "finish:" + t.id))
          : s
            ? area(
                "task",
                "Confirm an action",
                "Photograph one marked plot at each site.",
              ) + btn("Add weekly task", "task")
            : note("Schedule a check-in to create a task.")) +
        runs("coach")
          .slice(1, 4)
          .map((e) => details("Earlier turn", e.result.body))
          .join(""),
      true,
    ),
  );
}
function classroom() {
  const completed = events("complete");
  const n = completed.length;
  return grid(
    panel(
      "Course manager",
      trainer()
        ? input("course", "Course", "Coastal science") +
            input("module", "Module", "Tides and currents") +
            input("title", "Lesson title", "Reading tide charts") +
            tracks() +
            area(
              "text",
              "Lesson text",
              "Compare the high and low water marks. Record the time and the height of each tide.",
              3,
            ) +
            btn("Publish lesson", "publish")
        : note("Instructor tools are unavailable in this account."),
    ),
    panel(
      "My classroom",
      group(
        tag(trainer() ? "Field track" : "Basics track"),
        tag(n * 10 + " points"),
      ) +
        '<progress aria-label="Lesson progress" value="' +
        n +
        '" max="' +
        state.lessons.length +
        '"></progress>' +
        state.lessons
          .map((l) => {
            const unit = events("publish").find(
              (e) => e.result.id === l.id,
            )?.result;
            return (
              '<div class="block flow">' +
              (unit ? note(unit.course + " / " + unit.module) : tag(l.track)) +
              "<h3>" +
              esc(l.title) +
              "</h3><p>" +
              esc(l.excerpt) +
              "</p>" +
              (completed.some((e) => e.result.id === l.id)
                ? tag("Completed")
                : btn("Complete lesson", "complete:" + l.id, true)) +
              "</div>"
            );
          })
          .join(""),
      true,
    ),
  );
}
function board(forum) {
  const rows = state.board.filter(
    (x) => x.topic === (forum ? "forum" : "partner"),
  );
  const r = latest("student");
  return grid(
    panel(
      forum ? "Field questions" : "Project proposal",
      trainer()
        ? note(
            forum
              ? "Review a learner’s question before approving a labeled AI reply."
              : "As instructor, review Fern’s proposal. Use Fern to create a submission.",
          )
        : area(
            "text",
            forum ? "Question" : "Proposal",
            forum
              ? "How should I compare sediment at two different sites?"
              : proposal,
            4,
          ) +
            btn(
              forum ? "Post question" : "Submit for review",
              forum ? "question" : "submit",
            ),
    ),
    panel(
      forum ? "Peer discussion" : "Review history",
      rows
        .map(
          (x) =>
            '<div class="flow">' +
            box(x.author === "fern" ? "Fern" : "Reed", x.content) +
            (x.decision
              ? tag(x.decision) + (x.response ? note(x.response) : "")
              : trainer()
                ? forum
                  ? btn("Draft AI reply", "student:" + x.id) +
                    (r?.prompt === x.content
                      ? tag(r.engine) +
                        area(
                          "reply" + x.id,
                          "Review this AI response",
                          r.body,
                        ) +
                        btn("Accept labeled reply", "accepted:" + x.id)
                      : "")
                  : area(
                      "reply" + x.id,
                      "Feedback",
                      "Add a meeting point for volunteers.",
                      2,
                    ) +
                    group(
                      btn("Approve proposal", "approved:" + x.id),
                      btn("Request changes", "revise:" + x.id, true),
                    )
                : tag("Pending review")) +
            "</div>",
        )
        .join("") ||
        note("No submissions yet. Switch to Fern to try this workflow."),
      true,
    ),
  );
}
function automation() {
  return grid(
    panel(
      "Incoming event",
      trainer()
        ? select(
            "channel",
            "Simulated connector",
            ["CRM", "Mail", "Calendar", "Chat"].map((s) => [s, s]),
          ) +
            input("external", "Event ID", "tour-008") +
            area(
              "text",
              "Event details",
              "Confirm the Saturday survey for our new volunteer.",
            ) +
            btn("Receive event", "receive") +
            note("Replay the same event ID to test duplicate handling.") +
            details(
              "Connector permissions",
              "Pause a channel to block new intake and queued delivery.",
            ) +
            group(
              ...["CRM", "Mail", "Calendar", "Chat"].map((c) =>
                btn(
                  (events("connector").find((e) => e.result.channel === c)
                    ?.result.enabled === false
                    ? "Resume "
                    : "Pause ") + c,
                  "connector:" + c,
                  true,
                ),
              ),
            )
        : note("Instructor access required."),
    ),
    panel(
      "Delivery receipts",
      events("receive")
        .map(({ result: r }) => {
          const d =
            events("verify").find((x) => x.result.id === r.id)?.result ||
            events("dispatch").find((x) => x.result.id === r.id)?.result;
          return (
            '<div class="flow">' +
            box(r.channel + " · " + r.external, r.text) +
            (d
              ? tag(d.delivery) +
                note("Local receipt " + d.receipt) +
                (d.delivery === "uncertain"
                  ? btn("Verify receipt", "verify:" + r.id)
                  : "")
              : group(
                  btn("Simulate timeout", "lost:" + r.id),
                  btn("Simulate delivery", "dispatch:" + r.id, true),
                )) +
            "</div>"
          );
        })
        .join("") || note("No events received yet."),
      true,
    ),
  );
}
function field() {
  const crew = state.crew;
  const visit = crew.find((x) => x.learner === person);
  const mission = events("mission").find(
    (e) => e.created.slice(0, 10) === new Date().toISOString().slice(0, 10),
  );
  return grid(
    '<div class="route">' +
      art +
      "</div>" +
      panel(
        "Survey stations",
        group(
          ...["Cove", "River", "Marsh"].map((x) =>
            btn(x, "visit:" + x, visit?.site !== x),
          ),
        ) +
          (crew.length
            ? crew
                .map((c) =>
                  box(
                    c.learner === "reed" ? "Reed" : "Fern",
                    "Last check-in · " + c.site,
                  ),
                )
                .join("")
            : note("No crew check-ins yet.")),
      ),
    panel(
      "Today’s mission",
      mission
        ? tag("Complete") + box("Field record", mission.result.text)
        : area(
            "mission",
            "Record one change on the shore",
            "The tide exposed a new band of sediment beside our marker.",
            4,
          ) + btn("Record observation", "mission"),
      true,
    ) +
      panel(
        "Field log",
        events("visit")
          .slice(0, 3)
          .map((e) =>
            group(
              tag(e.result.site),
              note(new Date(e.created).toLocaleTimeString()),
            ),
          )
          .join("") || note("Choose a station on the left."),
      ),
  );
}
function operations() {
  return grid(
    panel(
      "Daily usage",
      tag(state.spent + " / " + state.limit + " units") +
        '<progress aria-label="Daily budget" max="' +
        state.limit +
        '" value="' +
        state.spent +
        '"></progress>' +
        note(
          "Each completed agent run uses one demo unit. A model check uses three. Unsupported questions use none. Resets at midnight UTC.",
        ) +
        events("run")
          .slice(0, 5)
          .map((e) =>
            box(
              e.result.agent +
                " · " +
                e.units +
                (e.units === 1 ? " unit" : " units"),
              e.result.engine,
            ),
          )
          .join(""),
    ),
    panel(
      "Membership sandbox",
      tag(last("billing")?.status || "trial") +
        (trainer()
          ? group(
              btn("Activate trial plan", "active"),
              btn("End at renewal", "ending", true),
            )
          : "") +
        note("Simulated status only. No card, payment or permission changes."),
      true,
    ) +
      panel(
        "Activity history",
        state.events
          .slice(0, 10)
          .map((e) =>
            group(tag(e.kind), note(new Date(e.created).toLocaleTimeString())),
          )
          .join("") || note("No activity yet."),
      ),
  );
}
let media, restored, ledgerStatus;
const storageKey = (agent) => "canopy:run:" + person + ":" + agent;
function unresolved() {
  const keys = [];
  try {
    const prefix = storageKey("");
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(prefix) && /^[a-z]+$/.test(key.slice(prefix.length)))
        keys.push(key.slice(prefix.length));
    }
  } catch {}
  return keys;
}
const pages = {
  ...evidencePages({
    panel,
    btn,
    note,
    box,
    esc,
    tag,
    group,
    grid,
    area,
    select,
    stat,
    link,
    latest,
    last,
    events,
    trainer,
    engine,
    details,
    unresolved,
    recovered: () => restored,
    ledgerMessage: () => ledgerStatus,
  }),
  home,
  profile,
  library,
  ask,
  agents: agentsPage,
  analysis,
  creative,
  coach,
  class: classroom,
  community: () => board(true),
  partners: () => board(false),
  automation,
  field,
  ops: operations,
};
$("nav").innerHTML = Object.entries(menu)
  .map(
    ([k, [name]], i) =>
      (sections[i] ? '<span class="group">' + sections[i] + "</span>" : "") +
      '<a href="#' +
      k +
      '"><small aria-hidden="true">' +
      String(i).padStart(2, "0") +
      "</small>" +
      esc(name) +
      "</a>",
  )
  .join("");
function draw() {
  media?.stop();
  const [title, description] = menu[active];
  document.title = title + " · Canopy";
  $("#mode").textContent = state.model ? "Local AI enabled" : "Template mode";
  content.innerHTML =
    '<div class="top"><div><h1>' +
    title +
    "</h1><p>" +
    description +
    "</p></div></div>" +
    pages[active]();
  media = mountMedia(content, { stat, btn });
  if (unresolved().length && active !== "recovery") {
    content.insertAdjacentHTML(
      "afterbegin",
      group(link("Check unresolved run", "recovery")),
    );
  }
}
function route() {
  active = Object.hasOwn(pages, location.hash.slice(1))
    ? location.hash.slice(1)
    : "home";
  for (const a of document.querySelectorAll("nav a")) {
    if (a.hash === "#" + active) {
      a.setAttribute("aria-current", "page");
      a.scrollIntoView({ block: "nearest", inline: "nearest" });
    } else a.removeAttribute("aria-current");
  }
  if (!busy) report("");
  if (state) draw();
  window.scrollTo(0, 0);
}
function report(text, error = false) {
  feedback.setAttribute("role", error ? "alert" : "status");
  feedback.textContent = text;
}
const value = (id) => $("#" + id)?.value;
function command(job) {
  const [action, key] = job.split(":");
  const text = value("text"),
    title = value("title"),
    track = value("track");
  const id = Number(key);
  switch (action) {
    case "review":
    case "helpful":
      return { action: "feedback", id, vote: action };
    case "reminder":
      return { action };
    case "preference":
      return { action, enabled: !last("preference")?.enabled };
    case "connector":
      return {
        action,
        channel: key,
        enabled:
          events("connector").find((e) => e.result.channel === key)?.result
            .enabled === false,
      };
    case "sample":
      $("#text").value = intro;
      return;
    case "read": {
      if (!window.speechSynthesis) {
        report(
          "Speech is unavailable. The written answer is still visible.",
          true,
        );
        return;
      }
      const voice = speechSynthesis
        .getVoices()
        .find((v) => v.localService && v.lang.startsWith("en"));
      if (!voice) {
        report(
          "No local English voice is ready. Try again or use the transcript.",
          true,
        );
        return;
      }
      speechSynthesis.cancel();
      spoken = new SpeechSynthesisUtterance(latest(key).body);
      spoken.voice = voice;
      speechSynthesis.speak(spoken);
      return;
    }
    case "import":
      return { action, text, title, track };
    case "publish":
      return {
        action,
        text,
        title,
        track,
        course: value("course"),
        module: value("module"),
      };
    case "complete":
    case "finish":
    case "withdraw":
    case "approve":
      return { action, id };
    case "question":
    case "submit":
      return { action, text };
    case "accepted":
    case "approved":
    case "revise":
      return {
        action: "review",
        id,
        decision: action,
        text: value("reply" + key),
      };
    case "student":
      return {
        action: "run",
        agent: "student",
        text: state.board.find((x) => x.id === id).content,
      };
    case "drop":
      return { action: "run", agent: "writer", text, loseReply: true };
    case "race":
    case "repeat":
    case "settle":
    case "expire":
    case "audit":
      return { action };
    case "receipt":
      return { action, agent: key };
    case "ai": {
      const m = last("metrics");
      const prompt =
        key === "analyst"
          ? JSON.stringify(m)
          : key === "editor"
            ? value("copy")
            : text;
      return {
        action: "run",
        agent: key,
        text: prompt,
        ...(key === "outreach" ? { channel: value("channel") } : {}),
      };
    }
    case "evaluate":
      return { action, text: value("script") };
    case "profile":
    case "task":
    case "experiment":
    case "revision":
      return { action, text: value(action) };
    case "pack":
      return {
        action,
        invitation: value("copy"),
        confirmation: value("revision"),
      };
    case "mission":
      return { action, text: value("mission") };
    case "visit":
      return { action, site: key };
    case "metrics":
      return {
        action,
        ...Object.fromEntries(
          ["visits", "bookings", "attended"].map((k) => [
            k,
            value(k) === "" ? null : Number(value(k)),
          ]),
        ),
      };
    case "schedule":
      return { action, zone: value("zone") };
    case "receive":
      return {
        action,
        channel: value("channel"),
        external: value("external"),
        text,
      };
    case "verify":
      return { action, id: key };
    case "lost":
    case "dispatch":
      return { action: "dispatch", id: key, lost: action === "lost" };
    case "active":
    case "ending":
      return { action: "billing", status: action };
  }
}
async function call(payload) {
  const response = await fetch("/studio/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, persona: person }),
  });
  const data = await response.json();
  if (!response.ok)
    throw Object.assign(
      new Error(data.error || "Could not confirm this action. Try again."),
      { code: response.status, uncertain: data.uncertain },
    );
  return data;
}
function release(key, id) {
  if (localStorage.getItem(key) === id) localStorage.removeItem(key);
  if (localStorage.getItem(key) === id)
    throw Error("Could not clear this receipt. Check browser storage.");
}
async function runOnce(payload, request) {
  const key = storageKey(payload.agent);
  if (localStorage.getItem(key))
    throw Error(
      "Check the unresolved run in Run recovery before dispatching again.",
    );
  localStorage.setItem(key, request);
  if (localStorage.getItem(key) !== request)
    throw Error("Cannot verify local storage. Dispatch stopped.");
  restored = null;
  try {
    await call({ ...payload, request });
  } catch (err) {
    if (err.code >= 400 && err.code < 500) {
      release(key, request);
      throw err;
    }
    if (err.uncertain && payload.loseReply) return;
    throw Error("Uncertain response. Check Run recovery before sending again.");
  }
  release(key, request);
}
async function dispatch(payload, request) {
  const { action, agent } = payload;
  if (action === "run") return runOnce(payload, request);
  if (action === "receipt") {
    const key = storageKey(agent);
    const id = localStorage.getItem(key);
    if (!id) throw Error("No pending receipt.");
    try {
      restored = (await call({ action, agent, request: id })).result;
    } catch (e) {
      if (e.code !== 404) throw e;
      restored = null;
      release(key, id);
      throw Error(
        "No saved receipt in this lab. No run was sent. Refresh before starting a new one.",
      );
    }
    release(key, id);
    return;
  }
  if (action === "race") {
    const reserve = async () =>
      call({ action: "reserve", round: request, request: crypto.randomUUID() });
    const results = await Promise.allSettled([reserve(), reserve()]);
    if (
      results.filter((r) => r.status === "fulfilled").length !== 1 ||
      results.filter((r) => r.reason?.code === 409).length !== 1
    )
      throw Error("Unexpected race result. Reload to inspect the ledger.");
    ledgerStatus = "1 accepted · 1 denied";
    return;
  }
  if (["settle", "repeat", "expire"].includes(action)) {
    const id = last("reserve").id;
    try {
      const reply = await call({
        action: action === "expire" ? "expire" : "settle",
        id,
        used: 4,
        request,
      });
      ledgerStatus = reply.replayed
        ? "Duplicate ignored"
        : action === "expire"
          ? "Hold expired"
          : "Report settled";
    } catch (err) {
      if (err.code !== 409 || action !== "repeat" || last("expire")?.id !== id)
        throw err;
      ledgerStatus = "Late report rejected";
    }
    return;
  }
  return call({ ...payload, request });
}
async function sync(payload) {
  if (busy) return;
  busy = true;
  persona.disabled = true;
  content.inert = true;
  report(
    payload?.action === "run"
      ? "Preparing response…"
      : payload
        ? "Saving…"
        : "Loading…",
  );
  try {
    if (payload) {
      const fingerprint = JSON.stringify([person, payload]);
      if (pending?.fingerprint !== fingerprint)
        pending = { fingerprint, request: crypto.randomUUID() };
      await dispatch(payload, pending.request);
    }
    state = await call({ action: "state" });
    pending = null;
    draw();
    report("");
  } catch (err) {
    if (
      payload?.action === "run" &&
      unresolved().length &&
      active !== "recovery"
    )
      content.insertAdjacentHTML(
        "afterbegin",
        group(link("Check unresolved run", "recovery")),
      );
    report(
      err instanceof TypeError
        ? "Connection interrupted. Retry with your edits intact."
        : err.message,
      true,
    );
    if (!state)
      feedback.insertAdjacentHTML("beforeend", btn("Retry", "refresh", true));
  } finally {
    busy = false;
    content.inert = false;
    persona.disabled = false;
  }
}
window.onhashchange = route;
persona.onchange = () => {
  window.speechSynthesis?.cancel();
  media?.stop();
  restored = null;
  ledgerStatus = null;
  pending = null;
  person = persona.value;
  state = null;
  content.replaceChildren();
  sync();
};
$("#workspace").onclick = (e) => {
  const job = e.target.closest("button")?.dataset.job;
  if (!job || busy) return;
  if (job === "refresh") return sync();
  if (media) return media.run(job);
  const payload = command(job);
  if (payload) sync(payload);
};
content.oninput = (e) => {
  if (e.target.id === "revision" && $("#preview"))
    $("#preview").textContent = e.target.value;
};
route();
sync();
