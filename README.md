# Canopy · A field school for testing unreliable saves

What happens when a learner taps Save, the database commits, and the response disappears? Canopy lets you interrupt that response, retry the same request, and switch learners to see who can read the note.

I built this independent, local teaching demo with fictional lessons. Its [engineering case study](CASE-STUDY.md) explains the team experience that informed it. All code, fixtures, visuals and measurements here belong to this example.

![The Canopy notebook shows one accessible mangrove lesson and a form to save a note with its source.](notebook.jpg)

## Run it

Use macOS or Linux, Node.js 20 or newer and PostgreSQL 14 or newer. Put the server tools `initdb` and `pg_ctl` on your PATH. Run as a regular user. The browser check also needs Google Chrome.

```sh
npm ci --ignore-scripts
npm test
npm run browser
npm run compare
npm start
```

Open [the notebook](http://127.0.0.1:4178). A fresh PostgreSQL cluster runs on a private Unix socket. Ctrl+C stops it and removes its data. The app requires no cloud account, external service or existing database.

1. Search for **mangrove** as Fern. Switch to Reed. The same term now returns two published lessons. Neither learner can see the unpublished one.
2. Select **Mapping a mangrove**, write a note and enable **Simulate a lost confirmation**. Save once. The API deliberately returns a timeout after the commit.
3. Choose **Retry same save**. Open **Saved notes**. The count stays at one.
4. Switch back to Fern. Reed’s note disappears. Return to Reed to verify it persisted.

## Where to inspect the guarantees

| Question | Evidence |
| --- | --- |
| Can someone save against a hidden source by skipping the UI? | [Database policies](schema.sql) and the denied API test in [lab.test.js](lab.test.js) |
| What if 16 requests race or two writers send different text? | [Insert and replay path](server.js) and [parallel tests](lab.test.js) |
| Can a draft inherit another learner’s selected lesson? | [Browser state](public/app.js) and [Chrome regression](browser-check.js) at 390 and 1440 px |
| Does faster search change which results appear? | [Reproducible comparison](compare.js) of ordered IDs and ranks for both learners |
| How are connections scoped? | [Database lifecycle and transaction helper](database.js) |

## Scope

This is a single-machine lab. Anyone using it can select either fictional learner. The selector is a test fixture. A deployed service would have to derive the learner from a verified session, enforce enrollment changes and protect request history across reloads. Keep the demo on localhost and use fictional text. Closing the tab clears pending request IDs. Stopping the server clears the database.
