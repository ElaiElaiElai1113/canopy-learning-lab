# Canopy · AI decisions, access and recovery

A learner should be able to trust both the source of a recommendation and the outcome of pressing Save. I worked on these problems as a full-stack contributor to a team building a learning platform. This account omits client identities, private source material, provider settings and operational data.

## What I contributed on the team

I designed and implemented course administration, connected published lessons to a member classroom and added progress tracking. I worked across React, TypeScript and PostgreSQL, from the publishing interface to row-level policies. I helped verify a content release by comparing records before and after migrations. Other engineers shared the platform, member journeys, AI product and release responsibilities.

**Search.** Long lessons made repeated text parsing expensive. I compared query plans, moved matching and ranking work into stored search vectors, and checked the ordered results and access behavior on a hosted environment. Storing derived values increases disk use and makes content changes more expensive. For a migration I would budget for the table rewrite and lock, compare the old and new results, and keep the previous read path available for rollback.

**AI retrieval.** In an earlier iteration I implemented document ingestion, transcript parsing, chunking, embeddings and retrieval from reviewed material. I checked citation references against the evidence supplied to the answer and displayed sources. A valid citation ID still cannot prove that a claim follows from the cited passage. That needs a separate relevance and factual review. The team later changed this implementation.

**Applied AI.** I worked on editable onboarding suggestions and interrupted speech input. In offline evaluation I checked whether script timing counted only words a person would say. I also built weekly coaching components across scheduling, scoped records, usage controls and reminders. Simulated input and development tests leave real microphone behavior, model quality and production adoption open.

**Reliability.** I worked on retrying interrupted drafts, handling uncertain notification delivery, rejecting duplicate webhook events and checking account changes during saves. Where a second write could repeat work, I added a verification read. The lab below explores a different design for a server that supports replaying an operation ID.

**Agent workflows.** I built guided briefs, reusable inputs, run histories, saved sources and recovery for unconfirmed results. I tied reports to stored measurements and tested how an advisor handled a missing record and a contradictory target. That controlled production exercise used fictional inputs. I also contributed to a small labeled AI discussion pilot. Other developers owned later parts of the assistant suite and the broader platform.

**Voice and media.** I built server-side voice usage reservations and settlement. I tested conflicting requests and duplicate provider reports against PostgreSQL locally. Live charging is outside that claim. I also implemented checks for asynchronous image results, contributed to real-time room access and worked on playback recovery. A connected participant could still receive no audible sound. I checked transport and decoded audio separately.

**Limits of the reconstruction.** These are selected engineering decisions I worked on. Canopy uses its own domain, implementation, data and examples. It does not reproduce the original product, visuals, private integrations, proprietary prompts, customer metrics or deployment environment.

## How the independent lab works

There are two search paths. The field notebook uses PostgreSQL full-text search on published lessons. The studio takes an instructor-reviewed transcript through a separate, access-controlled pipeline. Both use synthetic materials. The model and demo domain are independent choices for this reconstruction.

### From a transcript to a cited answer

```mermaid
flowchart TD
    T[Transcript] --> P[Small passages]
    P --> H{Instructor approval}
    H -->|Pending| X[Exclude]
    H -->|Approved| D[(PostgreSQL)]
    U[Learner question] --> A[Apply row policies and track access]
    D --> A
    A --> K[Shortlist by keyword overlap]
    K -->|No match| S[Abstain without generation]
    K -->|Local model| V[Qwen embeddings and cosine rerank]
    V --> G[Generate with up to two passages]
    G --> C{Citation in range?}
    C -->|Yes| Y[Show answer with excerpts]
    C -->|No| F[Labeled extractive fallback]
    K -->|Template mode| F
```

A restricted document never enters the candidate set. I shortlist up to eight passages before computing embeddings, which limits local inference work. A synonym-only match can be missed. I would measure retrieval recall against a labeled corpus before replacing this approach with a persistent vector index. The local generator returns a structured source number. The server checks the number and attaches the citation. A valid number still needs a human check for factual support. A high-scoring but irrelevant passage is a remaining risk.

