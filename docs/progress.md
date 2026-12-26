# Progress Tracker

Resume point for any AI coding agent. Update after every task. Never mark a task Completed without successful verification.

## Current State
- **Stage:** The hosted frontend and API are responding. Task 13.1 is complete.
- **Current phase:** P13
- **Current task:** 13.2–13.4, confirm the hosted backend configuration and finish live verification.
- **Blockers:** Hosted proxy/datastore configuration and authenticated live contract checks remain unverified. The load test needs a clock-synchronized runner to measure one-way latency. Q-07 (Ask auth) remains open.
- **Latest phase commit:** `fix(api): configure production startup for Render`
- **Next recommended action:** Confirm the Render configuration and finish hosted acceptance from a synchronized runner.

## Last Session Summary
2026-12-26 — Verified the public Vercel demo at 1280 px and 360 px in separate clean Chromium contexts. Render served match data, and WebSocket deliveries advanced both scoreboards. Public API and anonymous access checks passed. The 50-client hosted run delivered ordered updates across five reconnects. Its server-relative latency samples were negative, so the script rejected the latency measurement.
2026-12-26 — Completed 13.1. The production image ran migrations twice, passed the health probe and all five contract tests, and stopped cleanly as a non-root process. All 92 workspace tests, formatting, lint and typecheck passed. The owner approved one always-on Render Starter API, Basic PostgreSQL and Starter Key Value for 13.2.
2026-12-26 — Completed Phase 12. All five contract tests and 90 regression tests passed locally with PostgreSQL and Redis. Formatting, lint, typecheck and the production web build passed. The 50-client test measured p50/p99/max of 9/35/36 ms and five ordered reconnects. Security review added example JWT secret rejection in production and a WebSocket payload limit check. npm audit reported zero advisories. Hosted verification and production proxy configuration remain pending.
2026-12-25 — Committed Phase 10 as `5ce8005` and completed Phase 11. Chromium installed the PWA, reloaded a last-known scorecard with the web origin stopped, and caught up from seq 210 through 213. All 88 tests, formatting, lint, typecheck and web build passed. Hosted installation remains pending.

2026-12-25 — Committed Phase 9 as `9e7f60e` and completed Phase 10. Added three grounded highlights per completed innings, with verified wording, template fallback and HTTP history. All 86 tests, formatting, lint, typecheck and web build passed. Chromium verified live highlights at 360 px and desktop reload. Live Groq and hosted verification remain pending.

2026-12-25 — Completed Phase 9. HAProxy split 50 clients evenly across two APIs. Live p50/p99/max were 21/61/61 ms across 440 samples, and five reconnects preserved ordered sequences. Killing the simulator leader shifted control to the other API. All 82 tests, formatting, lint, typecheck, web build and the local scale image build passed. Hosted verification remains pending.

2026-12-25 — Task 9.3 verified shared Redis windows for chat and Ask across two API instances, including blocked chat attempts, expiry and outage behavior.

2026-12-25 — Task 9.2 verified PostgreSQL advisory-lock takeover after terminating the leader’s database session. Simulator writes use the lock-owning session, and each leader reconciles scoring and commentary on startup.

2026-12-25 — Task 9.1 added Redis match event transport with in-memory fallback. Two API listeners verified cross-instance fan-out and ordered recovery from a Redis subscriber interruption. All 79 tests, web build, lint and typecheck passed. Leader election, shared rate limits and two-instance load verification remain pending.

2026-12-24 — Phase 8 verified locally. All 78 tests, web build, lint, typecheck and formatting passed. Keyboard checks, virtual screen reader review and axe audit passed. Native VoiceOver and NVDA, hosted verification and live Groq checks remain pending. Temporary test servers stopped. Pre-existing lockfile edits remain separate.

2026-12-24 — Phase 7 committed locally as 2cc87c3. All 77 tests, formatting, lint, typecheck and web build passed. Checked auth, mobile and desktop match views, REST score agreement, reconnect, delayed commentary and retry in Chromium against an isolated API. Test servers stopped. Only the shared web dependency belongs to Phase 7 in package-lock.json. Preserve unrelated existing edits.

2026-12-24 — Phase 6 committed locally as e960544. 70 API and four shared tests, formatting, lint, typecheck and web build passed. Local 50-client test with a hanging model passed with 26 ms maximum latency. Live Groq and hosted tests remain unverified. Existing package-lock.json changes remain separate.

2026-12-24 — Phase 5 committed locally as 2b99167. The pre-existing lockfile edits remain separate. Ran all 67 tests, lint, typecheck, formatting and web build successfully. Groq tested offline with doubles only. The gitignored .env uses local rules without a Groq key.

