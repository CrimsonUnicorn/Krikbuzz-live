# Progress Tracker

Resume point for any AI coding agent. Update after every task. Never mark a task Completed without successful verification.

## Current State
- **Stage:** Phase 0 complete and verified. **Stopped; awaiting user approval to start Phase 1.**
- **Current phase:** P0 complete (next: P1)
- **Current task:** None (next: 1.1 Users migration and repository)
- **Blockers:** None. Q-01..Q-05 resolved (ADR-016..ADR-020). Residual: Q-06 Render plan/cost for always-on (before 13.2); Q-07 ask-auth only if evidence tests call it anonymously.
- **Last Git commit:** f686606 "Initial commit" (docs and problem.md are uncommitted; do not commit unless asked).
- **Next recommended action:** User reviews the Phase 0 summary and approves Phase 1; then start task 1.1.

## Last Session Summary
2026-12-21 (session 3): Implemented Phase 0 (tasks 0.1–0.5): npm-workspaces monorepo with ESLint/Prettier/Vitest/TypeScript, Fastify API with `GET /api/health`, Next.js web skeleton, docker-compose (Postgres 16, Redis 7), zod config, `pg` pool and SQL migration runner with isolated test schemas. All verification passed. Nothing committed.

Session 2: 2026-12-21 (session 2): Recorded user answers Q-01..Q-05 plus priority/AI-isolation/atomicity/testing instructions. Updated plan.md, decisions.md (ADR-016..021, updated ADR-008/011/014/015), architecture.md (delivery counters, WS event table, status codes, Render, ask limits), implementation_plan.md (task checklists, dependencies), testing.md (mandatory test matrix), troubleshooting.md, references.md. No conflicts with problem.md found.

Session 1: 2026-12-21: Read problem.md, inspected repo (only problem.md and a stub README.md existed). Asked clarifying questions and recorded answers. Created all documentation files. No application code, dependencies or infrastructure created.

## Recently Created or Modified Files
Phase 0 (all uncommitted): `package.json`, `package-lock.json`, `tsconfig.base.json`, `eslint.config.js`, `.prettierrc`, `.prettierignore`, `.editorconfig`, `.gitignore`, `.env.example`, `docker-compose.yml`, `vitest.config.base.ts`; `packages/shared/{package.json,tsconfig.json,vitest.config.ts,src/index.ts}`; `apps/api/{package.json,tsconfig.json,vitest.config.ts,migrations/.gitkeep}`, `apps/api/src/{app,server,config}.ts`, `apps/api/src/{plugins/errors,routes/health,db/pool,db/migrate}.ts`, `apps/api/test/{health,config,db}.test.ts`, `apps/api/test/{setup.ts,helpers/db.ts,fixtures/migrations/*}`; `apps/web/{package.json,tsconfig.json,next.config.mjs,vitest.config.ts}`, `apps/web/src/app/{layout,page}.tsx`, `apps/web/src/app/globals.css`, `apps/web/src/lib/config.ts`. Docs updated: implementation_plan, progress, references, testing, troubleshooting, README.

## Test and Verification Results
2026-12-21, end of Phase 0 (all exit 0): `npm run lint`, `npm run typecheck`, `npm test` (api: 13 tests in 3 files pass; shared/web: no tests yet), `npm run build` (Next.js build ok), `npm run format:check`. Manual: `docker compose up -d` (postgres+redis healthy), `npm run db:migrate` twice (idempotent), `npm run dev:api` + `curl /api/health` → `{"status":"ok"}`, `npm run dev:web` renders the placeholder page. Server exits with a clear error when DATABASE_URL/JWT_SECRET are missing.

## Important Decisions
User-confirmed: Node+TypeScript (Fastify + ws), Postgres, Groq, Vercel + Render backend, scope M1–M7 + G1 + G2 + PWA bonus, adjacent-bucket scoring, seeded admin with simulate actions, T20 looping demo. Also confirmed 2026-12-21: 1-based overs with separate legal/total delivery counters; shared `/ws` with typed events (only `ball` has seq/replay); 409 for duplicate/locked predictions; ask requires auth + rate limit; mandatory (M1–M7) before G1/G2/bonus; AI never blocks ingestion; atomic prediction lock. See [decisions.md](decisions.md) ADR-001..021.

## Phase Status
| Phase | Name | Tasks | Completed | Status |
|---|---|---|---|---|
| P0 | Project Skeleton and Environment Setup | 5 | 5 | Completed (awaiting approval) |
| P1 | Authentication and Roles (M1) | 4 | 0 | Pending |
| P2 | Match Domain, Ball Model, Scoreboard and Simulator (M2) | 7 | 0 | Pending |
| P3 | Realtime WebSocket Hub (M3) | 4 | 0 | Pending |
| P4 | Predictions and Leaderboard (M4) | 4 | 0 | Pending |
| P5 | Fan Chat, Rate Limiting and AI Moderation (M5) | 5 | 0 | Pending |
| P6 | AI Commentary and Ask the Match (M6) | 4 | 0 | Pending |
| P7 | Web Client Core (M7) | 4 | 0 | Pending |
| P8 | Web Engagement Features and Accessibility (M7) | 5 | 0 | Pending |
| P9 | Horizontal Scale with Redis (G1) | 4 | 0 | Pending |
| P10 | AI Innings Summary (G2) | 1 | 0 | Pending |
| P11 | PWA with Offline Scorecard (Bonus) | 2 | 0 | Pending |
| P12 | Testing, Optimisation and Security Review | 3 | 0 | Pending |
| P13 | Deployment and Final Documentation | 5 | 0 | Pending |

