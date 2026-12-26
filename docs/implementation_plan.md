# Implementation Plan

Status legend: Pending | In Progress | Blocked | Completed. Phases P0 through P11 are complete, and P12 and P13 are pending.

Rules: work one task at a time, in order, respecting dependencies. See README for verified commands. Wait for user approval between phases. Never commit unless asked. Phase IDs and task IDs are used across all docs.

**Priority rule:** all mandatory work (phases P0–P8, requirements C1–C7, SIM, M1–M7) is completed and verified before the optional phases P9 (G1), P10 (G2) and P11 (bonus). Hard guarantees for every task: AI work never blocks ball ingestion, scoreboard updates or WebSocket broadcast; prediction lock and uniqueness are enforced atomically in the backend; AI answers use only verified stored data. If an answer from the user ever conflicts with `problem.md`, stop and ask.

Available root scripts include `lint`, `typecheck`, `test`, `build`, `dev:api`, `dev:web`, `db:migrate`, `loadtest:ws`. The contract suite is planned for 12.1.

## Phase Overview

| Phase | Name | Requirements | Status |
|---|---|---|---|
| P0 | Project Skeleton and Environment Setup | Foundation, C1 | Completed |
| P1 | Authentication and Roles (M1) | M1, C2, C7(auth) | Completed |
| P2 | Match Domain, Ball Model, Scoreboard and Simulator (M2) | M2, SIM, C3, C7 | Completed |
| P3 | Realtime WebSocket Hub (M3) | M3, C4 | Completed |
| P4 | Predictions and Leaderboard (M4) | M4, C5, C6(leaderboard) | Completed |
| P5 | Fan Chat, Rate Limiting and AI Moderation (M5) | M5, C6(chat) | Completed |
| P6 | AI Commentary and Ask the Match (M6) | M6a, M6b, C6(ask) | Completed |
| P7 | Web Client Core (M7) | M7, M3(client) | Completed |
| P8 | Web Engagement Features and Accessibility (M7) | M7, M4/M5/M6 UI | Completed |
| P9 | Horizontal Scale with Redis (G1) | G1 | Completed |
| P10 | AI Innings Summary (G2) | G2 | Completed |
| P11 | PWA with Offline Scorecard (Bonus) | B1 (PWA) | Completed |
| P12 | Testing, Optimisation and Security Review | Engineering, all | Completed |
| P13 | Deployment and Final Documentation | Deployment, all | In progress |

---

## Phase P0: Project Skeleton and Environment Setup

**Phase ID:** P0
**Status:** Completed
**Dependencies/prerequisites:** None (user approval of the plan)

### Objective
Create the monorepo skeleton, tooling, local infrastructure and a runnable health endpoint, with no business logic.

### Expected Deliverables
- npm workspaces monorepo (apps/api, apps/web, packages/shared)
- Lint, format, typecheck and test tooling
- docker-compose with Postgres and Redis
- Env config module and .env.example
- GET /api/health
- Migration runner

### Relevant Reference Files
- problem.md
- docs/architecture.md
- docs/references.md
- docs/testing.md
- docs/troubleshooting.md

### Phase Verification Commands
- `npm run lint`
- `npm run typecheck`
- `npm test`
- `docker compose up -d && npm run db:migrate`
- `curl -s localhost:4000/api/health`

### Phase Acceptance Criteria
- [x] All root scripts run green on an empty codebase
- [x] Health endpoint returns {"status":"ok"}
- [x] Postgres reachable from API; migrations run

### Potential Blockers
- Docker not available in the dev environment
- Node version mismatch

### Phase Completion Checklist
- [x] All tasks completed and verified
- [x] Regression tests passed
- [x] Build, lint and typecheck pass
- [x] Acceptance criteria reviewed
- [x] docs/progress.md updated
- [x] Phase summary delivered
- [x] User approval received

**Suggested phase commit:** `chore: bootstrap monorepo, tooling and local infrastructure`

### Task 0.1: Initialise monorepo and tooling

Status: Completed
Dependencies: None
Requirement Reference: problem.md — Tech stack (any); Engineering 15 pts

#### Objective
Create the npm-workspaces layout and shared TypeScript, ESLint, Prettier and Vitest configuration.

#### Checklist
- [x] Create root package.json with workspaces and root scripts (lint, typecheck, test, build)
- [x] Add tsconfig.base.json
- [x] Add ESLint + Prettier config
- [x] Add Vitest config
- [x] Add .gitignore and .editorconfig
- [x] Create empty apps/api, apps/web, packages/shared package manifests