2026-12-24 — Phase 4 added migration 004, shared bucket rules, fan prediction routes, scoring recovery, leaderboard REST and WebSocket updates. All 58 tests, lint, typecheck, formatting and build passed. Local PostgreSQL is running.

2026-12-23 (session 6) — Implemented and verified Phase 3. Local smoke servers stopped. Pre-existing lockfile edits remain in the working tree.

2026-12-23 (session 5) — Phase 2 approved and implemented in order. Created a gitignored local .env, started PostgreSQL and applied migrations. Stopped smoke servers. Preserved pre-existing lockfile edits alongside the API workspace dependency. Single-instance simulation until P9.

2026-12-22 (session 4): User approved Phase 0 and Phase 1, plus auth defaults and dependencies (ADR-022). Implemented tasks 1.1-1.4. Discarded an unexplained `package-lock.json` change, created a local `.env` (gitignored) and started the containers.

Session 3 (2026-12-21): Implemented Phase 0 (tasks 0.1-0.5).

Sessions 1-2 (2026-12-21): Requirements, clarifications and planning docs.

## Recently Created or Modified Files
Phase 12 added `tests/contract`, the root contract command, the production JWT configuration check and security regression coverage. Updated the README, environment example, verification records and AI usage log.
Phase 11 added the web manifest, icons, native service worker, offline fallback and install control, plus the scorecard snapshot store, read-only view and replay tests.

Phase 10 added migration 007, the summary worker and public endpoint, the match-feed highlights card, and persistence and merge tests. Reused rankings and number verification from Ask.

Phase 9 completed the API leader lifecycle, Redis rate-limit store, and the dedicated local Compose stack with HAProxy. Added leader and limiter integration tests and backend distribution checks to the WebSocket load script.

Task 9.1 added `apps/api/src/events/redisBus.ts` and `apps/api/test/redisBus.test.ts`, updated API wiring and the realtime, chat and commentary modules, and added `@redis/client` to the API workspace. The lockfile retains its pre-existing edits.

Phase 8 added prediction, leaderboard, chat and Ask components plus message merging and tests. Updated match views, socket handling, shared styles, accessibility, README and docs.

Phase 7 updated the web manifest, lockfile, app layout, styles, routing and docs. Added components for auth, match scores and delivery history, the API client, session context, feed hook, reducer and tests. The batting table can only identify players already observed facing a delivery.

Phase 6 added migration 006, commentary and Ask modules, and four API test files. Updated app wiring, LLM deadlines, HTTP ball history, chat and leaderboard tests, README and docs.

Phase 5 added 005_chat.sql, chat routes, moderation, rate limiter, Groq gateway, fake client and five API test files. Updated app.ts, README and docs.

Phase 3 added API realtime server, hub, replay, fanout, shared event schemas, WS test helpers and suites, and scripts/loadtest-ws.mjs. Updated app.ts, workspace manifests, lockfile, README and docs.

Phase 2 added shared types, scoreboard and tests, migrations 002 and 003, the ball repository, simulator, event bus, match and admin routes and six API test files. Updated app/server, API manifest, lockfile, README and docs.

Phase 1, under `apps/api/`: `migrations/001_users.sql`; `src/modules/users/{repo,routes}.ts`; `src/modules/auth/{routes,service,schemas,seed,loginLimiter}.ts`; `src/plugins/{auth,cors}.ts`; changed `src/{app,server,config}.ts`, `src/plugins/errors.ts`, `package.json`; tests `test/{users.repo,auth,roles,auth.security}.test.ts`, `test/helpers/app.ts`, changed `test/{health,config}.test.ts`. Also `package-lock.json`, `.env.example`, README and docs.

## Test and Verification Results

- 12.3 — npm audit reported zero advisories. Security regression tests passed, including rejection of the example production JWT secret and oversized WebSocket messages.
- 12.2 — 50 clients, 440 live delivery samples, five reconnects, and 36 ms maximum delivery latency. Separate PostgreSQL and hub profiling results are in docs/testing.md.
- 12.1 — Five black-box HTTP and WebSocket tests passed, including signup/login in setup, replay and the admin simulate check.

- 11.2 — 360 px offline reload preserved both innings totals with a 200-delivery cache. Reconnect resumed from seq 210 and applied seq 211–213 in order.
- 11.1 — Chromium found no installability errors, showed the install prompt, installed the PWA and loaded cached match pages and the offline fallback.

