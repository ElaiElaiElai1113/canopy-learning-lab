export const menuExtras = {
  specialists: [
    "Specialists",
    "Prepare a workshop, tailor an invitation and report on the latest saved attendance.",
  ],
  checks: [
    "Model checks",
    "Compare model decisions with independently calculated attendance. Inspect each disagreement before using an answer.",
  ],
  recovery: [
    "Run recovery",
    "Interrupt the response after a model run commits. Reload, switch learner or look up the original receipt.",
  ],
  voice: [
    "Voice ledger",
    "Two simulated callers compete for six minutes. PostgreSQL records the hold and closes it once.",
  ],
  images: [
    "Image jobs",
    "Exercise an asynchronous renderer with original local artwork. No image model or paid service is called.",
  ],
  room: [
    "Media room",
    "Connect two local WebRTC peers with a generated signal. No camera, microphone or external server.",
  ],
};
export function evidencePages(ui) {
  const {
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
  } = ui;
  const titles = {
    scout: "Audience research",
    offer: "Workshop design",
    outreach: "Outreach",
    script: "Spoken confirmation",
    briefing: "Field report",
  };
  const agents = Object.keys(titles);
  const pct = (n) => (Number.isFinite(n) ? n + "%" : "—");
  const rate = (q) => pct(q?.before) + " → " + pct(q?.after);
  function checks() {
    const r = last("audit");
    const actions = trainer()
      ? group(
          btn("Run three cases", "audit"),
          note("3 demo units · one per example"),
        )
      : note("Switch to Reed to run the evaluation.");
    const cards = (r?.cases || [])
      .map((c, i) => {
        const w = c.worksheet,
          a = c.answer;
        const label = [
          "Saved worksheet",
          "Missing evidence",
          "Conflicting target",
        ][i];
        const answer = a
          ? String(c.decision) +
            " · " +
            (a.source ?? "no source") +
            " · " +
            rate(a)
          : "No usable response";
        const why = Object.entries(c.checks)
          .filter(([, v]) => !v)
          .map(([k]) => k)
          .join(", ");
        return panel(
          label,
          '<div class="row">' +
            tag("0" + (i + 1)) +
            '<strong class="' +
            (c.pass ? "pass" : "flag") +
            '">' +
            (c.pass ? "Passed" : "Held for review") +
            "</strong></div>" +
            note(
              w
                ? w.source +
                    " · " +
                    w.before.join("/") +
                    " to " +
                    w.after.join("/") +
                    (w.target !== null ? " · target " + w.target + "%" : "")
                : "No attendance record for this learner.",
            ) +
            box("Candidate", answer) +
            box("Independent check", c.expected + " · " + rate(c.verified)) +
            "<strong>" +
            [
              "Use measured attendance",
              "Ask for a worksheet",
              "Review the conflicting target",
            ][i] +
            "</strong>" +
            note(
              why
                ? "Mismatch in " + why + "."
                : "Decision, source and rates agree.",
            ),
        );
      })
      .join("");
    return (
      '<section class="verdict"><div>' +
      tag(r ? r.engine : "Attendance · three cases") +
      "<h2>" +
      (r
        ? r.cases.filter((c) => c.pass).length + " / 3 passed"
        : "Can we trust the answer?") +
      "</h2></div>" +
      actions +
      "</section>" +
      (r
        ? '<div class="tiles">' + cards + "</div>"
        : panel(
            "Expected behavior",
            note(
              "Use the recorded counts. Ask for missing information. Flag targets that contradict the measured baseline.",
            ),
          )) +
      note(
        "Fixed examples test the grader only. Local AI mode sends the worksheets to Qwen. A failed case stays visible.",
      )
    );
  }
  function specialists() {
    const drafts = events("run").filter((e) => agents.includes(e.result.agent));
    const r = drafts[0]?.result;
    const channels = [
      "SMS",
      "Email",
      "Community",
      "Direct message",
      "Network post",
    ];
    return grid(
      panel(
        "Workshop brief",
        area(
          "text",
          "Audience, activity and timing",
          r?.prompt ||
            "New volunteers will map tide pools on Saturday at 8 am. Gather at the field station.",
        ) +
          (trainer()
            ? group(
                btn("Research audience", "ai:scout"),
                btn("Design workshop", "ai:offer", true),
              )
            : note(
                "Research, workshop design and reports require an instructor.",
              )) +
          select(
            "channel",
            "Draft channel",
            channels.map((c) => [c, c]),
          ) +
          group(
            btn("Write invitation", "ai:outreach"),
            btn("Draft script", "ai:script", true),
          ) +
          (trainer()
            ? group(
                btn("Draft field report", "ai:briefing"),
                link("Enter counts", "analysis"),
              ) +
              note(
                "Reports use your last saved worksheet. Other roles use the editable brief.",
              )
            : ""),
      ),
      panel(
        r ? titles[r.agent] : "Review desk",
        r
          ? (r.worksheet
              ? tag("Saved attendance · " + pct(r.worksheet.attendance))
              : "") +
              (r.channel ? tag(r.channel) : "") +
              engine(r) +
              details(
                "Input snapshot",
                r.worksheet ? JSON.stringify(r.worksheet) : r.prompt,
              ) +
              group(
                btn("Read aloud", "read:" + r.agent, true),
                link("Review handoff", "agents"),
              )
          : note("Choose a specialist. Nothing is sent."),
        true,
      ) +
        panel(
          "Previous work",
          drafts
            .slice(1, 6)
            .map(({ result: r }) => details(titles[r.agent], r.body))
            .join("") || note("No earlier drafts."),
        ),
    );
  }
  function recovery() {
    const open = ui.unresolved();
    const r = ui.recovered();
    return grid(
      panel(
        "Dispatch once",
        area(
          "text",
          "Writer brief",
          "Invite the reef crew for a Saturday shoreline count.",
        ) +
          (open.length
            ? note("Check the matching receipt before another dispatch.")
            : btn("Run and drop reply", "drop")) +
          note(
            "The server commits the run, then simulates a timeout. Only the request ID is saved in browser storage.",
          ),
      ),
      panel(
        "Receipt lookup",
        open.length
          ? tag("Confirmation missing") +
              open
                .map(
                  (k) =>
                    box("Waiting for confirmation", k) +
                    btn("Check receipt", "receipt:" + k),
                )
                .join("")
          : r
            ? tag("Recovered without dispatch") +
              engine(r) +
              note(
                "The response came from saved history. No second model call was made.",
              )
            : tag("No unresolved runs") +
              note("Pending receipts are separate for each learner and role."),
        true,
      ) +
        panel(
          "Writer usage",
          group(
            stat(
              "Saved runs",
              events("run").filter((e) => e.result.agent === "writer").length,
            ),
            stat(
              "Units",
              events("run")
                .filter((e) => e.result.agent === "writer")
                .reduce((sum, e) => sum + e.units, 0),
            ),
          ),
        ),
    );
  }
  function voice() {
    const h = last("reserve");
    const end =
      h &&
      events("settle")
        .concat(events("expire"))
        .find((e) => e.result.id === h.id);
    const total = h?.held ?? 6,
      used = end?.result.used ?? 0,
      released = end?.result.released ?? 0;
    const current =
      ui.ledgerMessage() ||
      (end
        ? end.kind === "expire"
          ? "Hold expired"
          : "Report settled"
        : h
          ? "Six minutes reserved"
          : "Ready for two callers");
    return grid(
      panel(
        "Session challenge",
        tag("Fictional minutes") +
          note(
            "Each round has a fresh allowance. Both callers request the entire balance at the same time.",
          ) +
          (!h || end
            ? btn("Race two sessions", "race")
            : group(
                btn("Settle four minutes", "settle"),
                btn("Expire hold", "expire", true),
              )) +
          (end
            ? btn(
                end.kind === "expire" ? "Send late report" : "Repeat report",
                "repeat",
                true,
              )
            : "") +
          note(
            "Expiry and final usage are manual provider fixtures. No real call or charge.",
          ),
      ),
      panel(
        "Settlement receipt",
        tag(current) +
          '<div class="minutes" aria-hidden="true">' +
          Array.from(
            { length: total },
            (_, i) =>
              '<i class="' +
              (i < used ? "spent" : end ? "released" : h ? "held" : "") +
              '"></i>',
          ).join("") +
          "</div>" +
          group(
            stat("Held", h && !end ? total : 0),
            stat("Used", used),
            stat("Released", released),
          ) +
          box(
            "Balance check",
            end
              ? used +
                  " used + " +
                  released +
                  " released = " +
                  total +
                  " reserved"
              : h
                ? "6 reserved · 0 remaining"
                : "6 minutes available",
          ) +
          note(
            events("settle").length +
              " settlements · " +
              events("expire").length +
              " expired · " +
              events("reserve").length +
              " rounds",
          ),
        true,
      ),
    );
  }
  function images() {
    return grid(
      panel(
        "Shoreline print",
        select("fixture", "Local job outcome", [
          ["ok", "Valid print"],
          ["malformed", "Malformed result"],
          ["failed", "Provider error"],
          ["late", "Late response"],
        ]) +
          group(
            btn("Render preview", "render"),
            btn("Cancel job", "cancel", true),
          ) +
          note(
            "A canceled or stale result can never replace your last saved print.",
          ),
      ),
      panel(
        "Revision preview",
        '<strong id="media-status" role="status">No render yet</strong><canvas id="print" width="800" height="420" hidden></canvas><div id="keep"></div><div id="prints"></div>',
        true,
      ),
    );
  }
  function room() {
    return grid(
      panel(
        "Signal path",
        tag("Browser loopback") +
          note(
            "Animated test card → WebRTC → decoded frames and a muted audio analyser.",
          ) +
          group(
            btn("Connect peers", "connect"),
            btn("Leave room", "leave", true),
          ) +
          note(
            "Simulated playback refusal tests the retry path. Packet counts and decoded levels are live. Audio stays silent.",
          ),
      ),
      panel(
        "Receiver",
        '<strong id="media-status" role="status">Room offline</strong><video id="receiver" muted playsinline></video><div id="play"></div><div id="meters" class="action"></div>',
        true,
      ),
    );
  }
  return { checks, specialists, recovery, voice, images, room };
}