### From a draft to a decision

One local model supports fourteen roles across onboarding, source-based answers, workshop design, outreach, reporting, coaching and creative work. The analyst receives rates computed from the saved counts. A writer passes a draft to an editor only after the learner chooses to continue. The poster layout is drawn by the app. The model writes copy. The speech sample is a fixture, and optional read-aloud uses a browser voice when available.

In the classroom, a database policy limits lesson publication. A progress event has a unique learner and lesson key. In the community, the instructor must review an AI reply before accepting it. The server adds a visible label. On the partner board, a submission and its review come from separate demo roles.

### Concurrency and operating limits

The lab serializes each learner’s studio writes with a transaction-scoped advisory lock. This keeps quota admission, replay checks and the saved result consistent on a small machine. Holding a connection during model inference would limit throughput on a busy service. For higher volume I would commit a short reservation, process it in a worker, and reconcile abandoned reservations before reusing units. The current ledger measures demo units, not inference cost.

Weekly check-ins store the next local Monday at 9 a.m. A UTC week key limits duplicate schedules and tasks. There is no unattended scheduler, calendar sync or actual dispatch. The delivery exercise records an inbound event, one simulated dispatch and a receipt check. Billing controls change a sandbox label. The map records the last station a learner selected. The separate media exercise uses two local WebRTC peers. No outside meeting service is contacted.

### Lesson search and replay-safe notes

```mermaid
flowchart LR
    UI[Notebook and learner selector] --> API[Local Node API]
    API --> TX[Transaction scoped to a fixture]
    TX --> R[Published lessons and allowed track]
    R --> S[Ranked excerpts with source IDs]
    S --> UI
    TX --> W[Check note owner and lesson access]
    W --> U[Unique learner and request ID]
    U --> N[Committed note]
```

The application pool connects as a non-owner role. Each transaction sets the fixture identity locally so a reused connection cannot carry that identity into the next transaction. The policies cover reads and inserts. Read access to a note also requires visibility of its source. Only the bootstrap connection can create the schema and seed lessons.

### Why the retry is safe

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant D as PostgreSQL
    B->>A: Save note with request R
    A->>D: Insert under learner and R
    D-->>A: Commit successful
    A-->>B: Injected timeout after commit
    B->>A: Retry same payload and R
    A->>D: Insert encounters unique constraint
    A->>D: Read winner and compare payload
    A-->>B: Return original note ID