- 10.1 — Verified idempotent migration, stored innings completion and recovery, exactly three highlights, fallback and ordered delivery. The final ball reached clients while the fake model was pending. Chromium verified live delivery and history after reload.

- 9.4 — 50 clients across both replicas, 61 ms maximum live latency, five reconnects, and separate process-kill takeover with ordered recovery.
- 9.3 — Shared chat and Ask limits passed under cross-API concurrency. Verified expiration, isolation, and 503 during Redis interruption.
- 9.2 — Terminated the PostgreSQL leader session and verified the other API took over simulation and commentary without sequence gaps.

- 9.1 — Redis 7 and PostgreSQL 16 integration passed for balls, chat, commentary, leaderboard, subscriber resubscription and PostgreSQL replay. Full suite passed with 71 API, four web and four shared tests.

- 8.5 — Keyboard flow, virtual screen reader checks and axe passed across 17 panel and viewport combinations. Native screen reader testing remains outstanding.

- 8.4 — Chromium verified keyboard submission, suggested question, grounded answer, normal refusal and retry feedback. Web typecheck passed.

- 8.3 — Two Chromium sessions verified live chat, history, plain text, 422 and 429 feedback and scroll retention. Four web tests and typecheck passed.

- 8.2 — Chromium showed empty rankings, then live rank 1 for the current fan and the same entry after reload. Typecheck passed.

- 8.1 — 360 px Chromium saved and restored a pick, showed the lock, received points and handled a simulated 409. Web typecheck passed.

- 7.4 — Three reducer tests and Chromium checks passed for pending, live, restored and missed commentary.

- 7.3 — Compared Chromium scores with the API on three successive deliveries and verified offline recovery from seq 161. Checked desktop and 360 px layouts.

- 7.2 — Web build and 360 px Chromium signup, session restore, logout, login and match list passed against the isolated API.

- 7.1 — Feed reducer and contiguous reconnect cursor tests plus web typecheck passed.

- 6.4 — Authenticated Ask verified for stored answers, refusals, validation, timeouts and both 429 cases. Migration rerun was clean.

- 6.3 — Golden questions, model failure handling and number checks passed with API typecheck.

- 6.2 — Stats fixture and typecheck passed across all nine queries, ties, extras, run-outs, both innings and cycle resets.

- 6.1 — Migration 006, API typecheck and five tests passed covering delayed, invalid and failed completions, backlog recovery, history and interleaved WebSocket events.

- 5.5 — Two real clients received accepted chat and ordered balls. Nine Phase 5 tests passed including 422, quota and provider failures.

- 5.4 — Local abuse and banter cases, strict JSON, prompt separation and fallback tests passed.

- 5.3 — Groq endpoint, model list and limits reviewed. Four offline gateway tests and API typecheck passed.

- 5.2 — Sliding windows, isolation and Retry-After verified using a fake clock.

- 5.1 — Migration 005 and chat history, auth, validation and live delivery passed.

- 4.4 — Rank order, personal picks, cumulative totals and WebSocket delivery passed.

- 4.3 — Scorer passed recovery, concurrent settlement, extras and void checks.

- 4.2 — API typecheck and predictions passed including parallel submissions and the wide lock.

- 4.1 — Migration 004 applied and rerun cleanly. All four shared tests passed including boundaries and the scoring matrix.
2026-12-23, Phase 3 — Formatting, lint, typecheck, web build and 53 tests passed (51 API, 2 shared, no web tests). Local 50-client run with 440 live samples and five reconnects had p50/p99/max of 5/23/23 ms and 6 ms maximum spread. At a 250 ms simulator interval the same check passed at 5/9/10 ms and 4 ms maximum spread. No sequence gaps or duplicates. Hosted verification remains pending.

- 3.4 — Load script passed locally with 50 clients, 440 live samples, five reconnects, p50 5 ms, p99 and max 23 ms, largest inter-client spread 6 ms.
- 3.3 — Runner bus fan-out, metrics, heartbeat and backpressure verified. All four WebSocket tests and API typecheck passed.
- 3.2 — Replay and API typecheck passed with a paused query, overlapping live events, interrupted replay, 501-ball history and future cursors.
- 3.1 — Added shared event schemas, upgrade handling and match registry. ws.connect and API typecheck passed.

2026-12-23, Phase 2 — Format check, lint, typecheck, web build and 49 tests passed (47 API, 2 shared, no web tests). Migration rerun applied nothing. Default timer gaps measured 2.86 and 2.90 seconds locally. Accelerated live HTTP smoke at 25 ms reached cycle 2, returned seq 1–265 in order and started at 101 for since=100.

