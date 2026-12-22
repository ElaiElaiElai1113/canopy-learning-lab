# Canopy · An AI field school

Two people ask the same question. One gets a cited answer. The other gets no source text. Canopy demonstrates how access, review, retrieval and AI generation work together. It also covers what happens when a save or notification loses its confirmation.

I built Canopy as an independent demo with sample ecology lessons and learner accounts. The [engineering case study](CASE-STUDY.md) explains how the lab handles access checks, model errors and retries.

![Canopy field station with an estuary map and a daily usage counter](studio-home.jpg)

## Watch the lab

[One-minute overview](media/post.mp4) · [Full walkthrough · 3m 50s](media/walkthrough.mp4) · [46 chapters and transcript](media/README.md)

The videos are silent with on-screen captions. GitHub may offer the MP4 as a download. The [short](media/post.srt) and [full](media/walkthrough.srt) subtitle files can also be imported into a video editor.

**The most interesting failure is at 1m 10s.** The local model reported 60% for a visit where four out of ten people attended. The evaluation compared the actual counts, the proposed decision and the source. The incorrect answer is visible alongside the check that caught it.

![Canopy holds an incorrect model verdict for review](media/model-review.jpg)

## Run it

Use macOS or Linux, Node.js 20 or newer and PostgreSQL 14 or newer. Put the server tools `initdb` and `pg_ctl` on your PATH. Run as a regular user. The browser check also needs Google Chrome.

```sh
npm ci --ignore-scripts
npm test
npm run browser
npm run compare
npm start
```

Open [the studio](http://127.0.0.1:4178/studio). A fresh PostgreSQL cluster runs on a private Unix socket. Ctrl+C stops it and removes its data. The default mode requires no cloud account, external service or existing database.

### Choose an inference mode

- **Template mode** runs with `npm start`. It uses the same database and access policies, then deterministic text templates and keyword retrieval. CI runs in this mode.
- **Local model mode** needs Ollama already running on loopback with `qwen2.5:3b` installed. Use `npm run check:model` to verify embeddings, generation, citation bounds and access. Start with `npm run studio` instead of `npm start`. The app never downloads a model. Model failures or invalid citations produce a labeled fallback. No paid provider is used.

### Try the AI workflow

1. As Reed, open **Onboarding**. Generate a proposal, edit it, and apply it. Only the confirmed profile is used as context for later writing and coaching.
2. In **Knowledge**, import the sample briefing for the field track. In **Ask Canopy**, ask the sample question before approval. There is no usable evidence yet.
3. Approve the source in Knowledge and ask again. Compare the citation with the actual passage. Switch to Fern and repeat. The field material is unavailable.
4. In **Agents**, review an invitation before handing it to the editor. Save the draft pack. In **Strategy**, calculate the attendance rate before proposing an experiment.
5. In **Creative studio**, revise a poster and test the speaking time of the sample script. In **Weekly coach**, schedule a check-in, ask for advice and confirm one task.
6. Publish a course lesson in **Classroom** and record completion. Compare tracks. As Fern, post a **Community** question or **Partners** proposal. As Reed, review a labeled AI draft or request changes.
7. In **Automations**, receive the sample event, simulate a timeout, then verify the receipt. **Operations** shows the activity history, simulated billing and daily unit usage. **Expedition** records a crew check-in and a daily mission.

![A local Qwen response cites a reviewed field briefing. The source excerpts remain visible for comparison.](source-review.jpg)

### Stress the AI workflow

| Studio view | Try it as Reed | Evidence |
| --- | --- | --- |
| Model checks | Run the three worksheets. Switch to local model mode for genuine inference. | [Independent grader](judgment.js) and [recorded evaluation](CASE-STUDY.md#when-the-model-gets-the-numbers-wrong) |
| Specialists | Calculate rates in Strategy, then draft a field report. Try five outreach formats. | [Role prompts, local fallback and computed rates](inference.js) |
| Run recovery | Drop a reply, reload, switch to Fern, then return to Reed and check the receipt. | [Browser path](public/studio.js) and [API assertions](evidence.test.js) |
| Voice ledger | Race two sessions, settle and replay. Start another round, expire the hold and submit a late report. | [PostgreSQL transaction path](platform.js) and [race tests](evidence.test.js) |
| Image jobs | Cancel a delayed print or reject malformed bytes. Keep a valid revision. | [Browser renderer](public/media.js) with session-only artwork |
| Media room | Connect, retry playback and inspect packet counts, decoded video and audio levels. | [WebRTC loopback](public/media.js) and [Chrome checks](studio-browser.js) |

The fourteen assistant roles use one optional local model. The three-case evaluation is separate. Template mode runs fixed examples to exercise the grader. CI uses this mode. An evaluation consumes three sample units. Restart the local server to create a fresh temporary database.

### Try the [field notebook](http://127.0.0.1:4178/)

1. Search for **mangrove** as Fern. Switch to Reed. The same term now returns two published lessons. Neither learner can see the unpublished one.
2. Select **Mapping a mangrove**, write a note and enable **Simulate a lost confirmation**. Save once. The API deliberately returns a timeout after the commit.
3. Choose **Retry same save**. Open **Saved notes**. The count stays at one.
4. Switch back to Fern. Reed’s note disappears. Return to Reed to verify it persisted.

## Where to inspect the guarantees

| Question | Evidence |
| --- | --- |
| Which passages reach the model? | [Scope and admission](platform.js), [ranking and generation](inference.js), [local inference check](check-model.js) |
| How are budgets, partner review and lost replies tested? | [Platform API tests](platform.test.js) and [studio browser journeys](studio-browser.js) |
| Can someone save against a hidden source by skipping the UI? | [Database policies](schema.sql) and the denied API test in [lab.test.js](lab.test.js) |
| What if 16 requests race or two writers send different text? | [Insert and replay path](server.js) and [parallel tests](lab.test.js) |
| Can a draft inherit another learner’s selected lesson? | [Browser state](public/app.js) and [Chrome regression](browser-check.js) at 390 and 1440 px |
| Does faster search change which results appear? | [Reproducible comparison](compare.js) of ordered IDs and ranks for both learners |
| How are connections scoped? | [Database lifecycle and transaction helper](database.js) |

## Scope

This is a single-machine lab. Anyone using it can select either sample learner. The selector is a test fixture. A deployed service would have to derive the learner from a verified session, enforce enrollment changes and protect request history across reloads. Keep the demo on localhost and use sample text. The notebook retains pending saves in memory. The studio stores unresolved run IDs in local browser storage by learner and role. Stopping the server clears the database. A receipt from a previous database cannot restore a deleted run.