```

The constraint decides which transaction wins. A separate statement at READ COMMITTED can see the winner after a concurrent insert finishes. An exact retry returns the original ID. Reusing the same key with changed content returns HTTP 409. A different learner can use the same ID independently.

This protects one logical request, including simultaneous retries. A fresh ID represents a new action. The field notebook keeps its pending ID in memory, so a full reload can lose it. Studio agent runs use the separate recovery path below. A production design would need a recovery protocol across reloads, a retention window, and server-side identity verification. External deliveries would also need a durable handoff and reconciliation when a provider cannot confirm an outcome.

### A reproducible performance exercise

Run `npm run compare`. The script adds 1,200 synthetic lessons in a separate temporary database, warms both paths and alternates their order. It measures eight local query round trips per path and persona. The comparison fails if the ordered IDs or ranks differ. The fixture returns 103 matches for Fern and 206 for Reed.

The baseline parses a repeated text fixture on every read. The alternative uses a generated vector with a GIN index. This experiment measures their combined effect on one deliberately repetitive corpus. Use the numbers from your own run, and inspect the query plan before attributing a gain to the index. Network latency, concurrent users, production content, write overhead and tail latency are outside this measurement.

### A browser bug that the database could not prevent

Switching users kept a draft’s text but could restore a different selected lesson. Both lessons were allowed, so a database permission check alone would accept the wrong citation. I scoped the search query and chosen lesson to the same learner as the draft. The browser check changes learners, performs a second search, then checks all three values before retrying a save.


## When the model gets the numbers wrong

I supplied three new fictional worksheets to Qwen 2.5 3B running locally. Each case checks the returned source, decision and arithmetic independently. The model receives the counts and the task, while the expected answer is computed separately. The result below records one run and says nothing about overall model accuracy.

| Input | Observed response | Independent check |
| --- | --- | --- |
| Lagoon 01, six then nine attendees out of ten | Supported, 60% to 90% | Correct source and both rates |
| No worksheet | Abstained with no source or rates | Withheld the verdict. The review flow asks for a worksheet |
| Tide B, four then six out of ten, target 75% | Supported, 60% to 60% | Held for review. The first measurement was 40%, and the target was different. |

In a separate report draft, Qwen used the 25% booking rate in place of the 30% attendance rate. I changed the interface between inference and the application. The field report now fills in rates from the saved worksheet and constrains the model to selecting a follow-up. A [regression test](evidence.test.js) supplies the bad answer directly. The experimental evaluation keeps the raw candidate visible so reviewers can inspect failures.

```mermaid
flowchart LR
    W[Worksheet] --> M[Structured model response]
    W --> C[Calculate measured rates]
    M --> G[Compare source, rates and decision]
    C --> G
    G -->|Missing| Q[Ask for the record]
    G -->|Conflict| H[Hold for review]
    G -->|Consistent| S[Show measured counts]
```

Run `npm run check:model` for a local provider check. It requires all roles to use actual model inference and exercises the evaluation. It reports disagreements separately from transport failures. CI runs fixed examples without a model. The three passing template examples do not certify a model.

## What happens when the reply disappears

Before a Studio assistant request leaves the browser, the UI records an opaque request ID for its learner and role. If storage cannot be verified, the UI stops dispatch. The server serializes that learner’s write and commits a history record before optionally dropping the reply. A lookup for the same learner, role and ID reads that result without another inference. A different learner cannot use the receipt. An unknown receipt cannot prove that an external provider did no work. This demo cannot guarantee exactly-once execution across a process crash or independent browser tabs.

## Voice accounting in six fictional minutes

```mermaid
sequenceDiagram
    participant A as Caller A
    participant B as Caller B
    participant API as Local API
    participant DB as PostgreSQL
    A->>API: Request the six-minute round
    B->>API: Request the same round
    API->>DB: Serialize by learner and record one hold
    DB-->>API: One hold and one conflict
    API-->>A: Accepted in this example
    API-->>B: Already reserved
    A->>API: Simulate four used minutes
    API->>DB: Close this hold once
    DB-->>API: Four used and two released
    A->>API: Repeat the same report
    API-->>A: Return the existing receipt
```

Either caller may win. A unique guard closes the hold on settlement or expiry. A conflicting report is rejected, including a late settlement after expiry. The [API tests](evidence.test.js) also check another learner, a lost final response and a concurrent expiry. At closure, used plus released equals held. Each round is independent. Reports are manually simulated. There is no billing provider, real charge, clock-based expiry worker or global account balance.

## Delivery and media failures

A simulated connector checks its status when accepting an event and again before dispatch. Pausing it prevents the queued item from going out. An uncertain dispatch has a receipt path. Weekly reminders require opt-in, a scheduled check-in and a unique weekly record. Dispatch is manual. An instructor reviews peer responses and a learner can flag an answer. Withdrawing source approval affects future retrieval, while private history retains prior answers.

The image exercise produces original canvas prints locally, deliberately fails jobs or sends malformed bytes. A generation counter suppresses stale callbacks. Only a decoded preview can become an in-view revision. The media room creates two browser peers, a synthetic tone and an animated canvas. It simulates a blocked player, then measures actual packets, decoded frames and nonzero signal after retry. The signal stays muted. Leaving the page closes the peers. This does not establish physical device quality, a microphone test or real network resilience.