- 2.7 — Simulator routes and lifecycle passed API typecheck and 401, 403, 200, validation, step, start, stop, reset and history checks.
- 2.6 — Match routes passed typecheck and injection tests including 1,002 ordered balls, exclusive since, optional continuation, 400 and 404.
- 2.5 — Runner and bus tests passed for commit visibility, restart, timer control and loop continuity. Live seq 1–3 showed 2.86 s and 2.90 s gaps.
- 2.4 — Seeded engine tests passed across 30 T20 cycles, including rotation, over limits, free hits and innings transitions. API typecheck passed.
- 2.3 — Ball repository concurrency, rollback, ordered replay, limit and API typecheck passed.
- 2.2 — 002_matches.sql and 003_balls.sql applied. Seed lives in the versioned migration. psql and matchSchema test verified demo, squads, rerun and duplicate rejection.
- 2.1 — Shared types, scoreboard and exports added. Shared Vitest and typecheck passed.

2026-12-22, end of Phase 1 (all exit 0): `npm run format:check`, `lint`, `typecheck`, `test` (api: 40 tests in 7 files; shared/web: none yet), `build` (web). `db:migrate` applied `001_users.sql` and was a no-op on rerun. Live server: health, admin seed, login, `/api/me` (200 and 401), signup 201. Test accounts removed afterwards.

## Important Decisions
User-confirmed: Node+TypeScript (Fastify + ws), Postgres, Groq, Vercel + Render backend, scope M1–M7 + G1 + G2 + PWA bonus, adjacent-bucket scoring, seeded admin with simulate actions, T20 looping demo. Also confirmed 2026-12-21: 1-based overs with separate legal/total delivery counters; shared `/ws` with typed events (only `ball` has seq/replay); 409 for duplicate/locked predictions; ask requires auth + rate limit; mandatory (M1–M7) before G1/G2/bonus; AI never blocks ingestion; atomic prediction lock. See [decisions.md](decisions.md) ADR-001..025.

## Phase Status
| Phase | Name | Tasks | Completed | Status |
|---|---|---|---|---|
| P0 | Project Skeleton and Environment Setup | 5 | 5 | Completed |
| P1 | Authentication and Roles (M1) | 4 | 4 | Completed |
| P2 | Match Domain, Ball Model, Scoreboard and Simulator (M2) | 7 | 7 | Completed |
| P3 | Realtime WebSocket Hub (M3) | 4 | 4 | Completed |
| P4 | Predictions and Leaderboard (M4) | 4 | 4 | Completed |
| P5 | Fan Chat, Rate Limiting and AI Moderation (M5) | 5 | 5 | Completed |
| P6 | AI Commentary and Ask the Match (M6) | 4 | 4 | Completed |
| P7 | Web Client Core (M7) | 4 | 4 | Completed |
| P8 | Web Engagement Features and Accessibility (M7) | 5 | 5 | Completed |
| P9 | Horizontal Scale with Redis (G1) | 4 | 4 | Completed |
| P10 | AI Innings Summary (G2) | 1 | 1 | Completed |
| P11 | PWA with Offline Scorecard (Bonus) | 2 | 2 | Completed |
| P12 | Testing, Optimisation and Security Review | 3 | 3 | Completed |
| P13 | Deployment and Final Documentation | 5 | 1 | In progress |

## Task Status (Completed = verified only)

