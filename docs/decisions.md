# Architecture Decision Records

Status values: Proposed, Accepted, Rejected, Superseded. "Accepted (user)" = confirmed by the user. "Accepted (assumption)" = planner assumption, reversible.

## Confirmed requirements vs assumptions
Confirmed requirements are in `problem.md` and user answers (see plan.md §8). Assumptions A1–A9 are listed in [plan.md](plan.md) and elaborated below.

---

## ADR-001: Monorepo with npm workspaces and TypeScript
- **Status:** Accepted (assumption)
- **Context:** Web, API and shared logic (scoreboard, scoring) need consistent types.
- **Alternatives:** Separate repos; pnpm/turborepo; no shared package.
- **Selected:** npm workspaces: `apps/api`, `apps/web`, `packages/shared`.
- **Reasoning:** One repo, one toolchain, no extra tooling.
- **Trade-offs:** Next.js must transpile the shared package; hoisting quirks.
- **Consequences:** Shared pure functions are the single source of truth for scoreboard and bucket logic.
- **Reconsider if:** workspace resolution causes recurring build issues (duplicate the small shared code instead).

## ADR-002: Groq as the LLM provider behind a gateway interface
- **Status:** Accepted (user)
- **Context:** Commentary, Q&A and moderation need low-latency LLM calls.
- **Alternatives:** Gemini, OpenRouter, Bedrock.
- **Selected:** Groq via an `LlmClient` interface with a fake for tests.
- **Reasoning:** Latency and free tier. The interface allows switching providers.
- **Trade-offs:** Free-tier rate limits; model deprecations.
- **Consequences:** Config via `GROQ_API_KEY`, `GROQ_MODEL`. Tests never hit the network.
- **Reconsider if:** rate limits block the demo.

## ADR-003: PostgreSQL with `pg` and plain SQL migrations
- **Status:** Accepted (user for Postgres; assumption for tooling)
- **Context:** Needs transactions, uniqueness, aggregates.
- **Alternatives:** MongoDB, SQLite; ORMs (Prisma, Drizzle).
- **Selected:** Postgres, `pg`, forward-only SQL migrations with a small runner.
- **Reasoning:** Few dependencies, full control over seq allocation and constraints.
- **Trade-offs:** Hand-written SQL, no generated types.
- **Consequences:** Repositories hold all SQL.
- **Reconsider if:** schema grows enough to justify an ORM.

## ADR-004: Auth with bcryptjs and JWT bearer tokens
- **Status:** Accepted (assumption)
- **Context:** Contract requires `{token,user}` and Bearer auth.
- **Alternatives:** Argon2 (native build), opaque session tokens in DB, httpOnly cookies.
- **Selected:** `bcryptjs`, signed JWT (sub, role, expiry); token kept client-side in localStorage.
- **Reasoning:** Pure JS avoids native build problems on hosts; stateless.
- **Trade-offs:** No revocation; localStorage exposed to XSS (mitigated by text-only rendering and CSP).
- **Consequences:** Roles re-checked server side (see 1.3).
- **Reconsider if:** revocation needed or security review objects.

## ADR-005: Looping demo via `cycle`; seq never resets
- **Status:** Accepted (assumption)
- **Context:** Demo loops forever but `seq` must be increasing and replay must work.
- **Alternatives:** Reset seq per loop (breaks replay); create a new match id per loop (breaks `demo`).
- **Selected:** Balls carry `cycle`, `innings`, `over`. `seq` is monotonic per match for all time.
- **Reasoning:** Keeps contract guarantees. Scoreboard and predictions scope to the current cycle; leaderboard is cumulative per match.
- **Trade-offs:** Balls table grows unbounded (about 28,800 balls per day at 3 s).
- **Consequences:** Prediction uniqueness includes cycle.
- **Reconsider if:** table growth or ambiguity with hidden tests appears.

## ADR-006: Scoreboard derived by a pure function from balls
- **Status:** Accepted (assumption)
- **Selected:** `computeScoreboard(balls)` in `packages/shared`, reused by API and client. Overs from legal balls only; run rate = runs ÷ (legalBalls/6) rounded to 2 dp.
- **Reasoning:** Provably correct to the ball; testable by prefix recompute.
- **Trade-offs:** Recompute cost; mitigate with incremental fold and caching per cycle.
- **Reconsider if:** performance issues.