#### Files to Create or Modify
- package.json
- tsconfig.base.json
- .eslintrc / eslint.config.js
- .prettierrc
- .gitignore
- apps/*/package.json
- packages/shared/package.json

#### Reference Files
- problem.md — problem.md — Tech stack (any); Engineering 15 pts
- docs/architecture.md — Directory structure
- docs/decisions.md — ADR-001, ADR-010
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Pin dependency versions at install time and record them in docs/references.md. Install only tooling, not application libraries beyond what the task needs.

#### Verification
`npm install; npm run lint; npm run typecheck; npm test`

#### Acceptance Criteria
- [x] Root scripts exist and exit 0
- [x] Workspaces resolve each other
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Node version incompatibility
- ESM/CJS configuration mismatches between Next.js and API

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
chore: initialise npm workspaces monorepo with lint, typecheck and test tooling

#### Completion Notes
- Verified 2026-12-21: `npm install`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` all exit 0; `npm ls @krikbuzz/shared` shows workspace link.
- Deviations: ESLint uses flat config `eslint.config.js` (not `.eslintrc`). Root `package.json` is `"type":"module"`. `.gitignore` already existed (created earlier). Added `vitest.config.base.ts` plus per-workspace `vitest.config.ts` (with `passWithNoTests`), `.prettierignore` (ignores markdown/docs so planning docs are not reformatted). `packages/shared/src/index.ts` is a placeholder `export {};` so `tsc` has an input. `typecheck` script exists only in `packages/shared` until 0.2/0.3 add sources; root scripts use `--workspaces --if-present`.

### Task 0.2: API skeleton with health endpoint

Status: Completed
Dependencies: 0.1
Requirement Reference: problem.md — GET /api/health

#### Objective
Bootstrap a Fastify server in TypeScript exposing GET /api/health.

#### Checklist
- [x] Create buildApp() factory (testable without listening)
- [x] Create server entrypoint reading PORT
- [x] Add GET /api/health returning {status:"ok"}
- [x] Add JSON error handler skeleton
- [x] Add contract test using fastify.inject

#### Files to Create or Modify
- apps/api/src/app.ts
- apps/api/src/server.ts
- apps/api/src/routes/health.ts
- apps/api/test/health.test.ts

#### Reference Files
- problem.md — problem.md — GET /api/health
- docs/architecture.md — Backend architecture
- docs/references.md — Fastify
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Keep buildApp() free of side effects so every later test can use inject(). Prefix all routes with /api.

#### Verification
`npm test -w apps/api; npm run dev:api & curl -s localhost:4000/api/health`

#### Acceptance Criteria
- [x] Response body is exactly {"status":"ok"} with HTTP 200
- [x] Health test passes
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Port conflicts

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add Fastify skeleton and health endpoint

#### Completion Notes
- Verified 2026-12-21: `npm test -w apps/api` 2 tests pass; `npm run dev:api` then `curl localhost:4000/api/health` returned HTTP 200 `{"status":"ok"}`; lint/typecheck/test/build/format:check all exit 0.
- Deviations: error handler lives in `apps/api/src/plugins/errors.ts` (skeleton; task 1.4 extends it) and also installs a JSON 404 handler. Added `tsx` (dev server) and root script `dev:api`. Production run/build strategy (tsx vs bundling, shared package) is deferred to 13.1.

### Task 0.3: Web skeleton

Status: Completed
Dependencies: 0.1
Requirement Reference: problem.md — Web client (mobile-first)

#### Objective
Bootstrap a Next.js (App Router, TypeScript) app with a placeholder page.

#### Checklist
- [x] Create Next.js app in apps/web
- [x] Add viewport meta and a mobile-first global stylesheet
- [x] Add NEXT_PUBLIC_API_URL / NEXT_PUBLIC_WS_URL usage in a config module
- [x] Add placeholder home page

#### Files to Create or Modify
- apps/web/package.json
- apps/web/src/app/layout.tsx
- apps/web/src/app/page.tsx
- apps/web/src/lib/config.ts

#### Reference Files
- problem.md — problem.md — Web client (mobile-first)
- docs/architecture.md — Frontend architecture
- docs/references.md — Next.js
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Keep it minimal: no feature UI yet. Do not hardcode URLs.

#### Verification
`npm run build -w apps/web; npm run dev:web`

#### Acceptance Criteria
- [x] Web build succeeds
- [x] Placeholder page renders
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Next.js and workspace package resolution (transpilePackages)

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(web): add Next.js skeleton

#### Completion Notes
- Verified 2026-12-21: `npm run build -w apps/web` succeeds (Next.js 16.5.3, Turbopack); `npm run dev:web` served `<h1>Krikbuzz Live</h1>` and the viewport meta tag at localhost:3000; lint/typecheck/test/build/format:check exit 0.
- Deviations: App created manually (not create-next-app). `config.ts` falls back to localhost URLs only outside production and throws in production if `NEXT_PUBLIC_*` are unset (evaluated lazily so builds succeed). `apps/web` is `"type":"module"`; `vitest.config.ts` excluded from the web tsconfig. `transpilePackages` for `@krikbuzz/shared` is configured but not yet exercised (nothing imports it). `next-env.d.ts` is gitignored. Added root script `dev:web`.

### Task 0.4: Local infrastructure and configuration

Status: Completed
Dependencies: 0.2
Requirement Reference: problem.md — Persistent storage; Redis (G1)

#### Objective
Provide Postgres and Redis locally and a validated env configuration module.

#### Checklist
- [x] Create docker-compose.yml (postgres, redis)
- [x] Create .env.example documenting every variable
- [x] Create zod-validated config module in the API (incl. chat and ask rate-limit settings)
- [x] Document variables in architecture.md if changed

#### Files to Create or Modify
- docker-compose.yml
- .env.example
- apps/api/src/config.ts
- apps/api/test/config.test.ts

#### Reference Files
- problem.md — problem.md — Persistent storage; Redis (G1)
- docs/architecture.md — Environment configuration
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Fail fast on missing or invalid required variables. Never commit real secrets. Redis is optional at runtime (G1).

#### Verification
`docker compose up -d; npm test -w apps/api`

#### Acceptance Criteria
- [x] Config rejects missing DATABASE_URL / JWT_SECRET
- [x] Containers healthy
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Local port conflicts for 5432/6379

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
chore: add docker-compose, env example and config validation

#### Completion Notes
- Verified 2026-12-21: `docker compose up -d` → postgres and redis both `healthy`; `npm test -w apps/api` 9 tests pass (config rejects missing DATABASE_URL and short/missing JWT_SECRET, SIM interval > 3000, partial admin/Groq settings); API started with `.env` copied from `.env.example` and `/api/health` returned `{"status":"ok"}`; without `.env` the server exits immediately listing the invalid variables; `.env` is gitignored.
- Deviations: Config also validates chat/ask rate-limit vars (per ADR-019) and requires `GROQ_MODEL` only when `GROQ_API_KEY` is set (no model name was assumed). `server.ts` now loads the repo-root `.env` via `process.loadEnvFile` and requires DATABASE_URL/JWT_SECRET to start. Compose uses `postgres:16-alpine` and `redis:7-alpine` with local-only credentials (krikbuzz/krikbuzz). Containers were left running for task 0.5.

### Task 0.5: Database client and migration runner

Status: Completed
Dependencies: 0.4
Requirement Reference: problem.md — Persistent storage

#### Objective
Add a pg connection pool and a plain-SQL migration runner.

#### Checklist
- [x] Add pg pool module
- [x] Add migrations directory and runner script (db:migrate)
- [x] Add schema_migrations tracking
- [x] Add a test helper that provisions an isolated test database

#### Files to Create or Modify
- apps/api/src/db/pool.ts
- apps/api/src/db/migrate.ts
- apps/api/migrations/
- apps/api/test/helpers/db.ts

#### Reference Files
- problem.md — problem.md — Persistent storage
- docs/architecture.md — Database schema
- docs/decisions.md — ADR-003
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Migrations are forward-only, idempotent and ordered by filename. Tests must not touch the dev database.

#### Verification
`npm run db:migrate; npm test -w apps/api`

#### Acceptance Criteria
- [x] db:migrate is repeatable without errors
- [x] Test helper creates and drops a schema
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Docker Postgres not running in CI

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add Postgres pool and migration runner

#### Completion Notes
- Verified 2026-12-21: `npm run db:migrate` run twice against the Docker Postgres → "Database is up to date" both times (`schema_migrations` table created in `public`; no migrations exist yet); `npm test -w apps/api` 13 tests pass incl. 4 DB tests (ordered apply + tracking, repeatable, rollback on failing migration, per-test schema isolation and cleanup). No leftover `test_*` schemas afterwards.
- Deviations: Test isolation uses a uniquely named schema with `search_path` limited to it (same database, never `public`) rather than a separate database; `TEST_DATABASE_URL` overrides `DATABASE_URL`. DB tests need `docker compose up -d` (they fail with a clear message otherwise). API vitest runs files serially (`fileParallelism: false`) and loads repo-root `.env` via `test/setup.ts`. `migrations/` currently holds only `.gitkeep`; fixtures live in `apps/api/test/fixtures/migrations`. Migration runner takes a Postgres advisory lock so concurrent starters serialise. `db:migrate` reads only `DATABASE_URL`.

---

## Phase P1: Authentication and Roles (M1)

**Phase ID:** P1
**Status:** Completed
**Dependencies/prerequisites:** P0 complete

### Objective
Secure signup/login with bearer tokens and server-enforced fan/admin roles.

### Expected Deliverables
- users table
- POST /api/auth/signup and /login
- Auth and role guards
- GET /api/me
- Seeded admin

### Relevant Reference Files
- problem.md
- docs/architecture.md
- docs/references.md
- docs/testing.md
- docs/troubleshooting.md

### Phase Verification Commands
- `npm test -w apps/api -- auth`

### Phase Acceptance Criteria
- [x] Signup/login return {token,user}
- [x] Protected route without token gives 401
- [x] Fan on admin route gives 403
- [x] Passwords hashed, never returned

### Potential Blockers
- Choice of token strategy affecting WS auth

### Phase Completion Checklist
- [x] All tasks completed and verified
- [x] Regression tests passed
- [x] Build, lint and typecheck pass
- [x] Acceptance criteria reviewed
- [x] docs/progress.md updated
- [x] Phase summary delivered and user approval received

**Suggested phase commit:** `feat(api): add authentication and role enforcement`

### Task 1.1: Users migration and repository

Status: Completed
Dependencies: 0.5
Requirement Reference: problem.md — M1

#### Objective
Persist users with unique email and role.

#### Checklist
- [x] Migration for users (id uuid, email unique case-insensitive, name, password_hash, role check fan|admin, created_at)
- [x] User repository: create, findByEmail, findById
- [x] Repository tests

#### Files to Create or Modify
- apps/api/migrations/001_users.sql
- apps/api/src/modules/users/repo.ts
- apps/api/test/users.repo.test.ts

#### Reference Files
- problem.md — problem.md — M1
- docs/architecture.md — Database schema
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Normalise email to lower case. Role defaults to fan at the DB level.

#### Verification
`npm run db:migrate; npm test -w apps/api -- users`

#### Acceptance Criteria
- [x] Duplicate email rejected by constraint
- [x] Role constraint enforced
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- citext extension availability on managed Postgres

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add users table and repository

#### Completion Notes
- Verified 2026-12-22: `npm run db:migrate` applied `001_users.sql`, second run was a no-op; `npm test -w apps/api -- users` 4 tests pass.
- Emails are unique via a `lower(email)` index, not `citext` (TS-P08).

### Task 1.2: Signup and login endpoints

Status: Completed
Dependencies: 1.1
Requirement Reference: problem.md — M1; Required contract (auth)

#### Objective
Implement POST /api/auth/signup and /api/auth/login returning {token,user}.

#### Checklist
- [x] Zod validation (email, password min length, name)
- [x] Hash with bcryptjs
- [x] Issue signed JWT with sub and role, with expiry
- [x] Duplicate email gives 409; bad credentials give a generic 401
- [x] Never return password_hash

#### Files to Create or Modify
- apps/api/src/modules/auth/routes.ts
- apps/api/src/modules/auth/service.ts
- apps/api/test/auth.test.ts

#### Reference Files
- problem.md — problem.md — M1; Required contract (auth)
- docs/decisions.md — ADR-004
- docs/references.md — Auth libraries
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Signup always creates role fan; any role field in the body is ignored. Use constant-time comparison via the library.

#### Verification
`npm test -w apps/api -- auth`

#### Acceptance Criteria
- [x] Response shape is {token,user:{id,email,name,role}}
- [x] Invalid body gives 400
- [x] Role escalation via signup body fails
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Bcrypt cost vs. latency on small hosts

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add signup and login

#### Completion Notes
- Verified 2026-12-22: `auth.test.ts` passes; live signup returned 201 `{token,user}`.
- Deviations: schemas live in `modules/auth/schemas.ts`; `buildApp()` now takes `{config, db, now?}`. Signup returns 201, login 200. See ADR-022.

### Task 1.3: Auth guard, role guard, /api/me and admin seeding

Status: Completed
Dependencies: 1.2
Requirement Reference: problem.md — M1; simulate admin only

#### Objective
Verify bearer tokens, enforce roles server-side, and seed an admin from env.

#### Checklist
- [x] authenticate preHandler (Authorization: Bearer)
- [x] requireRole('admin') guard
- [x] GET /api/me
- [x] Idempotent admin seed from ADMIN_EMAIL/ADMIN_PASSWORD at startup
- [x] Tests for 401/403 paths

#### Files to Create or Modify
- apps/api/src/plugins/auth.ts
- apps/api/src/modules/auth/seed.ts
- apps/api/test/roles.test.ts

#### Reference Files
- problem.md — problem.md — M1; simulate admin only
- docs/architecture.md — Authentication and authorization
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Re-read role from DB (or short-lived token) so demotion is respected. Skip seeding if env vars are absent.

#### Verification
`npm test -w apps/api -- roles`

#### Acceptance Criteria
- [x] Missing/invalid/expired token gives 401
- [x] Fan on admin-only test route gives 403
- [x] Seed is idempotent
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Token revocation not supported (documented limitation)

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add auth and role guards with admin seed

#### Completion Notes
- Verified 2026-12-22: `roles.test.ts` passes; live server seeded an admin and `/api/me` returned role `admin`, 401 without a token.
- Deviations: `/api/me` is in `modules/users/routes.ts`. The seed never changes an existing account (ADR-022). Admin-only route is test-only until 2.7.

### Task 1.4: Auth hardening and error format

Status: Completed
Dependencies: 1.3
Requirement Reference: problem.md — Auth and roles 10 pts

#### Objective
Standardise error responses and harden auth against common attacks.

#### Checklist
- [x] Uniform error shape {error:{code,message}}
- [x] Rate limit login attempts per IP/email
- [x] Security headers and CORS allow-list for the web origin
- [x] Tests for enumeration resistance

#### Files to Create or Modify
- apps/api/src/plugins/errors.ts
- apps/api/src/plugins/cors.ts
- apps/api/test/auth.security.test.ts

#### Reference Files
- problem.md — problem.md — Auth and roles 10 pts
- docs/architecture.md — Security considerations
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Do not leak whether an email exists. Keep CORS origins in config.

#### Verification
`npm test -w apps/api`

#### Acceptance Criteria
- [x] Login failure messages identical for unknown email and wrong password
- [x] CORS only allows configured origins
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Login rate limit state must move to Redis in 9.3

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): harden auth and unify error format

#### Completion Notes
- Verified 2026-12-22: `auth.security.test.ts` passes; full lint, typecheck, format:check, test (40) and build pass.
- Deviations: security headers are set by hand in `plugins/cors.ts`; the login limiter is in `modules/auth/loginLimiter.ts`, in memory per instance (moves to Redis in 9.3). No limit on signup or per IP alone (review in 12.3).

---
## Phase P2: Match Domain, Ball Model, Scoreboard and Simulator (M2)

**Phase ID:** P2
**Status:** Completed
**Dependencies/prerequisites:** P1 complete

### Objective
Store sequenced deliveries, compute a ball-correct scoreboard, and run an always-live looping demo match.

### Expected Deliverables
- Match/team/player/ball schema
- Pure scoreboard calculator
- Ball generation engine
- Simulator with persisted cursor
- Matches and balls REST endpoints
- Admin simulate endpoint

### Relevant Reference Files
- problem.md
- docs/architecture.md
- docs/references.md
- docs/testing.md
- docs/troubleshooting.md

### Phase Verification Commands
- `npm test -w packages/shared`
- `npm test -w apps/api`
- `curl localhost:4000/api/matches`
- `curl 'localhost:4000/api/matches/demo/balls?since=0'`

### Phase Acceptance Criteria
- [x] Demo match emits a ball at least every 3 s and loops
- [x] since=N returns exactly balls with seq>N in order
- [x] Scoreboard equals a from-scratch recompute for every prefix

### Potential Blockers
- Cricket-rule edge cases (extras, free hits, innings end)
- Looping semantics vs. prediction keys

### Phase Completion Checklist
- [x] All tasks completed and verified
- [x] Regression tests passed
- [x] Build, lint and typecheck pass
- [x] Acceptance criteria reviewed
- [x] docs/progress.md updated
- [x] Phase summary delivered and user approval received

**Suggested phase commit:** `feat(api): add match domain, scoreboard and ball simulator`

### Task 2.1: Shared domain types and scoreboard calculator

Status: Completed
Dependencies: 0.1
Requirement Reference: problem.md — M2

#### Objective
Define Ball/Scoreboard types and a pure function computing runs, wickets, legal-ball overs and run rate.

#### Checklist
- [x] Define Ball, Extras, Wicket, Scoreboard types in packages/shared
- [x] Implement computeScoreboard(balls), counting legal balls separately from total deliveries (ADR-016)
- [x] Overs format e.g. 12.3 from legal balls only
- [x] Run rate = runs / (legalBalls/6), 2 decimals, 0 when no legal ball
- [x] Implement per-batter and per-bowler aggregates
- [x] Unit tests incl. wides, no-balls, byes, leg-byes, wickets
- [x] Illegal-delivery tests: wide with runs, no-ball with bat runs, no-ball with byes/leg-byes, wide on first and last ball of an over, multiple extras in one over, over ends only after exactly 6 legal balls
- [x] Display tests for overs notation (0.1, 12.3, 20.0) and run rate rounding

#### Files to Create or Modify
- packages/shared/src/types.ts
- packages/shared/src/scoreboard.ts
- packages/shared/test/scoreboard.test.ts

#### Reference Files
- problem.md — problem.md — M2
- docs/architecture.md — Data flow
- docs/decisions.md — ADR-006
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Wide and no-ball add runs but are not legal balls. Define extras rules in docs/architecture.md and test them. Pure and dependency-free so the client can reuse it.

#### Verification
`npm test -w packages/shared`

#### Acceptance Criteria
- [x] Overs count legal balls only
- [x] Run rate correct on known fixtures
- [x] Property test: incremental fold equals full recompute
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Ambiguity over runs conceded by bowler for byes (assumed: not charged)

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(shared): add ball types and scoreboard calculator

#### Completion Notes
2026-12-23 — Shared types, scoreboard and exports added. Shared Vitest and typecheck passed.

### Task 2.2: Match, team, player and ball migrations with demo seed

Status: Completed
Dependencies: 0.5
Requirement Reference: problem.md — Persistent storage; id demo

#### Objective
Create the schema for matches, teams, players, balls and the simulator cursor, and seed the demo match.

#### Checklist
- [x] Migration: teams, players, matches, balls (PK match_id+seq; columns incl. cycle, innings, over 1-based, delivery_in_over, legal_balls_in_over, is_legal), match_state
- [x] Seed demo match with two fictional squads of 11
- [x] Index for balls(match_id, seq)

#### Files to Create or Modify
- apps/api/migrations/002_matches.sql
- apps/api/migrations/003_balls.sql
- apps/api/test/matchSchema.test.ts (seed in migration 002)

#### Reference Files
- problem.md — problem.md — Persistent storage; id demo
- docs/architecture.md — Database schema
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Use fictional player names. Seed must be idempotent. seq is per match, strictly increasing and never reused.

#### Verification
`npm run db:migrate; psql -c 'select id from matches'`

#### Acceptance Criteria
- [x] Match id demo exists after startup
- [x] Duplicate (match_id, seq) rejected
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Schema churn when adding cycle and innings keys

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add match and ball schema with demo seed

#### Completion Notes
2026-12-23 — 002_matches.sql and 003_balls.sql applied. Seed lives in the versioned migration. psql and matchSchema test verified demo, squads, rerun and duplicate rejection.

### Task 2.3: Ball repository with atomic sequencing

Status: Completed
Dependencies: 2.2
Requirement Reference: problem.md — M2 (every delivery stored with seq)

#### Objective
Append balls with a gap-free, race-safe seq and read them back by seq.

#### Checklist
- [x] appendBall(matchId, ballData) assigning seq in a transaction
- [x] listSince(matchId, since, limit)
- [x] getLatestSeq(matchId)
- [x] Concurrency test

#### Files to Create or Modify
- apps/api/src/modules/balls/repo.ts
- apps/api/test/balls.repo.test.ts

#### Reference Files
- problem.md — problem.md — M2 (every delivery stored with seq)
- docs/architecture.md — Data flow
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Lock the match_state row (or use SELECT ... FOR UPDATE) to allocate seq. Single writer is expected but must be safe.

#### Verification
`npm test -w apps/api -- balls.repo`

#### Acceptance Criteria
- [x] Concurrent appends produce unique increasing seq
- [x] listSince returns ordered results
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Contention if multiple writers (resolved by 9.2)

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add ball repository with atomic seq

#### Completion Notes
2026-12-23 — Ball repository concurrency, rollback, ordered replay, limit and API typecheck passed.

### Task 2.4: Ball generation engine

Status: Completed
Dependencies: 2.1
Requirement Reference: problem.md — A ball simulator (you build it)

#### Objective
A pure, seedable engine that produces plausible T20 deliveries and manages innings state.

#### Checklist
- [x] Probabilistic outcome model (dots, 1-6, wide, no-ball, bye, leg-bye, wickets)
- [x] Striker rotation, batter/bowler selection, bowler over limit (max 4)
- [x] Innings ends at 20 overs, 10 wickets, or target reached
- [x] Cycle increments after innings 2 so the match loops
- [x] Seeded RNG for deterministic tests
- [x] Populate deliveryInOver, legalBallsInOver and isLegal; wides/no-balls never advance the legal count
- [x] Invariant tests over many seeded full matches (every over has exactly 6 legal balls unless the innings ends)

#### Files to Create or Modify
- apps/api/src/modules/simulator/engine.ts
- apps/api/test/engine.test.ts

#### Reference Files
- problem.md — problem.md — A ball simulator (you build it)
- docs/architecture.md — Component responsibilities
- docs/decisions.md — ADR-005
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Engine takes state and returns next ball plus next state. No I/O, no timers.

#### Verification
`npm test -w apps/api -- engine`

#### Acceptance Criteria
- [x] Simulated full match respects all cricket-rule invariants
- [x] Same seed gives same sequence
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Realism vs. effort; keep it simple

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add deterministic ball generation engine

#### Completion Notes
2026-12-23 — Seeded engine tests passed across 30 T20 cycles, including rotation, over limits, free hits and innings transitions. API typecheck passed.

### Task 2.5: Simulator runner

Status: Completed
Dependencies: 2.3, 2.4
Requirement Reference: problem.md — demo match, one ball every 3 s, loops forever

#### Objective
Drive the demo match on a timer, persisting each ball and resuming after restarts.

#### Checklist
- [x] Ticker emitting a ball every SIM_BALL_INTERVAL_MS (default 3000, never more than 3000)
- [x] Persist ball and cursor in one transaction
- [x] Resume from match_state after restart
- [x] Emit in-process 'ball' event after commit
- [x] Fastify start/stop hooks in app.ts and signal handlers in server.ts

#### Files to Create or Modify
- apps/api/src/modules/simulator/runner.ts
- apps/api/src/events/bus.ts
- apps/api/test/runner.test.ts

#### Reference Files
- problem.md — problem.md — demo match, one ball every 3 s, loops forever
- docs/architecture.md — Data flow
- docs/troubleshooting.md — TS-P02 timer drift
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Use fake timers in tests. Schedule with drift correction. Event bus is an interface so Redis can replace it (9.1).

#### Verification
`npm test -w apps/api -- runner; run the server and watch seq grow`

#### Acceptance Criteria
- [x] Interval at most 3 s between balls
- [x] Seq continues across restarts and loops
- [x] No gaps in seq
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Free hosting that sleeps would stall the demo

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add simulator runner and event bus

#### Completion Notes
2026-12-23 — Runner and bus tests passed for commit visibility, restart, timer control and loop continuity. Live seq 1–3 showed 2.86 s and 2.90 s gaps.

### Task 2.6: Matches and balls REST endpoints

Status: Completed
Dependencies: 2.3
Requirement Reference: problem.md — GET /api/matches; GET /api/matches/:id/balls?since

#### Objective
Expose matches with live scoreboard and the replay endpoint.

#### Checklist
- [x] GET /api/matches list with status and scoreboard summary
- [x] GET /api/matches/:id detail with full scoreboard
- [x] GET /api/matches/:id/balls?since= returning {balls:[...]} for seq>since, ordered
- [x] Validation, 404 for unknown match, sane max page size with continuation

#### Files to Create or Modify
- apps/api/src/modules/matches/routes.ts
- apps/api/test/matches.test.ts

#### Reference Files
- problem.md — problem.md — GET /api/matches; GET /api/matches/:id/balls?since
- docs/architecture.md — API contracts
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
balls responses must contain every ball after since. If paginating, never silently truncate. Public endpoints, no auth.

#### Verification
`npm test -w apps/api -- matches`

#### Acceptance Criteria
- [x] since=0 returns all balls
- [x] since=N returns only seq>N
- [x] Unknown match gives 404
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Large replays; consider a high default limit instead of truncation

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add matches and balls endpoints

#### Completion Notes
2026-12-23 — Match routes passed typecheck and injection tests including 1,002 ordered balls, exclusive since, optional continuation, 400 and 404.

### Task 2.7: Admin simulate endpoint

Status: Completed
Dependencies: 1.3, 2.5
Requirement Reference: problem.md — POST /api/matches/:id/simulate admin only

#### Objective
Allow admins to control the simulator.

#### Checklist
- [x] POST /api/matches/:id/simulate with optional {action: step|start|stop|reset}, default step
- [x] requireRole('admin')
- [x] reset starts a new cycle without reusing seq
- [x] Tests for 401/403/200

#### Files to Create or Modify
- apps/api/src/modules/simulator/routes.ts
- apps/api/test/simulate.test.ts

#### Reference Files
- problem.md — problem.md — POST /api/matches/:id/simulate admin only
- docs/decisions.md — ADR-007
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Reset must not delete history or reset seq. Document the response body in architecture.md.

#### Verification
`npm test -w apps/api -- simulate`

#### Acceptance Criteria
- [x] Anonymous gives 401, fan gives 403, admin gives 2xx
- [x] step appends exactly one ball
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Contract tests may expect a specific body; unknown

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add admin simulate endpoint

#### Completion Notes
2026-12-23 — Simulator routes and lifecycle passed API typecheck and 401, 403, 200, validation, step, start, stop, reset and history checks.

2026-12-23, Phase 2 — Format check, lint, typecheck, web build and 49 tests passed (47 API, 2 shared, no web tests). Migration rerun applied nothing. Default timer gaps measured 2.86 and 2.90 seconds locally. Accelerated live HTTP smoke at 25 ms reached cycle 2, returned seq 1–265 in order and started at 101 for since=100.

---
## Phase P3: Realtime WebSocket Hub (M3)

**Phase ID:** P3
**Status:** Completed
**Dependencies/prerequisites:** P2 complete

### Objective
Fan out every ball to all connected fans within 1 s and replay missed balls on reconnect.

### Expected Deliverables
- WS server at /ws
- Replay-then-live protocol
- Heartbeats and cleanup
- Latency and reconnect tests

### Relevant Reference Files
- problem.md
- docs/architecture.md
- docs/references.md
- docs/testing.md
- docs/troubleshooting.md

### Phase Verification Commands
- `npm test -w apps/api -- ws`
- `npm run loadtest:ws`

### Phase Acceptance Criteria
- [x] 50 clients each receive every ball within 1 s
- [x] Reconnect with since=N yields N+1..latest in order, then live, no dupes

### Potential Blockers
- Race between replay query and live events
- Hosting proxy WebSocket timeouts

### Phase Completion Checklist
- [x] All tasks completed and verified
- [x] Regression tests passed
- [x] Build, lint and typecheck pass
- [x] Acceptance criteria reviewed
- [x] docs/progress.md updated
- [x] Phase summary delivered and user approval received

**Suggested phase commit:** `feat(api): add WebSocket hub with replay`

### Task 3.1: WebSocket server and subscription registry

Status: Completed
Dependencies: 2.5
Requirement Reference: problem.md — WebSocket at /ws?matchId&since

#### Objective
Attach a ws server to the Fastify HTTP server and register clients by match.

#### Checklist
- [x] Handle upgrade only for /ws
- [x] Validate matchId (exists) and since (non-negative integer, default 0 or latest per ADR)
- [x] Registry Map<matchId, Set<client>>
- [x] Close with clear codes on invalid input

#### Files to Create or Modify
- apps/api/src/modules/realtime/hub.ts
- apps/api/src/modules/realtime/server.ts
- apps/api/test/ws.connect.test.ts

#### Reference Files
- problem.md — problem.md — WebSocket at /ws?matchId&since
- docs/architecture.md — Data flow
- docs/references.md — ws
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Anonymous spectators are allowed. Messages are JSON text frames. One shared socket carries all match event types (ADR-015); every frame has a `type`; only `ball` frames have `seq`. Payload schemas are in docs/architecture.md and validated with shared zod schemas.

#### Verification
`npm test -w apps/api -- ws.connect`

#### Acceptance Criteria
- [x] Valid connect succeeds
- [x] Invalid matchId closed with an error code
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Reverse proxy upgrade configuration

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add WebSocket server and registry

#### Completion Notes
2026-12-23 — Added shared event schemas, upgrade handling and match registry. ws.connect and API typecheck passed.

### Task 3.2: Replay-then-live protocol

Status: Completed
Dependencies: 3.1
Requirement Reference: problem.md — M3 reconnect

#### Objective
On connect, send every ball with seq>since in order before live balls, with no gap or duplicate.

#### Checklist
- [x] Register client in buffering mode first
- [x] Query listSince(since) and send in order
- [x] Flush buffered live balls with seq>lastSent
- [x] Switch to live mode
- [x] Test reconnect after missed balls
- [x] Tests: since=0, mid-stream, latest and beyond latest; reconnect during replay; repeated reconnects; strictly increasing seq with no duplicates
- [x] Event-ordering test: chat/commentary/leaderboard frames interleaved never reorder or drop balls; only `ball` frames carry seq

#### Files to Create or Modify
- apps/api/src/modules/realtime/replay.ts
- apps/api/test/ws.replay.test.ts

#### Reference Files
- problem.md — problem.md — M3 reconnect
- docs/architecture.md — Data flow (replay sequence diagram)
- docs/troubleshooting.md — TS-P01
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Replay in batches for large gaps but preserve order. Track lastSent per client and drop seq<=lastSent.

#### Verification
`npm test -w apps/api -- ws.replay`

#### Acceptance Criteria
- [x] No missing, duplicated or out-of-order seq in tests including a ball arriving mid-replay
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Subtle race conditions

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add replay-then-live reconnect protocol

#### Completion Notes
2026-12-23 — Replay and API typecheck passed with a paused query, overlapping live events, interrupted replay, 501-ball history and future cursors.

### Task 3.3: Fan-out, heartbeat and backpressure

Status: Completed
Dependencies: 3.2
Requirement Reference: problem.md — M3 within 1 second

#### Objective
Broadcast each committed ball to all match clients promptly and clean up dead connections.

#### Checklist
- [x] Subscribe hub to event bus 'ball'
- [x] Serialise JSON once per ball and send to all clients
- [x] Ping/pong heartbeat and terminate dead sockets
- [x] Drop or close clients exceeding bufferedAmount threshold
- [x] Metrics counters (connections, sent)

#### Files to Create or Modify
- apps/api/src/modules/realtime/fanout.ts
- apps/api/test/ws.fanout.test.ts

#### Reference Files
- problem.md — problem.md — M3 within 1 second
- docs/architecture.md — Component responsibilities
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Broadcast must not await commentary or other slow work. Closed clients replay on reconnect so dropping is safe.

#### Verification
`npm test -w apps/api -- ws.fanout`

#### Acceptance Criteria
- [x] All clients get each ball
- [x] Dead clients removed
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Slow consumer handling

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add ball fan-out with heartbeat

#### Completion Notes
2026-12-23 — Runner bus fan-out, metrics, heartbeat and backpressure verified. All four WebSocket tests and API typecheck passed.

### Task 3.4: Realtime latency and reconnect verification

Status: Completed
Dependencies: 3.3
Requirement Reference: problem.md — Realtime 20 pts: 50 clients, 1 s

#### Objective
Provide a repeatable script that proves the 50-client latency and reconnect behaviour.

#### Checklist
- [x] Script spawning 50 ws clients against a URL
- [x] Measure per-ball delivery latency using server-side ball timestamp (createdAt) and local receipt
- [x] Reconnect scenario with random drops
- [x] Assert max latency < 1000 ms and no seq gaps

#### Files to Create or Modify
- scripts/loadtest-ws.mjs
- docs/testing.md — update with results

#### Reference Files
- problem.md — problem.md — Realtime 20 pts: 50 clients, 1 s
- docs/testing.md — Realtime
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Clock skew matters when testing remote; also report an alternate inter-client spread metric.

#### Verification
`npm run loadtest:ws -- --url ws://localhost:4000 --clients 50`

#### Acceptance Criteria
- [x] Script exits 0 with p100 < 1000 ms locally
- [x] Reconnect assertions pass
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Remote clock skew

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
test: add 50-client WebSocket latency and reconnect script

#### Completion Notes
2026-12-23 — Load script passed locally with 50 clients, 440 live samples, five reconnects, p50 5 ms, p99 and max 23 ms, largest inter-client spread 6 ms.

2026-12-23, Phase 3 — Formatting, lint, typecheck, web build and 53 tests passed (51 API, 2 shared, no web tests). Local 50-client run with 440 live samples and five reconnects had p50/p99/max of 5/23/23 ms and 6 ms maximum spread. At a 250 ms simulator interval the same check passed at 5/9/10 ms and 4 ms maximum spread. No sequence gaps or duplicates. Hosted verification remains pending.

---
## Phase P4: Predictions and Leaderboard (M4)

**Phase ID:** P4
**Status:** Completed
**Dependencies/prerequisites:** P3 complete

### Objective
Over-bucket predictions with locking, single entry per fan per over, scoring and a live leaderboard.

### Expected Deliverables
- predictions table
- Prediction endpoint
- Idempotent over scorer
- Leaderboard endpoint and WS event

### Relevant Reference Files
- problem.md
- docs/architecture.md
- docs/references.md
- docs/testing.md
- docs/troubleshooting.md

### Phase Verification Commands
- `npm test -w apps/api -- predictions leaderboard`

### Phase Acceptance Criteria
- [x] Predictions after lock rejected
- [x] Second prediction for same over rejected
- [x] Exact bucket 10, adjacent 3, else 0
- [x] Leaderboard updates after each over

### Potential Blockers
- Ambiguity in timing windows (see ADR-008)

### Phase Completion Checklist
- [x] All tasks completed and verified
- [x] Regression tests passed
- [x] Build, lint and typecheck pass
- [x] Acceptance criteria reviewed
- [x] docs/progress.md updated
- [x] Phase summary delivered and user approval received

**Suggested phase commit:** `feat(api): add predictions, scoring and leaderboard`

### Task 4.1: Predictions schema and pure scoring rules

Status: Completed
Dependencies: 2.3
Requirement Reference: problem.md — M4

#### Objective
Create the predictions table and pure bucket/scoring functions.

#### Checklist
- [x] Migration with UNIQUE(user_id, match_id, cycle, innings, over)
- [x] bucketForRuns(runs): 0-5 | 6-10 | 11+
- [x] scorePrediction(predicted, actual): 10 / 3 adjacent / 0
- [x] Unit tests for all bucket and boundary values

#### Files to Create or Modify
- apps/api/migrations/004_predictions.sql
- packages/shared/src/predictions.ts
- packages/shared/test/predictions.test.ts

#### Reference Files
- problem.md — problem.md — M4
- docs/decisions.md — ADR-008
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Adjacent means neighbouring bucket either side (0-5 and 6-10, 6-10 and 11+). 0-5 and 11+ are not adjacent.

#### Verification
`npm test -w packages/shared`

#### Acceptance Criteria
- [x] Boundaries 5/6 and 10/11 map correctly
- [x] Scoring table verified
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- None

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat: add predictions schema and scoring rules

#### Completion Notes
2026-12-24 — Migration 004 applied and rerun cleanly. All four shared tests passed including boundaries and the scoring matrix.

### Task 4.2: Create prediction endpoint with window and lock

Status: Completed
Dependencies: 4.1, 1.3
Requirement Reference: problem.md — POST /api/matches/:id/predictions; M4 lock and one per over

#### Objective
Accept predictions only for the next unstarted over, once per fan per over.

#### Checklist
- [x] Validate {innings, over, bucket} with bucket in 0-5|6-10|11+
- [x] Determine upcoming over from latest ball (cycle, innings, over)
- [x] Over already started or past gives 409; over 1 of an innings, non-existent or not-next over gives 422 (ADR-017)
- [x] Unique violation gives 409 (DB constraint is the source of truth)
- [x] Atomic lock: transaction takes FOR SHARE on match_state, re-reads the latest ball, then inserts; ball append uses FOR UPDATE on the same row (ADR-018)
- [x] Tests: before/at/after the first delivery of an over (a wide counts), parallel duplicate submissions, concurrent prediction vs locking ball

#### Files to Create or Modify
- apps/api/src/modules/predictions/routes.ts
- apps/api/src/modules/predictions/service.ts
- apps/api/test/predictions.test.ts

#### Reference Files
- problem.md — problem.md — POST /api/matches/:id/predictions; M4 lock and one per over
- docs/architecture.md — API contracts
- docs/decisions.md — ADR-008, ADR-017, ADR-018
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Lock moment is the first delivery (including wides) of that over being committed. Handle the race between a prediction and that ball.

#### Verification
`npm test -w apps/api -- predictions`

#### Acceptance Criteria
- [x] Valid prediction gives 201
- [x] Duplicate gives 409
- [x] Locked (over started) gives 409
- [x] Exactly one of N parallel duplicate submissions succeeds
- [x] A prediction racing the over's first ball is never accepted after that ball commits
- [x] Anonymous gives 401
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Status codes are not specified by problem.md; user confirmed 409 for duplicate/locked (ADR-017)

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add prediction endpoint with locking

#### Completion Notes
2026-12-24 — API typecheck and predictions passed including parallel submissions and the wide lock.

### Task 4.3: Over-completion scorer

Status: Completed
Dependencies: 4.2, 2.5
Requirement Reference: problem.md — M4 scored after the over

#### Objective
When an over completes (6 legal balls), score all its predictions exactly once.

#### Checklist
- [x] Listen to committed balls; detect over completion
- [x] Compute over runs including extras
- [x] Update points in one transaction guarded by scored_at IS NULL
- [x] Void predictions for overs that never occur (innings ended)
- [x] Emit 'leaderboard' event

#### Files to Create or Modify
- apps/api/src/modules/predictions/scorer.ts
- apps/api/test/scorer.test.ts

#### Reference Files
- problem.md — problem.md — M4 scored after the over
- docs/architecture.md — Data flow
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Scoring must be idempotent and recoverable: on startup, score any completed unscored overs.

#### Verification
`npm test -w apps/api -- scorer`

#### Acceptance Criteria
- [x] Each prediction scored exactly once
- [x] Over runs match scoreboard
- [x] Restart recovers
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Overs ending by wides in the last legal balls; extras are not legal balls

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add idempotent over scorer

#### Completion Notes
2026-12-24 — Scorer passed recovery, concurrent settlement, extras and void checks.

### Task 4.4: Leaderboard endpoint and live updates

Status: Completed
Dependencies: 4.3
Requirement Reference: problem.md — GET /api/matches/:id/leaderboard; live leaderboard

#### Objective
Return ranked fans and push updates after scoring.

#### Checklist
- [x] GET leaderboard returning ranked [{rank,userId,name,points,predictions,correct}]
- [x] Deterministic tie-breaks
- [x] WS message {type:'leaderboard', top:[...]}
- [x] GET /api/matches/:id/predictions/me for the current fan

#### Files to Create or Modify
- apps/api/src/modules/predictions/leaderboard.ts
- apps/api/test/leaderboard.test.ts

#### Reference Files
- problem.md — problem.md — GET /api/matches/:id/leaderboard; live leaderboard
- docs/architecture.md — API contracts
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Use a single aggregate query; limit to top N. Public endpoint. WS message has no seq so it is distinguishable from balls.

#### Verification
`npm test -w apps/api -- leaderboard`

#### Acceptance Criteria
- [x] Order correct with ties
- [x] Updates after scoring
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Strict WS tests expecting only ball messages (see risk RK-04)

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add leaderboard endpoint and live event

#### Completion Notes
2026-12-24 — Rank order, personal picks, cumulative totals and WebSocket delivery passed.

---

## Phase P5: Fan Chat, Rate Limiting and AI Moderation (M5)

**Phase ID:** P5
**Status:** Completed
**Dependencies/prerequisites:** P4 complete

### Objective
Realtime per-match chat with 5 messages per 10 s per fan and LLM moderation returning 422 on abuse.

### Expected Deliverables
- chat_messages table
- Chat endpoints and WS broadcast
- Rate limiter
- LLM gateway (Groq)
- Moderation service

### Relevant Reference Files
- problem.md
- docs/architecture.md
- docs/references.md
- docs/testing.md
- docs/troubleshooting.md

### Phase Verification Commands
- `npm test -w apps/api -- chat ratelimit moderation`

### Phase Acceptance Criteria
- [x] 6th message within 10 s gets 429
- [x] Abusive text gets 422 and is not stored or broadcast
- [x] Clean messages are broadcast to all fans

### Potential Blockers
- LLM latency or outage
- Groq free-tier limits

### Phase Completion Checklist
- [x] All tasks completed and verified
- [x] Regression tests passed
- [x] Build, lint and typecheck pass
- [x] Acceptance criteria reviewed
- [x] docs/progress.md updated
- [x] Phase summary delivered and user approval received

**Suggested phase commit:** `feat(api): add fan chat with rate limit and moderation`

### Task 5.1: Chat persistence, endpoints and broadcast

Status: Completed
Dependencies: 3.3, 1.3
Requirement Reference: problem.md — M5; POST /api/matches/:id/chat

#### Objective
Store chat messages and broadcast them over the match socket.

#### Checklist
- [x] Migration chat_messages
- [x] POST chat {text} with validation (1-280 chars, trimmed)
- [x] GET /api/matches/:id/chat?limit= for history
- [x] Broadcast {type:'chat', id, user, text, createdAt}

#### Files to Create or Modify
- apps/api/migrations/005_chat.sql
- apps/api/src/modules/chat/routes.ts
- apps/api/test/chat.test.ts

#### Reference Files
- problem.md — problem.md — M5; POST /api/matches/:id/chat
- docs/architecture.md — API contracts
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Escape nothing server-side; clients render as text only to prevent XSS.

#### Verification
`npm test -w apps/api -- chat`

#### Acceptance Criteria
- [x] Message appears in history and on WS
- [x] Anonymous gives 401
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- None

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add chat endpoints and broadcast

#### Completion Notes
2026-12-24 — Migration 005 and chat history, auth, validation and live delivery passed.

### Task 5.2: Rate limiter (5 per 10 s per fan)

Status: Completed
Dependencies: 5.1
Requirement Reference: problem.md — M5 rate limit

#### Objective
Enforce a sliding-window limit behind a store interface.

#### Checklist
- [x] RateLimitStore interface with in-memory implementation
- [x] Sliding window 5 per 10 s keyed by user and match
- [x] 429 with Retry-After
- [x] Rejected and blocked messages count as attempts
- [x] Tests with fake time (5 pass, 6th = 429, window slide, per-user isolation)

#### Files to Create or Modify
- apps/api/src/modules/ratelimit/limiter.ts
- apps/api/test/ratelimit.test.ts

#### Reference Files
- problem.md — problem.md — M5 rate limit
- docs/decisions.md — ADR-009
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Check the rate limit before moderation so spam does not consume LLM calls.

#### Verification
`npm test -w apps/api -- ratelimit`

#### Acceptance Criteria
- [x] 6th request in window gives 429
- [x] Window slides correctly
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- In-memory state is per instance until 9.3

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add sliding-window chat rate limiter

#### Completion Notes
2026-12-24 — Sliding windows, isolation and Retry-After verified using a fake clock.

### Task 5.3: LLM gateway (Groq) with test double

Status: Completed
Dependencies: 0.4
Requirement Reference: problem.md — An LLM (Groq)

#### Objective
A thin client for Groq's chat API with timeouts, retries and a fake for tests.

#### Checklist
- [x] LlmClient interface: complete({system,user,json?,timeoutMs})
- [x] Groq HTTP implementation using GROQ_API_KEY and GROQ_MODEL from config
- [x] Timeout, limited retry with backoff, concurrency cap
- [x] FakeLlmClient for tests
- [x] No secrets in logs

#### Files to Create or Modify
- apps/api/src/modules/llm/client.ts
- apps/api/src/modules/llm/groq.ts
- apps/api/src/modules/llm/fake.ts
- apps/api/test/llm.test.ts

#### Reference Files
- problem.md — problem.md — An LLM (Groq)
- docs/references.md — Groq
- docs/decisions.md — ADR-002
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Verify current Groq endpoint, model names and limits in official docs at implementation time. Tests never call the network.

#### Verification
`npm test -w apps/api -- llm`

#### Acceptance Criteria
- [x] Timeouts surface as typed errors
- [x] Fake client is used in all tests
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Rate limits on the free tier; model deprecations

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add LLM gateway with Groq client and fake

#### Completion Notes
2026-12-24 — Groq endpoint, model list and limits reviewed. Four offline gateway tests and API typecheck passed.

### Task 5.4: Moderation service and 422 integration

Status: Completed
Dependencies: 5.2, 5.3
Requirement Reference: problem.md — M5 AI moderation blocks abuse (HTTP 422)

#### Objective
Block abusive messages before storing or broadcasting.

#### Checklist
- [x] Fast local rule screen (blocklist/regex) for obvious abuse
- [x] LLM classifier returning {allowed, category} as strict JSON
- [x] Return 422 {error:{code:'MESSAGE_BLOCKED'}} when blocked
- [x] Failure policy: LLM error falls back to local rules only; document
- [x] Timeout budget so chat stays responsive
- [x] Prompt-injection resistant prompt (text is data)

#### Files to Create or Modify
- apps/api/src/modules/moderation/service.ts
- apps/api/src/modules/chat/routes.ts
- apps/api/test/moderation.test.ts

#### Reference Files
- problem.md — problem.md — M5 AI moderation blocks abuse (HTTP 422)
- docs/decisions.md — ADR-009
- docs/architecture.md — Security considerations
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Cricket banter such as 'kill it' must not be blocked. Maintain a labelled test set of abusive and benign messages.

#### Verification
`npm test -w apps/api -- moderation`

#### Acceptance Criteria
- [x] Abusive set gives 422
- [x] Benign set gives 201
- [x] LLM outage does not crash chat
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- False positives; LLM latency on the chat path

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add AI chat moderation with 422 response

#### Completion Notes
2026-12-24 — Local abuse and banter cases, strict JSON, prompt separation and fallback tests passed.

### Task 5.5: Chat integration tests

Status: Completed
Dependencies: 5.4
Requirement Reference: problem.md — M5

#### Objective
End-to-end test of chat, limit, moderation and WS delivery together.

#### Checklist
- [x] Test: 5 ok then 429 on the 6th
- [x] Test: abusive blocked, not broadcast
- [x] Test: two WS clients receive clean messages
- [x] Test: chat frames interleaved with ball frames never disturb ball order
- [x] Test: LLM timeout/error/garbage verdict falls back to local rules without crashing chat

#### Files to Create or Modify
- apps/api/test/chat.e2e.test.ts

#### Reference Files
- problem.md — problem.md — M5
- docs/testing.md — Fan chat
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Use the fake LLM with scripted verdicts.

#### Verification
`npm test -w apps/api -- chat.e2e`

#### Acceptance Criteria
- [x] All scenarios pass
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- None

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
test(api): add chat end-to-end tests

#### Completion Notes
2026-12-24 — Two real clients received accepted chat and ordered balls. Nine Phase 5 tests passed including 422, quota and provider failures.

---

## Phase P6: AI Commentary and Ask the Match (M6)

**Phase ID:** P6
**Status:** Completed
**Dependencies/prerequisites:** P5 complete (LLM gateway)

### Objective
Grounded one-line commentary per ball without blocking the feed, and data-grounded Q&A with refusals.

### Expected Deliverables
- Commentary pipeline
- Stats query catalog
- Ask endpoint with number verification

### Relevant Reference Files
- problem.md
- docs/architecture.md
- docs/references.md
- docs/testing.md
- docs/troubleshooting.md

### Phase Verification Commands
- `npm test -w apps/api -- commentary ask`

### Phase Acceptance Criteria
- [x] Ball broadcast latency unaffected by LLM latency
- [x] Answers contain only numbers from queried data
- [x] Unanswerable questions refused

### Potential Blockers
- Hallucinated numbers
- LLM cost and rate limits at one ball per 3 s

### Phase Completion Checklist
- [x] All tasks completed and verified
- [x] Regression tests passed
- [x] Build, lint and typecheck pass
- [x] Acceptance criteria reviewed
- [x] docs/progress.md updated
- [x] Phase summary delivered and user approval received

**Suggested phase commit:** `feat(api): add AI commentary and Ask the match`

### Task 6.1: Commentary pipeline

Status: Completed
Dependencies: 5.3, 3.3
Requirement Reference: problem.md — M6a

#### Objective
Generate one commentary line per ball asynchronously from ball data only.

#### Checklist
- [x] Migration ball_commentary(match_id, seq, text, source)
- [x] Worker consuming ball events with a bounded queue
- [x] Prompt includes only the ball row and minimal scoreboard context
- [x] Template fallback when LLM fails or exceeds timeout
- [x] Persist by seq and broadcast {type:'commentary', matchId, ballSeq, text, source}
- [x] Include commentary in balls API when available
- [x] Enqueue is non-blocking fire-and-forget after commit; worker has its own timeout and error boundary
- [x] Tests: hanging, erroring and garbage-output fake LLM leave ball ingestion cadence, scoreboard and broadcast latency unchanged

#### Files to Create or Modify
- apps/api/migrations/006_commentary.sql
- apps/api/src/modules/commentary/worker.ts
- apps/api/src/modules/commentary/prompt.ts
- apps/api/test/commentary.test.ts

#### Reference Files
- problem.md — problem.md — M6a
- docs/architecture.md — Data flow
- docs/decisions.md — ADR-011
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Never await commentary on the ball broadcast path. Drop oldest when the queue is full and use fallback. Validate output is a single line.

#### Verification
`npm test -w apps/api -- commentary`

#### Acceptance Criteria
- [x] Ball WS latency unchanged with a slow fake LLM
- [x] Every ball eventually has commentary (LLM or template)
- [x] Commentary never mentions facts absent from input
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Rate limits requiring batching or fallback

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add non-blocking AI ball commentary

#### Completion Notes
2026-12-24 — Migration 006, API typecheck and five tests passed covering delayed, invalid and failed completions, backlog recovery, history and interleaved WebSocket events.

### Task 6.2: Match statistics query catalog

Status: Completed
Dependencies: 2.6
Requirement Reference: problem.md — M6b answers from stored data

#### Objective
Provide deterministic SQL/functions that answer supported question types.

#### Checklist
- [x] Queries: current score, top scorer, top wicket-taker, most sixes/fours, current run rate, last wicket, partnership or over summary, boundaries count
- [x] Each returns structured data with scope (cycle/innings)
- [x] Unit tests against fixture balls

#### Files to Create or Modify
- apps/api/src/modules/ask/stats.ts
- apps/api/test/stats.test.ts

#### Reference Files
- problem.md — problem.md — M6b answers from stored data
- docs/architecture.md — Component responsibilities
- docs/decisions.md — ADR-012
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Default scope: current cycle. Ties reported explicitly.

#### Verification
`npm test -w apps/api -- stats`

#### Acceptance Criteria
- [x] Fixture-based expected values match
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Supported question set may differ from tester questions

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add match statistics query catalog

#### Completion Notes
2026-12-24 — Stats fixture and typecheck passed across all nine queries, ties, extras, run-outs, both innings and cycle resets.

### Task 6.3: Intent routing and grounded answer composition

Status: Completed
Dependencies: 6.2, 5.3
Requirement Reference: problem.md — M6b never invent a number; refuse unanswerable

#### Objective
Map a question to a catalog query via the LLM, then phrase an answer using only the data returned.

#### Checklist
- [x] LLM returns strict JSON {intent, params} from a closed enum or 'unsupported'
- [x] Execute the query; compose answer from data (LLM or template)
- [x] Post-check: every number in the answer appears in the data, else fall back to template
- [x] Refusal message for unsupported or empty data
- [x] Treat question as untrusted (prompt injection)
- [x] Failure tests: LLM timeout/error/invalid JSON gives template answer or refusal; an answer containing a number not in the data is rejected

#### Files to Create or Modify
- apps/api/src/modules/ask/router.ts
- apps/api/src/modules/ask/compose.ts
- apps/api/test/ask.test.ts

#### Reference Files
- problem.md — problem.md — M6b never invent a number; refuse unanswerable
- docs/decisions.md — ADR-012
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Keep a golden set of questions: answerable, unanswerable (weather, future, other matches), and injection attempts.

#### Verification
`npm test -w apps/api -- ask`

#### Acceptance Criteria
- [x] Golden answerable set correct
- [x] Unanswerable set refused
- [x] Numbers verified against data
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Fuzzy phrasing of questions; mitigated by template fallback

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add grounded intent routing and answer composition

#### Completion Notes
2026-12-24 — Golden questions, model failure handling and number checks passed with API typecheck.

### Task 6.4: Ask endpoint

Status: Completed
Dependencies: 6.3, 1.3
Requirement Reference: problem.md — POST /api/matches/:id/ask {question} → {answer}

#### Objective
Expose Ask the match with validation and abuse protection.

#### Checklist
- [x] POST /api/matches/:id/ask {question} returns {answer}
- [x] Validate length, require a Bearer token (401 otherwise), apply per-user rate limit and global LLM concurrency cap (429 + Retry-After) per ADR-019
- [x] Timeout and graceful error
- [x] Integration tests via fake LLM

#### Files to Create or Modify
- apps/api/src/modules/ask/routes.ts
- apps/api/test/ask.routes.test.ts

#### Reference Files
- problem.md — problem.md — POST /api/matches/:id/ask {question} → {answer}
- docs/architecture.md — API contracts
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Refusals still return 200 with {answer}. Auth is required (user-confirmed, ADR-019); if evidence appears that tests call ask anonymously, ask the user before changing (Q-07).

#### Verification
`npm test -w apps/api -- ask.routes`

#### Acceptance Criteria
- [x] Response shape {answer:string}
- [x] Auth and validation enforced
- [x] Requests beyond ASK_RATE_LIMIT_MAX within the window get 429
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Contract tests might call ask without a token (user decision: auth required; see Q-07)

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add Ask the match endpoint

#### Completion Notes
2026-12-24 — Authenticated Ask verified for stored answers, refusals, validation, timeouts and both 429 cases. Migration rerun was clean.

---

## Phase P7: Web Client Core (M7)

**Phase ID:** P7
**Status:** Completed
**Dependencies/prerequisites:** P6 complete

### Objective
Mobile-first client with auth, live scoreboard, ball feed and robust reconnect.

### Expected Deliverables
- API and WS client library
- Auth screens and session state
- Match page with scoreboard and feed
- Loading, empty and error states

### Relevant Reference Files
- problem.md
- docs/architecture.md
- docs/references.md
- docs/testing.md
- docs/troubleshooting.md

### Phase Verification Commands
- `npm run build -w apps/web`
- `npm run lint`
- `npm run typecheck`
- `Manual test at 360 px width`

### Phase Acceptance Criteria
- [x] Scoreboard updates live without refresh
- [x] Reconnect shows no missed balls
- [x] Loading, empty and error states present

### Potential Blockers
- SSR vs client-only rendering for socket data

### Phase Completion Checklist
- [x] All tasks completed and verified
- [x] Regression tests passed
- [x] Build, lint and typecheck pass
- [x] Acceptance criteria reviewed
- [x] docs/progress.md updated
- [x] Phase summary delivered and user approval received

**Suggested phase commit:** `feat(web): add live match centre core`

### Task 7.1: API client, auth state and live-socket hook

Status: Completed
Dependencies: 6.4
Requirement Reference: problem.md — Web client; M3 reconnect

#### Objective
Typed fetch wrapper, session storage and a useMatchFeed hook handling reconnect.

#### Checklist
- [x] Typed API client with bearer token and error mapping
- [x] Auth context with token persistence
- [x] useMatchFeed(matchId): REST backfill, WS connect with since=lastSeq, exponential backoff reconnect, dedupe by seq
- [x] Connection status (live, reconnecting, offline)
- [x] Unit tests for the reducer and dedupe logic

#### Files to Create or Modify
- apps/web/src/lib/api.ts
- apps/web/src/lib/auth.tsx
- apps/web/src/lib/useMatchFeed.ts
- apps/web/src/lib/feedReducer.test.ts

#### Reference Files
- problem.md — problem.md — Web client; M3 reconnect
- docs/architecture.md — State management
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Keep state in a reducer keyed by seq; scoreboard derived using shared computeScoreboard.

#### Verification
`npm test -w apps/web`

#### Acceptance Criteria
- [x] Out-of-order or duplicate balls handled
- [x] Reconnect passes last seq
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Token storage choice (localStorage XSS risk), see ADR-004

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(web): add API client, auth state and live feed hook

#### Completion Notes
2026-12-24 — Feed reducer and contiguous reconnect cursor tests plus web typecheck passed.

### Task 7.2: App shell and auth screens

Status: Completed
Dependencies: 7.1
Requirement Reference: problem.md — M7; M1

#### Objective
Layout, navigation, signup and login screens.

#### Checklist
- [x] Mobile-first layout and design tokens
- [x] Signup and login forms with validation and error display
- [x] Match list page
- [x] Logout

#### Files to Create or Modify
- apps/web/src/app/(auth)/login/page.tsx
- apps/web/src/app/(auth)/signup/page.tsx
- apps/web/src/app/matches/page.tsx
- apps/web/src/components/*

#### Reference Files
- problem.md — problem.md — M7; M1
- docs/architecture.md — Frontend architecture
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Labelled inputs, visible focus, 44 px touch targets.

#### Verification
`npm run build -w apps/web; manual flow`

#### Acceptance Criteria
- [x] Signup then login then match list works against local API
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- CORS configuration

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(web): add app shell and auth screens

#### Completion Notes
2026-12-24 — Web build and 360 px Chromium signup, session restore, logout, login and match list passed against the isolated API.

### Task 7.3: Live scoreboard and ball-by-ball feed

Status: Completed
Dependencies: 7.2
Requirement Reference: problem.md — live scoreboard, ball-by-ball feed; M2

#### Objective
Render runs/wickets/overs/run rate and the live feed.

#### Checklist
- [x] Scoreboard component (score, overs, run rate, current batters/bowler)
- [x] Feed list with newest first and over separators
- [x] Skeleton loading, empty state, error with retry
- [x] Connection indicator

#### Files to Create or Modify
- apps/web/src/app/matches/[id]/page.tsx
- apps/web/src/components/Scoreboard.tsx
- apps/web/src/components/BallFeed.tsx

#### Reference Files
- problem.md — problem.md — live scoreboard, ball-by-ball feed; M2
- docs/architecture.md — Frontend architecture
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Avoid re-rendering the full list per ball; cap rendered items with windowing or limit.

#### Verification
`Manual: open demo match, watch updates; compare to API`

#### Acceptance Criteria
- [x] Displayed score equals API scoreboard after every ball
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Performance on low-end phones

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(web): add live scoreboard and ball feed

#### Completion Notes
2026-12-24 — Compared Chromium scores with the API on three successive deliveries and verified offline recovery from seq 161. Checked desktop and 360 px layouts.

### Task 7.4: Commentary in feed

Status: Completed
Dependencies: 7.3
Requirement Reference: problem.md — M6a on the client

#### Objective
Show AI commentary lines attached to balls as they arrive.

#### Checklist
- [x] Handle {type:'commentary'} events and match ballSeq to ball seq
- [x] Show placeholder until commentary arrives
- [x] Backfill commentary from the balls API

#### Files to Create or Modify
- apps/web/src/lib/feedReducer.ts
- apps/web/src/components/BallFeed.tsx

#### Reference Files
- problem.md — problem.md — M6a on the client
- docs/architecture.md — State management
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Commentary must never delay rendering of the ball itself.

#### Verification
`npm test -w apps/web; manual check`

#### Acceptance Criteria
- [x] Ball shows immediately; commentary fills in later
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- None

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(web): show AI commentary in ball feed

#### Completion Notes
2026-12-24 — Three reducer tests and Chromium checks passed for pending, live, restored and missed commentary.

---

## Phase P8: Web Engagement Features and Accessibility (M7)

**Phase ID:** P8
**Status:** Completed
**Dependencies/prerequisites:** P7 complete

### Objective
Predictions, leaderboard, chat and Ask the match UI, plus accessibility and responsive polish.

### Expected Deliverables
- Predictions UI
- Leaderboard UI
- Chat UI
- Ask UI
- Accessibility pass

### Relevant Reference Files
- problem.md
- docs/architecture.md
- docs/references.md
- docs/testing.md
- docs/troubleshooting.md

### Phase Verification Commands
- `npm run build -w apps/web`
- `npm run lint`
- `Manual keyboard and screen-reader checks`

### Phase Acceptance Criteria
- [x] All features usable on 360 px width
- [x] Keyboard-only operation
- [x] Live regions announce key events politely

### Potential Blockers
- Screen reader noise from per-ball announcements

### Phase Completion Checklist
- [x] All tasks completed and verified
- [x] Regression tests passed
- [x] Build, lint and typecheck pass
- [x] Acceptance criteria reviewed
- [x] docs/progress.md updated
- [ ] Phase summary delivered and user approval received

**Suggested phase commit:** `feat(web): add predictions, leaderboard, chat, ask and a11y`

### Task 8.1: Predictions UI

Status: Completed
Dependencies: 7.3
Requirement Reference: problem.md — M4; M7

#### Objective
Let fans predict the next over and see status.

#### Checklist
- [x] Bucket selector (3 options, radio group semantics)
- [x] Countdown/lock state from live over
- [x] Show my prediction and result points
- [x] Handle 401/409 errors with clear messages

#### Files to Create or Modify
- apps/web/src/components/PredictionPanel.tsx

#### Reference Files
- problem.md — problem.md — M4; M7
- docs/decisions.md — ADR-008
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Disable when locked; rely on server for truth.

#### Verification
`Manual flow`

#### Acceptance Criteria
- [x] Duplicate and locked states displayed correctly
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- None

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(web): add predictions panel

#### Completion Notes
2026-12-24 — 360 px Chromium saved and restored a pick, showed the lock, received points and handled a simulated 409. Web typecheck passed.

### Task 8.2: Leaderboard UI

Status: Completed
Dependencies: 8.1
Requirement Reference: problem.md — live leaderboard

#### Objective
Show ranked fans updated live.

#### Checklist
- [x] Table with rank, name, points
- [x] Highlight current user
- [x] Loading and empty states
- [x] Live update on WS event

#### Files to Create or Modify
- apps/web/src/components/Leaderboard.tsx

#### Reference Files
- problem.md — problem.md — live leaderboard
- docs/architecture.md — Frontend architecture
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Use semantic table markup.

#### Verification
`Manual flow`

#### Acceptance Criteria
- [x] Updates after each over
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- None

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(web): add live leaderboard

#### Completion Notes
2026-12-24 — Chromium showed empty rankings, then live rank 1 for the current fan and the same entry after reload. Typecheck passed.

### Task 8.3: Chat UI

Status: Completed
Dependencies: 7.3
Requirement Reference: problem.md — M5; M7

#### Objective
Realtime chat panel with rate limit and moderation feedback.

#### Checklist
- [x] Message list (aria-live polite) and input
- [x] Handle 429 and 422 with inline messages
- [x] History load and auto-scroll behaviour
- [x] Render text only (no HTML)

#### Files to Create or Modify
- apps/web/src/components/ChatPanel.tsx

#### Reference Files
- problem.md — problem.md — M5; M7
- docs/architecture.md — Security considerations
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Do not trap focus; keep scroll position when user reads history.

#### Verification
`Manual flow`

#### Acceptance Criteria
- [x] Two browsers see each other's messages
- [x] 429 and 422 messages shown
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- None

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(web): add fan chat panel

#### Completion Notes
2026-12-24 — Two Chromium sessions verified live chat, history, plain text, 422 and 429 feedback and scroll retention. Four web tests and typecheck passed.

### Task 8.4: Ask the match UI

Status: Completed
Dependencies: 7.3
Requirement Reference: problem.md — M6b

#### Objective
Question box with answer display and suggested prompts.

#### Checklist
- [x] Input and submit with loading state
- [x] Answer region (aria-live)
- [x] Suggested questions
- [x] Error and refusal display

#### Files to Create or Modify
- apps/web/src/components/AskPanel.tsx

#### Reference Files
- problem.md — problem.md — M6b
- docs/architecture.md — Frontend architecture
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Show refusals as normal answers.

#### Verification
`Manual flow`

#### Acceptance Criteria
- [x] Answer displayed and announced
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- None

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(web): add Ask the match panel

#### Completion Notes
2026-12-24 — Chromium verified keyboard submission, suggested question, grounded answer, normal refusal and retry feedback. Web typecheck passed.

### Task 8.5: Accessibility and responsive pass

Status: Completed
Dependencies: 8.1, 8.2, 8.3, 8.4
Requirement Reference: problem.md — M7 keyboard and screen-reader basics

#### Objective
Audit and fix accessibility and layout issues.

#### Checklist
- [x] Keyboard tab order and visible focus
- [x] Landmarks, headings, labels
- [x] Colour contrast check
- [x] Reduced-motion respect
- [x] Responsive layouts at 360, 768 and 1280 px
- [x] Run an automated accessibility audit (e.g. Lighthouse or axe) and record results

#### Files to Create or Modify
- apps/web/src/**/*

