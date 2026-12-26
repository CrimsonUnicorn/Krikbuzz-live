# Testing and Verification Strategy

Commands for lint/typecheck/test/build/format:check, `db:migrate`, `dev:api`, `dev:web` exist and were run at the end of Phase 0. `loadtest:ws` was verified locally in Phase 3. `test:contract` was verified locally in task 12.1.

## Tooling
Vitest for unit/integration; `fastify.inject` for HTTP; `ws` clients for WebSocket tests; `scripts/loadtest-ws.mjs` for the 50-client test; `tests/contract` black-box suite driven by `BASE_URL`.

## Mandatory Comprehensive Test Matrix (user-required)
Each area below must have explicit tests before its phase can complete.
| Area | Required cases | Task |
|---|---|---|
| Cricket scoring | Runs, wickets, overs `x.y`, run rate on fixtures; prefix recompute equals fold; maiden/over-end; wicket kinds incl. run-out on extras | 2.1 |
| Illegal deliveries | Wide (+runs), no-ball (+bat runs, +byes/leg-byes), wide on 1st and last ball of an over, several extras in one over, over still ends after exactly 6 legal balls, `legalBallsInOver` vs `deliveryInOver` | 2.1, 2.4 |
| WebSocket reconnection | since=0/mid/latest/> latest, reconnect during replay, repeated reconnects, long gap, no duplicates | 3.2, 3.4 |
| Event ordering | Strict increasing `seq`; non-ball frames (chat/commentary/leaderboard) interleaved never reorder or break balls; ball arriving mid-replay | 3.2, 3.3, 5.5 |
| Prediction locking | Predict before/at/after first delivery of the over (wide counts); parallel duplicate submissions; race between prediction and the locking ball; 409 codes | 4.2 |
| Chat rate limiting | 5 pass, 6th = 429 in 10 s; window slide; per-user isolation; blocked messages count; Redis store across instances (G1) | 5.2, 5.5, 9.3 |
| AI failure scenarios | LLM timeout/error/garbage JSON/hang: commentary falls back and ingestion latency unchanged; moderation falls back to rules; ask returns template or refusal, never invented numbers; ask rate limit | 5.4, 6.1, 6.3, 6.4, 10.1 |
| Innings summary | Three grounded highlights, final-ball delivery while the model is pending, all-out and chase recovery, ignored reset innings, persistence, reload and template fallback | 10.1 |
| PWA | Chromium install prompt and install, offline navigation with a stopped web origin, exact totals after trimming, read-only scorecard and ordered replay | 11.1, 11.2 |

## Unit Testing
- Scoreboard: wides, no-balls, byes, leg-byes, wickets, overs on legal balls, run rate, prefix recompute equivalence.
- Bucket mapping (5/6, 10/11 boundaries) and scoring (10/3/0, adjacency).
- Ball engine invariants; seeded determinism.
- Rate limiter with fake time; moderation rules; Ask answer number verification.

## Integration Testing
Real Postgres test schema. Repos, seq allocation under concurrency, auth/role routes, predictions lock race, scorer idempotence, chat limit + moderation, WS replay/fan-out with fake LLM.

Set `TEST_REDIS_URL` to include `redisBus.test.ts`, `leader.test.ts` and `ratelimit.redis.test.ts` against a dedicated Redis test service. The tests cover two API instances, Redis resubscription and ordered WebSocket replay, PostgreSQL advisory-lock takeover, and shared chat and Ask quotas. The rest of the API suite can run with PostgreSQL alone.

## End-to-End Testing
Full flow against a running stack: signup → open WS → receive balls → predict → over completes → leaderboard → chat → ask.

## API Testing (Contract)
Covers every line of problem.md "Required contract": health; signup/login shapes; matches; balls since; WS ball `type` and increasing `seq`; predictions; leaderboard; chat; ask; simulate 401/403/2xx. Run against a migrated local API with the demo simulator running. Export
`CONTRACT_ADMIN_EMAIL` and `CONTRACT_ADMIN_PASSWORD` for the seeded admin and run
`BASE_URL=http://localhost:4000 npm run test:contract`. The suite creates a fan,
posts a prediction and chat message, and advances the demo by one delivery.
Hosted verification is tracked in task 13.4.