## ADR-007: Seeded admin and simulate actions
- **Status:** Accepted (user)
- **Selected:** Admin created at startup from `ADMIN_EMAIL`/`ADMIN_PASSWORD`; signup always creates `fan`. `POST /simulate` body `{action?: step|start|stop|reset}`, default `step`.
- **Trade-offs:** Hidden tests may expect different semantics (RK-06).
- **Reconsider if:** user supplies the test contract.

## ADR-008: Prediction window and scoring semantics
- **Status:** Accepted (user for adjacency; assumption for window)
- **Selected (updated 2026-12-21, see ADR-017/ADR-018):** Buckets `0-5`, `6-10`, `11+`. Exact = 10, adjacent bucket either side = 3, else 0 (`0-5` and `11+` not adjacent). Window for over N+1 (N≥1) opens at the first ball of over N and locks when the first delivery (including a wide/no-ball) of over N+1 is committed. Over 1 of an innings has no prediction. One prediction per user per (match, cycle, innings, over). Voided if over never occurs.
- **Trade-offs:** Over-1 exclusion reduces coverage but stays honest to the ≤3 s cadence.
- **Reconsider if:** user wants an inter-innings break or over-1 predictions.

## ADR-009: Chat limit before moderation; moderation failure policy
- **Status:** Accepted (assumption)
- **Selected:** Order: auth → rate limit (5 per 10 s, sliding, per user per match, blocked messages count) → local rules → LLM classifier → store/broadcast. LLM failure falls back to local rules only. Store interface allows Redis (P9).
- **Trade-offs:** Fail-open on LLM outage could let subtle abuse through.
- **Reconsider if:** abuse observed or tests expect fail-closed.

## ADR-010: Fastify + ws + Next.js + Vitest
- **Status:** Accepted (user for Node/TS; assumption for libraries)
- **Alternatives:** Express, NestJS, Socket.IO.
- **Reasoning:** Contract requires a plain `/ws` endpoint, which native `ws` provides. Socket.IO needs its own protocol.
- **Reconsider if:** needing rooms/fallbacks.

## ADR-011: Commentary is asynchronous with template fallback
- **Status:** Accepted (assumption)
- **Selected:** Ball is committed and broadcast first; a bounded-queue worker generates commentary from ball data only, then broadcasts `commentary` by seq. Template line if LLM fails or times out. Enqueue is non-blocking fire-and-forget after commit; the worker has its own timeout and error boundary, so a hung or failing LLM cannot delay ball ingestion, scoreboard updates or broadcast (user requirement, 2026-12-21). Tested with a hanging fake LLM.
- **Consequences:** Every ball eventually has a line; clients merge by seq.

## ADR-012: Grounded Ask via closed intent catalog and number verification
- **Status:** Accepted (assumption)
- **Alternatives:** Free-form text-to-SQL; RAG over ball rows.
- **Selected:** LLM maps question to `{intent, params}` from a closed enum or `unsupported`. Server runs deterministic queries. Answer phrased from the returned data; every number must appear in the data else a template answer is used. Reuse for G2 summaries.
- **G2 implementation:** Reuse the batting and bowling rankings and number verification. The model picks one preverified sentence for each highlight. Tied players share the lead. The key over is the earliest highest-scoring over, counting extras. Historical recovery uses deterministic templates.
- **Trade-offs:** Smaller question coverage; safer against invented numbers and SQL injection.
- **Reconsider if:** evaluators ask unsupported but legitimate questions often.

## ADR-013: Redis pub/sub and Postgres advisory-lock leader
- **Status:** Accepted (assumption)
- **Selected:** Persist to Postgres, then publish to Redis; each instance fans out locally. Replay always reads Postgres. Background jobs (simulator, scorer, commentary, summary) run on the advisory-lock leader and are idempotent.
- **Implementation:** When Redis is configured, a checked-out PostgreSQL session holds the advisory lock for the database schema. Simulator writes use that same session. A follower returns 503 with `Retry-After` for authenticated simulator controls. The local scale proxy uses `/api/health/leader` to direct those controls to the current leader. Summary recovery runs on leader acquisition.
- **Reconsider if:** Redis Streams needed for guaranteed delivery.

## ADR-014: Deployment topology
- **Status:** Accepted (user, 2026-12-21)
- **Selected:** Web on Vercel; API container, Postgres and Redis on Render (see ADR-020).