| Phase | Task | Name | Depends on | Status |
|---|---|---|---|---|
| P0 | 0.1 | Initialise monorepo and tooling | None | Completed |
| P0 | 0.2 | API skeleton with health endpoint | 0.1 | Completed |
| P0 | 0.3 | Web skeleton | 0.1 | Completed |
| P0 | 0.4 | Local infrastructure and configuration | 0.2 | Completed |
| P0 | 0.5 | Database client and migration runner | 0.4 | Completed |
| P1 | 1.1 | Users migration and repository | 0.5 | Completed |
| P1 | 1.2 | Signup and login endpoints | 1.1 | Completed |
| P1 | 1.3 | Auth guard, role guard, /api/me and admin seeding | 1.2 | Completed |
| P1 | 1.4 | Auth hardening and error format | 1.3 | Completed |
| P2 | 2.1 | Shared domain types and scoreboard calculator | 0.1 | Completed |
| P2 | 2.2 | Match, team, player and ball migrations with demo seed | 0.5 | Completed |
| P2 | 2.3 | Ball repository with atomic sequencing | 2.2 | Completed |
| P2 | 2.4 | Ball generation engine | 2.1 | Completed |
| P2 | 2.5 | Simulator runner | 2.3, 2.4 | Completed |
| P2 | 2.6 | Matches and balls REST endpoints | 2.3 | Completed |
| P2 | 2.7 | Admin simulate endpoint | 1.3, 2.5 | Completed |
| P3 | 3.1 | WebSocket server and subscription registry | 2.5 | Completed |
| P3 | 3.2 | Replay-then-live protocol | 3.1 | Completed |
| P3 | 3.3 | Fan-out, heartbeat and backpressure | 3.2 | Completed |
| P3 | 3.4 | Realtime latency and reconnect verification | 3.3 | Completed |
| P4 | 4.1 | Predictions schema and pure scoring rules | 2.3 | Completed |
| P4 | 4.2 | Create prediction endpoint with window and lock | 4.1, 1.3 | Completed |
| P4 | 4.3 | Over-completion scorer | 4.2, 2.5 | Completed |
| P4 | 4.4 | Leaderboard endpoint and live updates | 4.3 | Completed |
| P5 | 5.1 | Chat persistence, endpoints and broadcast | 3.3, 1.3 | Completed |
| P5 | 5.2 | Rate limiter (5 per 10 s per fan) | 5.1 | Completed |
| P5 | 5.3 | LLM gateway (Groq) with test double | 0.4 | Completed |
| P5 | 5.4 | Moderation service and 422 integration | 5.2, 5.3 | Completed |
| P5 | 5.5 | Chat integration tests | 5.4 | Completed |
| P6 | 6.1 | Commentary pipeline | 5.3, 3.3 | Completed |
| P6 | 6.2 | Match statistics query catalog | 2.6 | Completed |
| P6 | 6.3 | Intent routing and grounded answer composition | 6.2, 5.3 | Completed |
| P6 | 6.4 | Ask endpoint | 6.3, 1.3 | Completed |
| P7 | 7.1 | API client, auth state and live-socket hook | 6.4 | Completed |
| P7 | 7.2 | App shell and auth screens | 7.1 | Completed |
| P7 | 7.3 | Live scoreboard and ball-by-ball feed | 7.2 | Completed |
| P7 | 7.4 | Commentary in feed | 7.3 | Completed |
| P8 | 8.1 | Predictions UI | 7.3 | Completed |
| P8 | 8.2 | Leaderboard UI | 8.1 | Completed |
| P8 | 8.3 | Chat UI | 7.3 | Completed |
| P8 | 8.4 | Ask the match UI | 7.3 | Completed |
| P8 | 8.5 | Accessibility and responsive pass | 8.1, 8.2, 8.3, 8.4 | Completed |
| P9 | 9.1 | Redis pub/sub event bus | 3.3 | Completed |
| P9 | 9.2 | Leader election for background jobs | 9.1 | Completed |
| P9 | 9.3 | Redis-backed rate limiter | 9.1, 5.2 | Completed |
| P9 | 9.4 | Two-instance verification | 9.2, 9.3 | Completed |
| P10 | 10.1 | Innings summary generation, API and UI | 6.2, 8.5 | Completed |
| P11 | 11.1 | Manifest, service worker and installability | 8.5 | Completed |
| P11 | 11.2 | Offline scorecard cache | 11.1 | Completed |
| P12 | 12.1 | Contract test suite | 8.5 | Completed |
| P12 | 12.2 | Performance and load verification | 12.1 | Completed |
| P12 | 12.3 | Security review | 12.1 | Completed |
| P13 | 13.1 | API Dockerfile and production configuration | 12.3 | Completed |
| P13 | 13.2 | Provision backend host, Postgres and Redis | 13.1 | Blocked |
| P13 | 13.3 | Deploy web to Vercel | 13.2 | Pending |
| P13 | 13.4 | Live smoke and acceptance tests | 13.3 | Pending |
| P13 | 13.5 | Final documentation review | 13.4 | Pending |

## Completed Tasks
0.1-0.5 (Phase 0), 1.1-1.4 (Phase 1), 2.1-2.7 (Phase 2), 3.1-3.4 (Phase 3), 4.1-4.4 (Phase 4), 5.1-5.5 (Phase 5), 6.1-6.4 (Phase 6), 7.1-7.4 (Phase 7), 8.1-8.5 (Phase 8), 9.1–9.4 (Phase 9), 10.1 (Phase 10) and 11.1–11.2 (Phase 11). See Completion Notes in implementation_plan.md.

## Pending Tasks
Phases P12–P13 (8 tasks), starting with 12.1.