## Manual Testing
Mobile viewport (360 px) and desktop; offline mode (P11); keyboard-only walk-through; screen reader spot check (VoiceOver/NVDA); slow network throttle.

## Edge Cases
- `since` = 0, = latest, > latest, negative or non-integer.
- Reconnect mid-over, during replay, after long gap.
- Wide/no-ball on the first delivery of an over (locks predictions) and on the last ball (over not yet complete); over finishing with extras.
- Innings ends early (all out/target) → predictions voided.
- Cycle rollover; restart of the API mid-over.
- Duplicate signup email; case differences in email.
- Chat exactly 5 then 6th in 10 s; window slide.

## Error Scenarios
LLM timeout/error (commentary fallback, moderation fallback, ask template/refusal); Postgres down (health/ready behaviour, 5xx without leaks); Redis down; malformed JSON; oversize payload; expired token.

## Security Testing
Role escalation via signup body; fan hitting simulate; JWT tampering/expiry; SQL injection strings; XSS strings in chat; prompt-injection in chat/ask; CORS origin checks; WS invalid origin/params; `npm audit`; no secrets in repo.

### Phase 12 review (2026-12-26)

| Area | Review and verification |
|---|---|
| Authorization and sessions | Checked route registration and guards against the API contract. Public routes expose match data. Prediction submission requires a fan, chat and Ask require a bearer token, and simulate requires an admin. The server loads the current role from the database. Auth and role tests cover these boundaries and the black-box suite checks anonymous, fan and admin simulate requests. |
| Input, SQL and display | Reviewed route schemas, bounded request fields and parameterized statements. The web renders chat and AI output as React text. Existing validation, match, prediction and chat tests cover those paths. |
| CORS, quotas and WebSocket transport | Verified HTTP origin and security headers, login quotas, independent chat and Ask quotas, shared Redis limits, WebSocket origin and query handling, and rejection of a message above the 1 KiB limit. Production proxy IP handling remains a deployment check (TS-P10). |
| Secrets and dependency audit | Production startup now rejects the documented JWT placeholder. The config regression tests cover production and local startup. `npm audit` reported zero advisories for both the tracked lockfile and the local lockfile. |
| AI prompts | Reviewed chat's untrusted JSON input and local rules fallback, Ask's closed stat intents and server-generated answers, and the summary's exact-line allow-list and template fallback. The regression suite covers model output validation and fallback. Live provider checks remain pending. |

## Regression Testing
Full `npm test` and `npm run test:contract` at each phase end. Golden sets: moderation (abusive/benign), Ask (answerable/unanswerable/injection).

## Build Verification, Linting, Type Checking
`npm run lint`, `npm run typecheck`, `npm run build` (web and api) must pass with no new errors before a task is complete.

## Performance Verification
`npm run loadtest:ws -- --url <ws-base> --clients 50`: every ball to every client within 1000 ms (max, not average); report p50/p99; reconnect assertions: no gaps/dupes. The script reads demo history once for its initial cursor. It checks sequence continuity from the start, excludes setup and intentional replay delays from latency, and measures five live balls before the drop and two after catch-up. Connected peers remain timed while others are offline. Inter-client spread uses only the load generator clock.

Use `docker-compose.scale.yml` for the two-replica run. Its HAProxy response header identifies the selected replica. Pass `--expected-backends 2` to assert distribution as well as latency and continuity.