## ADR-015: Additional WebSocket message types on `/ws`
- **Status:** Accepted (user, 2026-12-21) with risk RK-04
- **Selected:** One shared `/ws` carries `ball`, `commentary`, `chat`, `leaderboard`, `summary` (and other match events) with distinct `type`s and defined payload schemas (architecture.md). Only `ball` events have the ball payload, carry `seq` and take part in strict ordering/replay. Reconnecting clients receive missed balls in order before any live ball. Chat, leaderboard, commentary and summary history use their REST endpoints.
- **Reconsider if:** contract tests fail on non-ball messages. Ask the user before adding an `events=` filter.

---

## ADR-016: Over numbering and legal vs total deliveries (resolves Q-01)
- **Status:** Accepted (user, 2026-12-21)
- **Context:** problem.md says "overs (legal balls only)" and uses `over` in predictions without a base.
- **Alternatives:** 0-based over; single ball counter.
- **Selected:** `over` is 1-based in API, predictions and storage. Each delivery stores `deliveryInOver` (all deliveries in the over, including extras) and `legalBallsInOver` (legal balls completed after this delivery, 0–6) plus `isLegal`. Wides and no-balls never increment the legal count; an over ends at 6 legal balls. Display uses standard cricket notation: scoreboard overs `<completedOvers>.<legalBalls>` (e.g. `12.3`); run rate = runs ÷ (legalBalls ÷ 6). Feed label per assumption A10.
- **Trade-offs:** Two counters per row; hidden tests might use another base (RK-06).
- **Consequences:** Scoreboard and scorer rely on `isLegal`, never on delivery counts.
- **Reconsider if:** problem.md or evaluators specify a different convention (ask user).

## ADR-017: Prediction status codes (resolves Q-03)
- **Status:** Accepted (user for 409; assumption for the rest)
- **Selected:** 409 Conflict for a duplicate prediction and for a prediction after the over has started (locked). 401 no/invalid token. 403 wrong role. 400/422 invalid body (bad bucket, missing fields). 422 for a target over that is not eligible (over 1, non-existent, not the next over). 404 unknown match.
- **Reconsider if:** problem.md/tests specify otherwise.

## ADR-018: Atomic prediction locking and uniqueness
- **Status:** Accepted (user requirement, 2026-12-21)
- **Context:** Frontend checks are advisory only; a race between a prediction and the first ball of an over must not allow a late prediction.
- **Selected:** In one DB transaction: take a shared row lock on the match's `match_state` row (`FOR SHARE`), read the latest ball, verify the target over has not started and is the next over, then insert. Ball append takes `FOR UPDATE` on the same row, so prediction and ball commits are serialised: a prediction either commits before the first ball of the over, or sees it and gets 409. Uniqueness is enforced by `UNIQUE(user_id, match_id, cycle, innings, over)`; a violation maps to 409. Parallel duplicate submissions are tested.
- **Trade-offs:** Short lock contention on one row per match (negligible).
- **Reconsider if:** multiple writers per match are introduced (re-evaluate with ADR-013).

## ADR-019: Ask endpoint requires auth plus its own rate limit (resolves Q-04)
- **Status:** Accepted (user, 2026-12-21)
- **Selected:** `POST /api/matches/:id/ask` requires a Bearer token (problem.md does not say otherwise). Per-user limit (default 10/min, `ASK_RATE_LIMIT_MAX`, `ASK_RATE_LIMIT_WINDOW_MS`), plus a global concurrency cap on LLM calls, returns 429 with `Retry-After`. Question length capped. Limiter uses the same store interface as chat (Redis in G1).
- **Reconsider if:** evidence that tests call `ask` anonymously (ask the user first, Q-07).
- **Shared rate limits:** Chat and Ask each use an independent Redis sliding window when Redis is configured. If Redis cannot confirm a slot, those endpoints return 503 with `Retry-After`. Single-process mode uses in-memory windows.

## ADR-020: Render hosting with portability (resolves Q-05)
- **Status:** Accepted (user, 2026-12-21)
- **Selected:** Render for the API container, Postgres and Redis, with an always-on instance and persistent WebSocket connections. Portability rules: Dockerfile-based deploy, all configuration via environment variables, no Render-specific code or SDKs, standard `DATABASE_URL`/`REDIS_URL`, health check at `/api/health`, any Render blueprint file is optional and isolated.
- **Trade-offs:** Always-on instances may cost money (RK-11, Q-06).
- **Reconsider if:** cost, WebSocket idle limits or cold starts hurt the demo; switch host using the same container.