#### Reference Files
- problem.md — problem.md — M7 keyboard and screen-reader basics
- docs/testing.md — Manual testing
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Throttle live-region announcements to wickets and over summaries, not every ball.

#### Verification
`Lighthouse accessibility audit; manual keyboard walk-through`

#### Acceptance Criteria
- [x] No critical audit violations
- [x] Entire flow keyboard-operable
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- None

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
fix(web): accessibility and responsive improvements

#### Completion Notes
2026-12-24 — Keyboard flow, virtual screen reader checks and axe passed across 17 panel and viewport combinations. Native screen reader testing remains outstanding.

---

## Phase P9: Horizontal Scale with Redis (G1)

**Phase ID:** P9
**Status:** Completed
**Dependencies/prerequisites:** P0–P8 (all mandatory work) complete and verified

### Objective
Run two API instances with fan-out through Redis pub/sub and single-leader background jobs.

### Expected Deliverables
- Redis event bus
- Leader election
- Redis rate limiter
- Two-instance test

### Relevant Reference Files
- problem.md
- docs/architecture.md
- docs/references.md
- docs/testing.md
- docs/troubleshooting.md

### Phase Verification Commands
- `docker compose -f docker-compose.scale.yml up --build -d` with `SCALE_JWT_SECRET` set
- `npm run loadtest:ws -- --url ws://127.0.0.1:4080 --clients 50 --expected-backends 2`

