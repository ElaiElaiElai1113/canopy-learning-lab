# Canopy walkthrough

[Full film · 3m 50s](walkthrough.mp4) · [Short cut · 1m](post.mp4)

Both videos are silent. All footage comes from the independent demonstration. The local model made mistakes, including a conflicting attendance estimate shown at 1m 10s.

| Start | Chapter | What happens |
| --- | --- | --- |
| 0:00 | Introduction | I built this field school to test AI decisions, access rules and recovery after failure. |
| 0:05 | Inside the studio | A browser talks to Node.js and PostgreSQL. A local Qwen model generates drafts and vectors. |
| 0:10 | Start with a goal | A follow-up question shapes the interview. The learner reviews the suggested goal before saving it. |
| 0:15 | From transcript to passages | I split meeting notes into small passages and keep each source behind a review step. |
| 0:20 | No evidence yet | Before approval, the advisor finds no eligible passage. It declines to answer. |
| 0:25 | An instructor approves it | The source is now searchable for learners on the field track. |
| 0:30 | A traceable answer | Keywords narrow the search. Local vectors rerank the passages. The API checks the citation number. |
| 0:35 | Same question, different learner | Fern lacks access to the field track. The restricted transcript never enters the model context. |
| 0:40 | Withdraw a source | Revoke approval and the next retrieval excludes the document. Prior answers remain in private history. |
| 0:45 | From a goal to a draft | A writing assistant uses the saved goal to draft an invitation for volunteers. |
| 0:50 | Review the handoff | A second assistant turns a reviewed invitation into a confirmation. Both drafts stay local. |
| 0:55 | Find the bottleneck | Of 40 bookings, 12 people attended. The app computes the rates before the analyst suggests an experiment. |
| 1:00 | A report with a source | Code supplies both rates. Qwen chooses a follow-up. I keep the worksheet with the report. |
| 1:05 | Three tests for one model | I gave Qwen a saved worksheet, a missing record and a conflicting target. Code checked each answer. |
| 1:10 | A wrong answer caught | Qwen said 60% twice. Four out of ten is 40%. The grader flagged the mismatch for review. |
| 1:15 | Start with a hypothesis | A research assistant proposes an audience and a question to validate its needs. |
| 1:20 | Design the workshop | A second role turns the brief into a workshop with a skill participants can practice. |
| 1:25 | Adapt the invitation | Choose from five channels. This SMS is a private draft. Nothing leaves the lab. |
| 1:30 | A script for the host | The confirmation assistant writes spoken directions for the workshop. |
| 1:35 | Keep each revision | The designer writes poster copy. The learner can edit and save versions without losing earlier drafts. |
| 1:40 | Time the spoken words | The evaluator skips stage directions and checks a timed script against its target. |
| 1:45 | Reject a broken result | A malformed image fixture fails decoding. Canceled jobs cannot overwrite a later preview. |
| 1:50 | Review before saving | I check that a local render decodes before saving the preview. This artwork uses a canvas. |
| 1:55 | A plan for next week | The app schedules a check-in in Manila time. The coach turns a blocker into a suggested action. |
| 2:00 | One task per week | The learner confirms one action. A database constraint prevents a second weekly task. |
| 2:05 | One reminder per week | I opt in and trigger a simulated reminder. Repeated requests share one weekly limit. |
| 2:10 | Publish and track progress | The instructor publishes a field lesson. Completing it records progress and awards points once. |
| 2:15 | A different catalog | The same classroom shows only open lessons to a basic learner. PostgreSQL also rejects a direct restricted write. |
| 2:20 | A labeled AI peer | A learner posts a question. The instructor reviews the generated reply before accepting it. |
| 2:25 | A second reviewer | Fern submits a project. Reed can approve it or ask for changes. Authors cannot approve their own work. |
| 2:30 | Meet at the river | A shared map records the crew’s check-ins. Each learner can record one field mission a day. |
| 2:35 | Connected but silent | I simulate a blocked player between two real browser peers. The receiver needs an explicit retry. |
| 2:40 | Verify the signal | The receiver measures decoded frames, audio packets and signal level. The test uses a synthetic tone. |
| 2:45 | A missing receipt | A simulated CRM event times out after delivery. The queue blocks a second dispatch. |
| 2:50 | Reconcile the event | Checking the receipt resolves the uncertainty without sending twice. |
| 2:55 | Pause a connector | Pausing a simulated channel blocks new events and checks queued deliveries again before dispatch. |
| 3:00 | A missing model reply | The response drops after the run commits. The browser retains a request ID without the prompt. |
| 3:05 | Recover without rerunning | After reload, the API checks learner and role, then returns the original result. No extra usage. |
| 3:10 | The save went through | I simulate a timeout after PostgreSQL commits a field note. The learner still has their text. |
| 3:15 | Retry without a duplicate | Sixteen parallel requests, two learners, one request ID. PostgreSQL stored two notes, one for each learner. |
| 3:20 | One hold wins | Two callers race for six fictional minutes. A PostgreSQL transaction admits one and denies the other. |
| 3:25 | Balance the minutes | A simulated final report spends four minutes. The ledger releases the remaining two. |
| 3:30 | Replay the final report | Repeating a provider report returns the original receipt. No extra usage is recorded. |
| 3:35 | Reject a late report | In a new round the hold expires. A late report cannot reopen it or spend released minutes. |
| 3:40 | Count every run | The usage ledger tracks each assistant against a daily allowance. Credits and billing are simulated. |
| 3:45 | Canopy | Inspect the code, run the tests and try the failure cases. |