## ADR-021: Delivery priority and AI isolation
- **Status:** Accepted (user, 2026-12-21)
- **Selected:** Mandatory requirements (C1–C7, SIM, M1–M7) are completed and verified before G1, G2 or bonus work. AI features (commentary, summaries) are strictly off the ingestion/broadcast path (see ADR-011), and AI answers use only verified stored data (ADR-012).
- **Consequences:** P9–P11 depend on P0–P8 being complete. If conflict arises between a user answer and `problem.md`, stop and ask the user.

## ADR-022: Authentication policy
- **Status:** Accepted (user for password length, login limit, token lifetime and dependencies; assumption for the rest), 2026-12-22
- **Selected:** Passwords 8 characters minimum, 72 bytes maximum (bcrypt limit), cost 10. Names 1-50 characters. Emails trimmed and lower-cased. 10 failed logins per IP+email in 15 minutes gives 429; successful logins do not count. Tokens last 7 days (`JWT_EXPIRES_IN`). Role is re-read from the database on every authenticated request. Packages: `bcryptjs`, `@fastify/jwt`, `@fastify/cors`; security headers set by hand. The admin seed only creates a new account: it never promotes an existing fan (that would give admin to whoever registered the address first; a warning is logged) and never resets an existing admin's password.
- **Trade-offs:** No token revocation short of deleting the user. Limiter state is per instance and lost on restart. Changing `ADMIN_PASSWORD` does not update an existing admin. Signup returns 409 for a registered email, so signup can reveal that an address exists (login does not).
- **Reconsider if:** hidden tests need shorter passwords or other status codes, or abuse requires per-IP or signup limits.

## ADR-023: Demo simulation and replay implementation (2026-12-23)
- Seed the two fixed squads and demo in migration 002. The migration runner applies it once, avoiding a separate startup seed script.
- The Fastify app owns one demo runner for both HTTP controls and server lifecycle. The server closes the app on termination. The timer caps its target period at 2,900 ms to leave room for commit latency within the three-second requirement. Delayed execution or database outages can still exceed the target.
- Store the latest visible cycle separately from the next delivery cursor. This keeps the final score visible until the first delivery of the next cycle. Reset advances the visible cycle immediately.
- Use the home squad first, five rotating bowlers and a seeded outcome distribution. This simplified demo generates caught and bowled dismissals. Scoreboard fixtures also cover run-outs.
- Stream complete replay by default. Pagination is opt-in to preserve the required response for callers that send only since.

## ADR-024: WebSocket cursors and event references
- The public socket defaults to `since=0`, matching the HTTP replay endpoint. A future cursor waits for a larger sequence. Clients should reconnect using their last processed delivery.
- Follow ADR-015 by reserving `seq` for balls. Commentary references its delivery with `ballSeq`. The database key remains `seq`.
- Terminate a stalled connection when its pending replay queue or socket backlog exceeds 1 MiB. PostgreSQL remains the durable replay source. Task 9.1 adds cross-instance fan-out when `REDIS_URL` is configured.

## ADR-025: Prediction settlement and ranking
- Only fans can submit picks and read personal history. Each completed over has six legal deliveries. An unfinished over at innings end is void along with any unplayed over. A separate voided_at timestamp distinguishes those picks from pending and zero-point scores.
- Rank the top 100 by cumulative points, with UUID ascending for stable ties. Count only scored predictions and treat ten points as correct.

## ADR-026: Native service worker and public scorecard snapshots

- **Selected:** Use a native service worker served from `public/sw.js` with the Next.js App Router manifest link. Register it in production builds to keep development assets out of the cache. The worker warms public match documents and their hashed assets without credentials. Other offline navigations use a static fallback.
- **Selected:** Keep a versioned `localStorage` snapshot of public match details, the score for each innings, 200 recent deliveries, and the last contiguous ball sequence. Increment the saved totals from WebSocket replay rather than recomputing from trimmed history.
- **Verification:** Use Chromium’s installability checks and native install prompt, plus a browser offline replay test. The Lighthouse PWA category is deprecated. [Chrome installation checks](https://developer.chrome.com/docs/lighthouse/pwa/installable-manifest)