### Phase Acceptance Criteria
- [x] A ball produced on instance A reaches clients on instance B within 1 s
- [x] Exactly one simulator and one scorer active

### Potential Blockers
- Duplicate jobs on both instances

### Phase Completion Checklist
- [x] All tasks completed and verified
- [x] Regression tests passed
- [x] Build, lint and typecheck pass
- [x] Acceptance criteria reviewed
- [x] docs/progress.md updated
- [x] User approval received to start Phase 10

**Suggested phase commit:** `feat(api): scale WebSocket hub across instances with Redis`

### Task 9.1: Redis pub/sub event bus

Status: Completed
Dependencies: 3.3
Requirement Reference: problem.md — G1

#### Objective
Implement the event bus interface over Redis, selected by REDIS_URL.

#### Checklist
- [x] Publish committed balls and other events to a channel per match
- [x] Each instance subscribes and fans out to local sockets
- [x] Fallback to in-memory when REDIS_URL unset
- [x] Reconnect handling

#### Files to Create or Modify
- `apps/api/src/events/{bus,redisBus}.ts` and `apps/api/src/app.ts`
- `apps/api/src/modules/{realtime,chat,commentary}/` publisher and subscriber wiring
- `apps/api/test/{redisBus,commentary}.test.ts`

#### Reference Files
- problem.md — problem.md — G1
- docs/decisions.md — ADR-013
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Persist before publish; replay always reads from Postgres so lost pub/sub messages are recoverable by gap detection.