## Task Status (all Pending; Completed = verified only)

| Phase | Task | Name | Depends on | Status |
|---|---|---|---|---|
| P0 | 0.1 | Initialise monorepo and tooling | None | Completed |
| P0 | 0.2 | API skeleton with health endpoint | 0.1 | Completed |
| P0 | 0.3 | Web skeleton | 0.1 | Completed |
| P0 | 0.4 | Local infrastructure and configuration | 0.2 | Completed |
| P0 | 0.5 | Database client and migration runner | 0.4 | Completed |
| P1 | 1.1 | Users migration and repository | 0.5 | Pending |
| P1 | 1.2 | Signup and login endpoints | 1.1 | Pending |
| P1 | 1.3 | Auth guard, role guard, /api/me and admin seeding | 1.2 | Pending |
| P1 | 1.4 | Auth hardening and error format | 1.3 | Pending |
| P2 | 2.1 | Shared domain types and scoreboard calculator | 0.1 | Pending |
| P2 | 2.2 | Match, team, player and ball migrations with demo seed | 0.5 | Pending |
| P2 | 2.3 | Ball repository with atomic sequencing | 2.2 | Pending |
| P2 | 2.4 | Ball generation engine | 2.1 | Pending |
| P2 | 2.5 | Simulator runner | 2.3, 2.4 | Pending |
| P2 | 2.6 | Matches and balls REST endpoints | 2.3 | Pending |
| P2 | 2.7 | Admin simulate endpoint | 1.3, 2.5 | Pending |
| P3 | 3.1 | WebSocket server and subscription registry | 2.5 | Pending |
| P3 | 3.2 | Replay-then-live protocol | 3.1 | Pending |
| P3 | 3.3 | Fan-out, heartbeat and backpressure | 3.2 | Pending |
| P3 | 3.4 | Realtime latency and reconnect verification | 3.3 | Pending |
| P4 | 4.1 | Predictions schema and pure scoring rules | 2.3 | Pending |
| P4 | 4.2 | Create prediction endpoint with window and lock | 4.1, 1.3 | Pending |
| P4 | 4.3 | Over-completion scorer | 4.2, 2.5 | Pending |
| P4 | 4.4 | Leaderboard endpoint and live updates | 4.3 | Pending |
| P5 | 5.1 | Chat persistence, endpoints and broadcast | 3.3, 1.3 | Pending |
| P5 | 5.2 | Rate limiter (5 per 10 s per fan) | 5.1 | Pending |
| P5 | 5.3 | LLM gateway (Groq) with test double | 0.4 | Pending |
| P5 | 5.4 | Moderation service and 422 integration | 5.2, 5.3 | Pending |
| P5 | 5.5 | Chat integration tests | 5.4 | Pending |
| P6 | 6.1 | Commentary pipeline | 5.3, 3.3 | Pending |
| P6 | 6.2 | Match statistics query catalog | 2.6 | Pending |
| P6 | 6.3 | Intent routing and grounded answer composition | 6.2, 5.3 | Pending |
| P6 | 6.4 | Ask endpoint | 6.3, 1.3 | Pending |
| P7 | 7.1 | API client, auth state and live-socket hook | 6.4 | Pending |
| P7 | 7.2 | App shell and auth screens | 7.1 | Pending |
| P7 | 7.3 | Live scoreboard and ball-by-ball feed | 7.2 | Pending |
| P7 | 7.4 | Commentary in feed | 7.3 | Pending |
| P8 | 8.1 | Predictions UI | 7.3 | Pending |
| P8 | 8.2 | Leaderboard UI | 8.1 | Pending |
| P8 | 8.3 | Chat UI | 7.3 | Pending |
| P8 | 8.4 | Ask the match UI | 7.3 | Pending |
| P8 | 8.5 | Accessibility and responsive pass | 8.1, 8.2, 8.3, 8.4 | Pending |
| P9 | 9.1 | Redis pub/sub event bus | 3.3 | Pending |
| P9 | 9.2 | Leader election for background jobs | 9.1 | Pending |
| P9 | 9.3 | Redis-backed rate limiter | 9.1, 5.2 | Pending |
| P9 | 9.4 | Two-instance verification | 9.2, 9.3 | Pending |
| P10 | 10.1 | Innings summary generation, API and UI | 6.2, 8.5 | Pending |
| P11 | 11.1 | Manifest, service worker and installability | 8.5 | Pending |
| P11 | 11.2 | Offline scorecard cache | 11.1 | Pending |
| P12 | 12.1 | Contract test suite | 8.5 | Pending |
| P12 | 12.2 | Performance and load verification | 12.1 | Pending |
| P12 | 12.3 | Security review | 12.1 | Pending |
| P13 | 13.1 | API Dockerfile and production configuration | 12.3 | Pending |
| P13 | 13.2 | Provision backend host, Postgres and Redis | 13.1 | Pending |
| P13 | 13.3 | Deploy web to Vercel | 13.2 | Pending |
| P13 | 13.4 | Live smoke and acceptance tests | 13.3 | Pending |
| P13 | 13.5 | Final documentation review | 13.4 | Pending |

## Completed Tasks
0.1, 0.2, 0.3, 0.4, 0.5 (Phase 0) — each verified; see Completion Notes in implementation_plan.md.

## Pending Tasks
Phases P1–P13 (52 tasks), starting with 1.1.
