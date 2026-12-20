# Two boundaries in a learning platform

A learner should be able to trust both the source of a recommendation and the outcome of pressing Save. I worked on these problems as a full-stack contributor to a team building a learning platform. This account omits client identities, private source material, provider settings and operational data.

## What I contributed on the team

I designed and implemented course administration, connected published lessons to a member classroom and added progress tracking. I worked across React, TypeScript and PostgreSQL, from the publishing interface to row-level policies. I helped verify a content release by comparing records before and after migrations. Other engineers shared the platform, member journeys, AI product and release responsibilities.

**Search.** Long lessons made repeated text parsing expensive. I compared query plans, moved matching and ranking work into stored search vectors, and checked the ordered results and access behavior on a hosted environment. Storing derived values increases disk use and makes content changes more expensive. For a migration I would budget for the table rewrite and lock, compare the old and new results, and keep the previous read path available for rollback.

**AI retrieval.** In an earlier iteration I implemented document ingestion, transcript parsing, chunking, embeddings and retrieval from reviewed material. I checked citation references against the evidence supplied to the answer and displayed sources. A valid citation ID still cannot prove that a claim follows from the cited passage. That needs a separate relevance and factual review. The team later changed this implementation.

**Applied AI.** I worked on editable onboarding suggestions and interrupted speech input. In offline evaluation I checked whether script timing counted only words a person would say. I also built weekly coaching components across scheduling, scoped records, usage controls and reminders. Simulated input and development tests leave real microphone behavior, model quality and production adoption open.

**Reliability.** I worked on retrying interrupted drafts, handling uncertain notification delivery, rejecting duplicate webhook events and checking account changes during saves. Where a second write could repeat work, I added a verification read. The lab below explores a different design for a server that supports replaying an operation ID.

## How the independent lab works

The searchable material is a handful of original ecology lessons. Canopy uses PostgreSQL full-text search. No language model or embedding service runs in this example.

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

This protects one logical request, including simultaneous retries. A fresh ID represents a new action. The browser keeps the pending ID in memory, so a full reload can lose it. A production design would need a recovery protocol across reloads, a retention window, and server-side identity verification. External deliveries would also need a durable handoff and reconciliation when a provider cannot confirm an outcome.

### A reproducible performance exercise

Run `npm run compare`. The script adds 1,200 synthetic lessons in a separate temporary database, warms both paths and alternates their order. It measures eight local query round trips per path and persona. The comparison fails if the ordered IDs or ranks differ. The fixture returns 103 matches for Fern and 206 for Reed.

The baseline parses a repeated text fixture on every read. The alternative uses a generated vector with a GIN index. This experiment measures their combined effect on one deliberately repetitive corpus. Use the numbers from your own run, and inspect the query plan before attributing a gain to the index. Network latency, concurrent users, production content, write overhead and tail latency are outside this measurement.

### A browser bug that the database could not prevent

Switching users kept a draft’s text but could restore a different selected lesson. Both lessons were allowed, so a database permission check alone would accept the wrong citation. I scoped the search query and chosen lesson to the same learner as the draft. The browser check changes learners, performs a second search, then checks all three values before retrying a save.