#### Verification
Run with local PostgreSQL and Redis. Set `TEST_DATABASE_URL` or `DATABASE_URL` for PostgreSQL, then run `TEST_REDIS_URL=redis://127.0.0.1:6379 npm test -w apps/api -- redisBus`.

#### Acceptance Criteria
- [x] Cross-instance delivery verified
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Redis availability in test environment

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add Redis pub/sub event bus

#### Completion Notes
2026-12-25 — Two API listeners against Redis 7 and PostgreSQL 16 exchanged balls, chat, commentary and leaderboard events. Cutting one API’s Redis connection closed its WebSockets with 1013. After resubscribing, a client replayed the missed ball from PostgreSQL and continued with the next live sequence. All 79 tests passed. Worker leadership, the shared limiter and the two-instance load test remain pending.

### Task 9.2: Leader election for background jobs

Status: Completed
Dependencies: 9.1
Requirement Reference: problem.md — G1

#### Objective
Ensure only one instance runs the simulator, scorer and commentary workers.

#### Checklist
- [x] Postgres advisory lock based leadership
- [x] Leader loop with takeover on failure
- [x] Gate simulator, scorer and commentary workers. The summary worker is added in 10.1.

#### Files to Create or Modify
- apps/api/src/leader.ts
- apps/api/test/leader.test.ts