## Requirement-to-Test Mapping
| Req | Tests |
|---|---|
| C1 | `health.test.ts`, contract |
| C2, M1 | `auth.test.ts`, `roles.test.ts`, `auth.security.test.ts` |
| C3, M2 | `scoreboard.test.ts`, `balls.repo.test.ts`, `matches.test.ts` |
| SIM | `engine.test.ts`, `runner.test.ts` |
| C7 | `simulate.test.ts` |
| C4, M3 | `ws.connect/replay/fanout.test.ts`, load test |
| C5, M4 | `predictions.test.ts`, `scorer.test.ts`, `leaderboard.test.ts` |
| C6 chat, M5 | `chat.test.ts`, `ratelimit.test.ts`, `moderation.test.ts`, `chat.e2e.test.ts` |
| M6a | `commentary.test.ts` |
| M6b | `stats.test.ts`, `ask.test.ts`, `ask.routes.test.ts` |
| M7 | Manual + accessibility audit |
| G1 | `redisBus.test.ts`, `leader.test.ts`, `ratelimit.redis.test.ts`, two-instance load test |
| G2 | `summary.test.ts`, `summaries.test.ts`, mobile live and desktop reload checks |
| B1 | Chromium installability and offline navigation, `offlineStore.test.ts` |

## Results Log
- **2026-12-26, hosted smoke** — At 1280 px and 360 px, fresh Chromium contexts opened the [Vercel demo](https://krikbuzz-live-lake-one.vercel.app) without sign-in, fetched data from the [Render API](https://krikbuzz-api-ywg5.onrender.com/api/health), and updated the scoreboards from ordered WSS deliveries. Login and signup pages loaded. Public health, match list, HTTP replay and leaderboard checks passed. Anonymous prediction, chat, Ask and simulator posts returned 401. The hosted load run recorded 440 live samples, five ordered reconnects and 6 ms maximum inter-client spread. It failed the absolute latency check because measured server-relative times were negative. Hosted admin and full contract verification remain pending.
- **2026-12-26, task 13.1** — The production image applied all seven migrations in a fresh PostgreSQL database. The release command reran cleanly. With Redis and a custom port, the container reported healthy, passed all five black-box tests as UID 1000, and exited with status 0 after SIGTERM. All 92 regression tests (81 API, seven web, four shared), formatting, lint and typecheck passed. The new login test verifies separate quotas for clients behind a configured trusted proxy.
- **2026-12-26, Phase 12** — 90 regression tests (79 API, seven web, four shared) and five black-box contract tests passed. Formatting, lint, typecheck and the production web build passed. Redis tests were enabled. Hosted contract and load verification remain in task 13.4.
- **2026-12-26, task 12.2** — A local API with Redis and the default simulator interval served 50 clients and 440 measured live deliveries. Latency p50/p99/max was 9/35/36 ms with a 10 ms maximum inter-client spread. Five reconnects caught up in order. A separate instrumented run used real PostgreSQL, in-memory fan-out and a 750 ms delivery interval. BEGIN through COMMIT measured 5.99 ms median and 8.21 ms maximum over nine writes. Synchronous hub work, including validation, JSON serialization and queuing sends to 50 sockets, measured 2.94 ms median and 6.57 ms maximum over eight broadcasts. The measurements did not warrant changes to pool settings, indexes or serialization.
- **2026-12-26, task 12.1** — All five black-box tests passed against the running local API with PostgreSQL and Redis. The suite setup also verified signup and login with a new fan account.
- **2026-12-25, Phase 11** — All 88 tests (77 API, seven web, four shared), formatting, lint, typecheck and the web build passed. Chromium showed the native install prompt, reported no installability errors and installed the app. At 360 px, reload with the web origin stopped showed the cached score of 90/0, first innings total of 120/0 and the recent deliveries. The snapshot contained 200 balls and retained seq 210. When connectivity returned, WebSocket replay delivered exactly seq 211–213, and the displayed score matched the API. Hosted installation remains pending.

- **2026-12-25, Phase 10** — 86 tests passed (77 API, five web and four shared), plus formatting, lint, typecheck and web build. Integration verified one summary per completed innings, normal and failing model responses, no ball-feed wait on the model, all-out and chase backfill, and exclusion of an abandoned innings. Chromium at 360 px showed exactly three highlights after a live final ball without horizontal overflow. A 1280 px reload restored the same highlights from the public endpoint. Migration 007 reapplied as a no-op. Live Groq verification remains pending.

- **2026-12-25, Phase 9** — All 82 tests passed (74 API, four web and four shared). Formatting, lint, typecheck, web build and the Compose API image build passed. HAProxy distributed 50 WebSockets evenly across two APIs. At a 2.8 s simulator interval, 440 live samples had p50/p99/max of 21/61/61 ms and maximum inter-client spread of 24 ms. Five clients reconnected with no sequence gaps or duplicates. In a separate check, SIGKILL stopped `api-b`, `api-a` took over, and the disconnected client rejoined from seq 31 and received seq 32–34 in order. The same sequence was verified in PostgreSQL-backed history.

- **2026-12-25, task 9.1** — 71 API, four web and four shared tests passed. Two listeners exchanged balls, chat, commentary and leaderboard updates using Redis 7. One listener’s subscriber disconnected and recovered. Its client replayed the missed ball from PostgreSQL, then received the next live ball in order. Lint, typecheck and web build passed.

- **2026-12-21, Phase 0:** lint, typecheck, build, format:check pass. `npm test`: apps/api 13 tests pass (health 2, config 7, migration runner/test-schema helper 4). DB tests require `docker compose up -d`. Manual: health endpoint, web placeholder page, `db:migrate` idempotency verified.

- **2026-12-22, Phase 1:** lint, typecheck, format:check, build pass. `npm test`: apps/api 40 tests in 7 files (users repo, auth, roles, auth security added). Live smoke of signup, login, `/api/me`, admin seed. `tests/contract` does not exist yet (12.1).

- **2026-12-23, Phase 2** — Format check, lint, typecheck, web build and 49 tests passed (47 API, 2 shared, no web tests). Migration rerun applied nothing. Default timer gaps measured 2.86 and 2.90 seconds locally. Accelerated live HTTP smoke at 25 ms reached cycle 2, returned seq 1–265 in order and started at 101 for since=100.

- 2026-12-24, Phase 8 — 70 API, four web and four shared tests passed. Formatting, lint, typecheck and web build passed. Isolated Chromium sessions verified predictions, scoring, rankings, chat, moderation, rate limits, Ask and refusals. Keyboard-only engagement flow and reduced-motion layout tested. Production axe WCAG A and AA rules found zero violations in 17 match view checks at 360, 768 and 1280 px. Guidepup virtual screen reader covered rendered engagement panels. Native VoiceOver and NVDA checks remain pending. Browser and audit tooling ran outside the workspace.
- 2026-12-24, Phase 7 — 70 API, three web and four shared tests passed. Formatting, lint, typecheck and web build passed. Local Chromium checks at 360 px and desktop covered account creation, session restoration, logout, login, match list, score agreement on consecutive deliveries, commentary delay and backfill, retry and offline reconnect using the latest sequence. Playwright and Chromium were temporary tools outside the workspace.
- 2026-12-24, Phase 6 — All 74 tests passed, plus formatting, lint, typecheck and web build. Local 250 ms simulator with a hanging fake model, 50 clients, 440 live samples and five reconnects had p50/p99/max of 8/26/26 ms and 7 ms maximum spread. No gaps or duplicates. All ten deliveries had persisted commentary after shutdown. No live Groq calls.
- 2026-12-24, Phase 5 — 63 API and four shared tests passed. Two clients received accepted chat with ordered deliveries. Blocked messages, 429, Retry-After and moderation failures verified. Groq used test doubles only. Formatting, lint, typecheck and web build passed.
- 2026-12-24, Phase 4 — 54 API and four shared tests passed, including lock contention, recovery and leaderboard delivery. Formatting, lint, typecheck and web build passed.
- 2026-12-23, Phase 3 — Formatting, lint, typecheck, web build and 53 tests passed (51 API, 2 shared, no web tests). Local 50-client run with 440 live samples and five reconnects had p50/p99/max of 5/23/23 ms and 6 ms maximum spread. At a 250 ms simulator interval the same check passed at 5/9/10 ms and 4 ms maximum spread. No sequence gaps or duplicates. Hosted verification remains pending.

## Definition of Done
- [ ] Task requirements satisfied.
- [ ] Acceptance criteria verified.
- [ ] Relevant tests passed.
- [ ] No new linting or type errors.
- [ ] No unresolved blocking issues.
- [ ] No unnecessary or unrelated changes.
- [ ] Documentation updated.
- [ ] Progress tracker updated.
