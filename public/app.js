const get = (id) => document.getElementById(id);
const note = get("note"),
  drop = get("drop"),
  submit = get("submit");
const personas = document.querySelectorAll("[data-name]");
const sessions = new Map();
let persona = "fern",
  selected,
  busy = false;
const session = () => sessions.get(persona);
async function call(path, data = {}) {
  const res = await fetch("/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ persona, ...data }),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}
function status(message, error = false) {
  get("receipt").textContent = message;
  get("receipt").dataset.error = error;
}
function controls() {
  document
    .querySelectorAll("button,input,textarea")
    .forEach((el) => (el.disabled = busy));
  submit.disabled = busy || !selected;
  const retry =
    session()?.pending &&
    session().pending.lesson === selected?.id &&
    session().pending.body === note.value;
  submit.textContent = retry ? "Retry same save" : "Save note";
}
function select(lesson) {
  selected = lesson;
  if (lesson) session().source = lesson.id;
  get("citation").textContent = lesson
    ? "Source " + lesson.id + " · " + lesson.title
    : "Choose a visible lesson to cite";
  for (const btn of get("sources").children)
    btn.setAttribute(
      "aria-pressed",
      String(btn.dataset.id === String(lesson?.id)),
    );
  controls();
}
async function search() {
  const q = get("search").querySelector("input").value;
  session().query = q;
  get("sources").replaceChildren();
  select(null);
  get("count").textContent = "Searching…";
  if (!q.trim()) {
    get("count").textContent = "Enter a search term.";
    return;
  }
  try {
    const { lessons } = await call("search", { q });
    get("count").textContent = lessons.length
      ? lessons.length +
        " accessible source" +
        (lessons.length === 1 ? "" : "s")
      : "No visible lessons match. Try “shorebirds”.";
    for (const lesson of lessons) {
      const button = document.createElement("button");
      const title = document.createElement("strong");
      button.dataset.id = lesson.id;
      title.textContent = lesson.id + " / " + lesson.title;
      button.append(title, lesson.excerpt);
      button.onclick = () => {
        select(lesson);
        status("");
      };
      get("sources").append(button);
    }
    select(lessons.find((l) => l.id === session().source) ?? lessons[0]);
  } catch {
    get("count").textContent = "Could not load lessons. Search again.";
  }
}
async function list() {
  get("history").replaceChildren();
  try {
    const { notes } = await call("list");
    get("total").textContent = "Saved notes · " + notes.length;
    for (const row of notes) {
      const li = document.createElement("li");
      li.textContent = "Source " + row.lesson + " · " + row.body;
      get("history").append(li);
    }
  } catch {
    get("total").textContent = "Count unavailable · Select learner again";
  }
}
async function run(action) {
  if (busy) return;
  busy = true;
  controls();
  try {
    await action();
  } finally {
    busy = false;
    controls();
  }
}
function switchUser(name) {
  return run(async () => {
    persona = name;
    if (!sessions.has(name))
      sessions.set(name, { text: "", query: "mangrove" });
    get("search").querySelector("input").value = session().query;
    for (const btn of personas)
      btn.setAttribute("aria-pressed", String(btn.dataset.name === name));
    note.value = session().text;
    drop.checked = false;
    status("");
    get("history").replaceChildren();
    get("total").textContent = "Loading notes…";
    await Promise.all([search(), list()]);
  });
}
for (const btn of personas) btn.onclick = () => switchUser(btn.dataset.name);
note.oninput = () => {
  session().text = note.value;
  status("");
  controls();
};
get("search").onsubmit = (e) => {
  e.preventDefault();
  status("");
  run(search);
};
get("save").onsubmit = (e) => {
  e.preventDefault();
  if (!selected || !note.value.trim()) {
    status("Write a note and select a source.", true);
    return;
  }
  run(async () => {
    const state = session();
    if (
      !state.pending ||
      state.pending.body !== note.value ||
      state.pending.lesson !== selected.id
    ) {
      state.pending = {
        request: crypto.randomUUID(),
        lesson: selected.id,
        body: note.value,
      };
    }
    status("Saving…");
    try {
      const result = await call("notes", {
        ...state.pending,
        loseReply: drop.checked,
      });
      state.pending = null;
      note.value = state.text = "";
      status(
        result.replayed
          ? "Already saved. No duplicate created."
          : "Saved with its source.",
      );
    } catch (error) {
      status(
        error.message === "403"
          ? "Source unavailable. Your text is still here."
          : "No confirmation. Retry to check the same save.",
        true,
      );
    } finally {
      drop.checked = false;
      await list();
    }
  });
};
switchUser("fern");