#### Reference Files
- problem.md — problem.md — G1
- docs/decisions.md — ADR-013
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Idempotent jobs are the safety net against brief double leadership.

#### Verification
`TEST_REDIS_URL=redis://127.0.0.1:6379 npm test -w apps/api -- leader` (also set the PostgreSQL test URL).

#### Acceptance Criteria
- [x] Terminating the leader’s PostgreSQL session results in takeover without seq gaps or duplicates
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Pooled connections and advisory locks need a dedicated connection

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add leader election for background jobs

#### Completion Notes
2026-12-25 — Forced loss of the PostgreSQL advisory-lock session moved simulation to the second API. Both WebSocket clients received the complete sequence, and every ball retained one stored commentary row. Targeted Redis, simulator, runner and scorer regression tests passed.

### Task 9.3: Redis-backed rate limiter

Status: Completed
Dependencies: 9.1, 5.2
Requirement Reference: problem.md — G1; M5

#### Objective
Use a Redis store for the chat limit so it is correct across instances.

#### Checklist
- [x] RedisRateLimitStore implementing the interface
- [x] Atomic Lua sliding window using a Redis sorted set
- [x] Tests

#### Files to Create or Modify
- apps/api/src/modules/ratelimit/redisStore.ts

#### Reference Files
- problem.md — problem.md — G1; M5
- docs/decisions.md — ADR-009
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Keep in-memory fallback.

#### Verification
`TEST_REDIS_URL=redis://127.0.0.1:6379 npm test -w apps/api -- ratelimit redisBus` (also set the PostgreSQL test URL).

#### Acceptance Criteria
- [x] 5 per 10 s holds across two instances
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- None

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(api): add Redis rate limit store

#### Completion Notes
2026-12-25 — Concurrent chat requests across two APIs shared the five-attempt window, including blocked attempts. Redis-backed Ask limits, per-key isolation, slot expiration, and 503 behavior during a Redis interruption passed.

### Task 9.4: Two-instance verification

Status: Completed
Dependencies: 9.2, 9.3
Requirement Reference: problem.md — G1

#### Objective
Prove scale-out works end to end.

#### Checklist
- [x] docker-compose.scale.yml with two API instances and a load balancer
- [x] Run ws latency script spreading clients across instances
- [x] Record results in docs/testing.md

#### Files to Create or Modify
- `docker-compose.scale.yml`, `docker/scale.Dockerfile` and `docker/scale-haproxy.cfg`
- `scripts/loadtest-ws.mjs` and `docs/testing.md`

#### Reference Files
- problem.md — problem.md — G1
- docs/testing.md — Realtime
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
WebSocket load balancing needs connection-level (not sticky-required) routing since state is in Postgres/Redis.

#### Verification
`npm run loadtest:ws -- --url ws://127.0.0.1:4080 --clients 50 --expected-backends 2`

#### Acceptance Criteria
- [x] All clients receive all balls within 1 s across both instances
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Local load balancer configuration

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
test: verify two-instance scale-out

#### Completion Notes
2026-12-25 — HAProxy sent 25 of 50 WebSockets to each API. All 440 measured live deliveries reached clients within 61 ms. Five reconnects preserved sequence order. A separate SIGKILL test verified leadership takeover and ordered delivery after reconnect. All 82 tests, formatting, lint, typecheck and the web and Compose image builds passed.

---

## Phase P10: AI Innings Summary (G2)

**Phase ID:** P10
**Status:** Completed
**Dependencies/prerequisites:** P0–P8 complete (mandatory first); P9 complete or explicitly deferred

### Objective
When an innings ends, generate and publish a grounded summary with exactly 3 highlights.

### Expected Deliverables
- innings_summaries table
- Summary worker
- Endpoint, WS event and UI card

### Relevant Reference Files
- problem.md
- docs/architecture.md
- docs/references.md
- docs/testing.md
- docs/troubleshooting.md

### Phase Verification Commands
- `npm test -w apps/api -- summary`

### Phase Acceptance Criteria
- [x] Summary has 3 highlights and facts match stored data
- [x] Failure falls back to template highlights

### Potential Blockers
- LLM hallucinated numbers

### Phase Completion Checklist
- [x] All tasks completed and verified
- [x] Regression tests passed
- [x] Build, lint and typecheck pass
- [x] Acceptance criteria reviewed
- [x] docs/progress.md updated
- [x] User approval received to start Phase 11

**Suggested phase commit:** `feat: add AI innings summary`

### Task 10.1: Innings summary generation, API and UI

Status: Completed
Dependencies: 6.2, 8.5
Requirement Reference: problem.md — G2

#### Objective
Create 3 highlights per innings from computed stats, publish and display them.

#### Checklist
- [x] Migration innings_summaries(match_id, cycle, innings, highlights jsonb)
- [x] Detect innings end and gather stats (top scorer, best bowler, key over)
- [x] LLM phrasing with number verification and template fallback
- [x] GET /api/matches/:id/summaries and WS {type:'summary'}
- [x] Summary card in the web UI

#### Files to Create or Modify
- apps/api/migrations/007_summaries.sql
- apps/api/src/modules/summary/{worker,repo,routes,highlights}.ts and app.ts
- apps/api/test/summary.test.ts
- apps/web/src/components/InningsSummary.tsx and the match feed

#### Reference Files
- problem.md — problem.md — G2
- docs/decisions.md — ADR-012
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Reuse verification logic from Ask the match. Idempotent per innings.

#### Verification
`npm test -w apps/api -- summary; manual check`

#### Acceptance Criteria
- [x] Exactly 3 highlights
- [x] Numbers match stats
- [x] Generated once per innings
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- None

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat: add AI innings summary

#### Completion Notes
2026-12-25 — Completed innings produce exactly three highlights stored by match, cycle and innings. Fake model responses and template fallback were verified, together with WebSocket delivery, HTTP history and browser reload. All 86 tests passed, plus formatting, lint, typecheck and the web build. Chromium verified live highlighting at 360 px and restoration at 1280 px.

---

## Phase P11: PWA with Offline Scorecard (Bonus)

**Phase ID:** P11
**Status:** Completed
**Dependencies/prerequisites:** P0–P8 (all mandatory work) complete and verified

### Objective
Installable PWA that shows the last known scorecard when offline.

### Expected Deliverables
- Web manifest and icons
- Service worker
- Offline scorecard cache

### Relevant Reference Files
- problem.md
- docs/architecture.md
- docs/references.md
- docs/testing.md
- docs/troubleshooting.md

### Phase Verification Commands
- Chromium installability checks and native prompt
- Chromium offline navigation and reload with the local production web origin stopped

### Phase Acceptance Criteria
- [x] App installable
- [x] Offline load shows last cached scoreboard and recent balls with a clear offline banner

### Potential Blockers
- Service worker tooling compatibility with the Next.js version

### Phase Completion Checklist
- [x] All tasks completed and verified
- [x] Regression tests passed
- [x] Build, lint and typecheck pass
- [x] Acceptance criteria reviewed
- [x] docs/progress.md updated
- [ ] User approval received to start Phase 12

**Suggested phase commit:** `feat(web): add PWA with offline scorecard`

### Task 11.1: Manifest, service worker and installability

Status: Completed
Dependencies: 8.5
Requirement Reference: problem.md — Bonus PWA

#### Objective
Make the app installable and cache the app shell.

#### Checklist
- [x] Manifest and icons
- [x] Service worker registration (tooling chosen via ADR)
- [x] App shell caching strategy

#### Files to Create or Modify
- apps/web/public/manifest.webmanifest
- apps/web/public/icons/*
- apps/web/public/sw.js, apps/web/public/offline.html and apps/web/src/components/PwaInstall.tsx

#### Reference Files
- problem.md — problem.md — Bonus PWA
- docs/references.md — PWA
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Never cache API write calls or WebSocket traffic.

#### Verification
Chromium DevTools installability checks, native prompt, installation and offline app shell

#### Acceptance Criteria
- [x] Install prompt available
- [x] Shell loads offline
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Tooling compatibility

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(web): add PWA manifest and service worker

#### Completion Notes
2026-12-25 — The production build registered the native worker, loaded cached documents and fallback offline, and passed Chromium installability with a native prompt and successful install. See ADR-026 for tooling.

### Task 11.2: Offline scorecard cache

Status: Completed
Dependencies: 11.1
Requirement Reference: problem.md — Bonus offline scorecard

#### Objective
Persist latest scoreboard and balls and render them offline.

#### Checklist
- [x] Store latest state in IndexedDB or localStorage on each update
- [x] Offline banner and read-only scorecard
- [x] Resync via since=lastSeq on reconnect

#### Files to Create or Modify
- apps/web/src/lib/offlineStore.ts
- apps/web/src/components/OfflineBanner.tsx

#### Reference Files
- problem.md — problem.md — Bonus offline scorecard
- docs/architecture.md — State management
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Bound storage size (e.g. last 200 balls).

#### Verification
`npm test -w apps/web` and Chromium offline reload followed by WebSocket catch-up

#### Acceptance Criteria
- [x] Offline shows last scoreboard
- [x] Online resumes without gaps
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Storage quotas

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
feat(web): cache scorecard for offline use

#### Completion Notes
2026-12-25 — Chromium reloaded a cached mobile scorecard with the web origin stopped. The snapshot retained 200 deliveries and exact totals for both innings. The WebSocket resumed from seq 210, delivered seq 211–213 in order, and matched the live API score. All 88 tests, formatting, lint, typecheck and web build passed.

---

## Phase P12: Testing, Optimisation and Security Review

**Phase ID:** P12
**Status:** Completed
**Dependencies/prerequisites:** P0–P8 complete; P9–P11 complete or explicitly deferred with user approval

### Objective
Consolidate contract, unit and load tests and review security before deployment.

### Expected Deliverables
- Contract test suite
- Load test results
- Security review report in docs/testing.md
- Lint/type/test gates green

### Relevant Reference Files
- problem.md
- docs/architecture.md
- docs/references.md
- docs/testing.md
- docs/troubleshooting.md

### Phase Verification Commands
- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run test:contract`
- `npm run loadtest:ws`

### Phase Acceptance Criteria
- [x] Every mandatory requirement has a passing test
- [x] No high-severity findings open

### Potential Blockers
- Hidden contract details differing from assumptions

### Phase Completion Checklist
- [x] All tasks completed and verified
- [x] Regression tests passed
- [x] Build, lint and typecheck pass
- [x] Acceptance criteria reviewed
- [x] docs/progress.md updated
- [ ] User approval received to start Phase 13

**Suggested phase commit:** `test: consolidate contract tests and complete security review`

### Task 12.1: Contract test suite

Status: Completed
Dependencies: 8.5
Requirement Reference: problem.md — Required contract; Engineering 15 pts

#### Objective
A single suite hitting a running instance over HTTP/WS covering every contract line.

#### Checklist
- [x] health, signup, login, matches, balls since
- [x] WS ball type and increasing seq
- [x] predictions, leaderboard, chat, ask, simulate role checks
- [x] Configurable BASE_URL so it can run against the live link

#### Files to Create or Modify
- tests/contract/api.test.ts, tests/contract/vitest.config.ts, package.json

#### Reference Files
- problem.md — problem.md — Required contract; Engineering 15 pts
- docs/testing.md — Requirement-to-test mapping
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Run against a migrated local API with a seeded admin and running demo. Run against the deployed API in task 13.4.

#### Verification
`BASE_URL=http://localhost:4000 npm run test:contract`

#### Acceptance Criteria
- [x] All contract tests pass
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- None

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
test: add black-box contract test suite

#### Completion Notes
2026-12-26 — All five black-box tests passed with PostgreSQL and Redis. Signup and login run in suite setup. Set the contract admin credentials in the test environment. Hosted verification remains for 13.4.

### Task 12.2: Performance and load verification

Status: Completed
Dependencies: 12.1
Requirement Reference: problem.md — Realtime 20 pts

#### Objective
Measure and optimise the delivery path.

#### Checklist
- [x] Run 50+ client script, record p50/p99
- [x] Profile DB write and broadcast path
- [x] Tune pool size, indexes and JSON serialisation if needed

#### Files to Create or Modify
- docs/testing.md

#### Reference Files
- problem.md — problem.md — Realtime 20 pts
- docs/testing.md — Realtime
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Optimise only measured bottlenecks.

#### Verification
`npm run loadtest:ws`

#### Acceptance Criteria
- [x] p100 < 1000 ms with 50 clients
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Network variance

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
perf: tune realtime delivery path

#### Completion Notes
2026-12-26 — 50 local clients, 440 live samples, five reconnects, p50/p99/max of 9/35/36 ms with Redis. A separate instrumented run timed ball writes and 50-client broadcast. No tuning was warranted. See docs/testing.md.

### Task 12.3: Security review

Status: Completed
Dependencies: 12.1
Requirement Reference: problem.md — Auth and roles 10 pts

#### Objective
Review against common web risks and fix findings.

#### Checklist
- [x] Checklist: authz on every route, input validation, SQL injection, XSS, CORS, secrets, rate limits, dependency audit (npm audit)
- [x] Prompt-injection review for chat, ask and summary
- [x] WS origin and payload size limits

#### Files to Create or Modify
- docs/testing.md — Security testing
- docs/troubleshooting.md
- apps/api/src/config.ts, apps/api/test/config.test.ts, apps/api/test/ws.connect.test.ts

#### Reference Files
- problem.md — problem.md — Auth and roles 10 pts
- docs/architecture.md — Security considerations
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Record findings and fixes; do not disable validations.

#### Verification
`npm audit` and `npm test` with PostgreSQL and Redis

#### Acceptance Criteria
- [x] No open high-severity items
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- None

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
fix: address security review findings

#### Completion Notes
2026-12-26 — Reviewed authorization, inputs, SQL, rendering, CORS, secrets, rate limits, AI prompts and the WebSocket boundary. Fixed production acceptance of the example JWT secret. Verified payload limit and config in the regression suite. The audit returned zero advisories. Proxy configuration remains in 13.1.

---

## Phase P13: Deployment and Final Documentation

**Phase ID:** P13
**Status:** In progress
**Dependencies/prerequisites:** P12 complete

### Objective
Deploy web on Vercel and the API plus Postgres/Redis on a WebSocket-capable host, and finalise docs.

### Expected Deliverables
- API Dockerfile
- Provisioned managed Postgres (and Redis)
- Vercel deployment
- Live link smoke test
- Final docs

### Relevant Reference Files
- problem.md
- docs/architecture.md
- docs/references.md
- docs/testing.md
- docs/troubleshooting.md

### Phase Verification Commands
- `BASE_URL=<live> npm run test:contract`
- `npm run loadtest:ws -- --url wss://<live>`

### Phase Acceptance Criteria
- [ ] Live link serves the web app and a running demo match
- [ ] Contract tests and 50-client test pass against live

### Potential Blockers
- Free-tier sleeping, WS idle timeouts, cold starts

### Phase Completion Checklist
- [ ] All tasks completed and verified
- [ ] Regression tests passed
- [ ] Build, lint and typecheck pass
- [ ] Acceptance criteria reviewed
- [ ] docs/progress.md updated
- [ ] Phase summary delivered and user approval received

**Suggested phase commit:** `chore: deploy and finalise documentation`

### Task 13.1: API Dockerfile and production configuration

Status: Completed
Dependencies: 12.3
Requirement Reference: problem.md — live link

#### Objective
Containerise the API for a WebSocket-capable host.

#### Checklist
- [x] Multi-stage Dockerfile
- [x] Run migrations on start or release step
- [x] Health check and graceful shutdown
- [x] Production env documentation
- [x] Add Fastify `trustProxy` configuration and verify the login limiter with a trusted proxy locally (TS-P10). Confirm the Render proxy chain in 13.2.
- [x] Reject the placeholder `JWT_SECRET` from `.env.example` in production (verified in 12.3)

#### Files to Create or Modify
- apps/api/Dockerfile (planned)
- .dockerignore (planned)
- docs/architecture.md — Deployment architecture (planned)

#### Reference Files
- problem.md — problem.md — live link
- docs/architecture.md — Deployment architecture
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Non-root user, no secrets in image.

#### Verification
Build from the repository root. Run the migration release command, start the API container, check health, run the contract suite, and verify graceful shutdown.

#### Acceptance Criteria
- [x] Container runs and passes health
- [x] Relevant tests passed.
- [x] No unresolved blocking errors.

#### Potential Blockers
- Image size and build time

#### Completion Checklist
- [x] Implementation completed.
- [x] Verification completed.
- [x] Documentation updated.
- [x] progress.md updated.

Suggested commit:
chore(api): add production Dockerfile

#### Completion Notes
2026-12-26 — Docker build passed with the tracked lockfile. The unprivileged container applied and reran migrations, became healthy on a custom port, passed five API contract tests with PostgreSQL and Redis, and exited cleanly on SIGTERM. All 92 workspace tests, formatting, lint and typecheck passed.

### Task 13.2: Provision backend host, Postgres and Redis

Status: Blocked
Dependencies: 13.1
Requirement Reference: problem.md — live link; G1

#### Objective
Deploy the API container with Postgres and Redis on Render (ADR-020), keeping the app portable.

#### Checklist
- [x] Confirm Render plan/cost for an always-on instance with the user (Q-06) before provisioning. Approved one Starter API with Basic PostgreSQL and Starter Key Value, estimated at US$23/month before storage and usage.
- [ ] Set env vars and secrets via provider
- [ ] Deploy, run migrations, confirm simulator running
- [ ] Ensure always-on instance (no sleeping) and persistent WebSocket connections
- [ ] Confirm the host proxy address chain, configure `TRUST_PROXY` and verify client IPs reach the login limiter
- [ ] Verify no Render-specific code was introduced (portability check: same Docker image runs locally with env vars only)

#### Files to Create or Modify
- docs/architecture.md — Deployment architecture (planned)
- README.md (planned)

#### Reference Files
- problem.md — problem.md — live link; G1
- docs/decisions.md — ADR-014, ADR-020
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Confirm WebSocket idle timeout and keepalive pings.

#### Verification
`curl https://<api>/api/health; wscat to /ws`

#### Acceptance Criteria
- [ ] Health ok, demo ball every 3 s
- [ ] Relevant tests passed.
- [ ] No unresolved blocking errors.

#### Potential Blockers
- Authenticated access to the Render workspace is required.
- Provider free-tier limits

#### Completion Checklist
- [ ] Implementation completed.
- [ ] Verification completed.
- [ ] Documentation updated.
- [ ] progress.md updated.

Suggested commit:
chore: deploy API

### Task 13.3: Deploy web to Vercel

Status: Pending
Dependencies: 13.2
Requirement Reference: problem.md — live link

#### Objective
Deploy the Next.js client pointing to the deployed API.

#### Checklist
- [ ] Set NEXT_PUBLIC_API_URL / NEXT_PUBLIC_WS_URL (wss)
- [ ] Set CORS origin on API
- [ ] Verify end to end in a mobile browser

#### Files to Create or Modify
- README.md (planned)
- docs/architecture.md (planned)

#### Reference Files
- problem.md — problem.md — live link
- docs/references.md — Vercel
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Mixed-content: use https and wss.

#### Verification
`Manual run-through on phone`

#### Acceptance Criteria
- [ ] Full user journey works on the live URL
- [ ] Relevant tests passed.
- [ ] No unresolved blocking errors.

#### Potential Blockers
- CORS and WS origin misconfiguration

#### Completion Checklist
- [ ] Implementation completed.
- [ ] Verification completed.
- [ ] Documentation updated.
- [ ] progress.md updated.

Suggested commit:
chore(web): configure production deployment

### Task 13.4: Live smoke and acceptance tests

Status: Pending
Dependencies: 13.3
Requirement Reference: problem.md — Evaluation checklist

#### Objective
Run contract and load tests against the live link and fix issues.

#### Checklist
- [ ] Contract suite against live
- [ ] 50-client test against live
- [ ] Record results and update docs

#### Files to Create or Modify
- docs/testing.md (planned)
- docs/progress.md (planned)

#### Reference Files
- problem.md — problem.md — Evaluation checklist
- docs/testing.md
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Fix only verified failures.

#### Verification
`BASE_URL=<live> npm run test:contract; npm run loadtest:ws -- --url wss://<live>`

#### Acceptance Criteria
- [ ] All pass against live
- [ ] Relevant tests passed.
- [ ] No unresolved blocking errors.

#### Potential Blockers
- Network latency

#### Completion Checklist
- [ ] Implementation completed.
- [ ] Verification completed.
- [ ] Documentation updated.
- [ ] progress.md updated.

Suggested commit:
test: verify live deployment

### Task 13.5: Final documentation review

Status: Pending
Dependencies: 13.4
Requirement Reference: problem.md — Engineering: docs

#### Objective
Make all docs reflect the real final state.

#### Checklist
- [ ] README tested-commands section confirmed
- [ ] Update plan, architecture, decisions, troubleshooting
- [ ] Final traceability table with results

#### Files to Create or Modify
- README.md (planned)
- docs/* (planned)

#### Reference Files
- problem.md — problem.md — Engineering: docs
- docs/progress.md
- docs/testing.md — relevant test strategy
- docs/troubleshooting.md — known and potential issues

#### Implementation Guidelines
Docs must describe what exists.

#### Verification
`Link and path check`

#### Acceptance Criteria
- [ ] No stale or contradictory statements
- [ ] Relevant tests passed.
- [ ] No unresolved blocking errors.

#### Potential Blockers
- None

#### Completion Checklist
- [ ] Implementation completed.
- [ ] Verification completed.
- [ ] Documentation updated.
- [ ] progress.md updated.

Suggested commit:
docs: finalise project documentation

