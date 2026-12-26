# References Index

Official documentation links below are the canonical project sites; **confirm versions and details at implementation time** and record installed versions here once Phase 0 pins them (installed versions below).

## Problem Area to Reference Map
| Problem Area | Reference |
|---|---|
| Project requirements | [problem.md](../problem.md) |
| Project scope and traceability | [plan.md](plan.md) |
| Current implementation task | [implementation_plan.md](implementation_plan.md) |
| System design | [architecture.md](architecture.md) |
| Previous work and next step | [progress.md](progress.md) |
| Technical decisions | [decisions.md](decisions.md) |
| Known errors | [troubleshooting.md](troubleshooting.md) |
| Testing requirements | [testing.md](testing.md) |
| Agent workflow | [../AGENTS.md](../AGENTS.md) |

## Phase to Reference Map
| Phase | Primary references |
|---|---|
| P0 | Node, npm workspaces, Fastify, Next.js, Docker, Vitest |
| P1 | Fastify, bcryptjs, JWT library, zod, OWASP |
| P2 | node-postgres, PostgreSQL docs, architecture (data model) |
| P3 | `ws`, MDN WebSocket, architecture (replay) |
| P4 | PostgreSQL (constraints, transactions), ADR-008 |
| P5 | Groq docs, ADR-009 |
| P6 | Groq docs, ADR-011, ADR-012 |
| P7–P8 | Next.js, React, MDN, WAI-ARIA APG, WCAG |
| P9 | Redis, PostgreSQL advisory locks, ADR-013 |
| P10 | ADR-012 |
| P11 | Next.js PWA guide, web.dev install criteria, MDN Service Worker, ADR-026 |
| P12 | OWASP, Vitest, k6 (optional) |
| P13 | Docker, Vercel, Render docs |

## External Documentation (official)
| Tech | URL |
|---|---|
| Node.js | https://nodejs.org/docs/latest/api/ |
| TypeScript | https://www.typescriptlang.org/docs/ |
| Fastify | https://fastify.dev/docs/latest/ |
| ws (WebSocket library) | https://github.com/websockets/ws |
| MDN WebSocket API | https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API |
| Next.js | https://nextjs.org/docs |
| React | https://react.dev |
| PostgreSQL | https://www.postgresql.org/docs/ |
| node-postgres | https://node-postgres.com |
| Redis | https://redis.io/docs/ |
| Groq API | https://console.groq.com/docs |
| Groq chat gateway | [API](https://console.groq.com/docs/api-reference), [models](https://console.groq.com/docs/models), [limits](https://console.groq.com/docs/rate-limits) reviewed 2026-12-24 |
| Zod | https://zod.dev |
| Vitest | https://vitest.dev |
| Docker | https://docs.docker.com |
| Vercel | https://vercel.com/docs |
| Render (backend host, ADR-020) | https://render.com/docs |
| MDN Service Workers | https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API |
| web.dev PWA | https://web.dev/learn/pwa |
| Chromium installability | https://web.dev/articles/install-criteria |
| Next.js PWA guide | https://nextjs.org/docs/app/guides/progressive-web-apps |
| WAI-ARIA Authoring Practices | https://www.w3.org/WAI/ARIA/apg/ |
| WCAG quick reference | https://www.w3.org/WAI/WCAG22/quickref/ |
| OWASP Top 10 | https://owasp.org/www-project-top-ten/ |
| Grafana k6 (optional load tool) | https://grafana.com/docs/k6/latest/ |

Auth libraries: [bcryptjs](https://github.com/dcodeIO/bcrypt.js), [@fastify/jwt](https://github.com/fastify/fastify-jwt), [@fastify/cors](https://github.com/fastify/fastify-cors). The PWA uses the native Service Worker API (ADR-026). Backend host: Render (confirmed).

## Installed Versions (pinned by package-lock.json, 2026-12-21)
Node v24.22.2 (engines `>=20`), npm 11.19.1, TypeScript 6.0.3, ESLint 10.17.0, typescript-eslint 8.76.0, Prettier 3.10.3, Vitest 5.1.2, Fastify 5.12.10, ws 8.23.4 and @types/ws 8.18.2 (added 2026-12-23), tsx 4.23.16, zod 4.6.7, pg 8.23.1, bcryptjs 3.0.3, @fastify/jwt 10.2.10, @fastify/cors 11.4.3, Next.js 16.5.3, React 19.3.1. Docker images: `postgres:16-alpine`, `redis:7-alpine`.

## Internal Source Files
Files marked **(exists)** are in the repo as of the end of Phase 8; all others are **planned**.

| File | Responsibility |
|---|---|
| `apps/api/src/app.ts` (exists) | App factory |
| `apps/api/src/server.ts` (exists) | Entrypoint; loads `.env`, validated config |
| `apps/api/src/config.ts` (exists) | zod env config |
| `apps/api/src/db/pool.ts`, `db/migrate.ts` (exists) | pg pool; SQL migration runner |
| `apps/api/test/helpers/db.ts` (exists) | Isolated test schema helper |
| `apps/web/src/lib/config.ts` (exists) | Public API/WS URLs |
| `apps/web/src/lib/{api,auth,feedReducer,useMatchFeed}.*` (exists) | HTTP, sessions, ordered feed and reconnect |
| `apps/web/src/app/*`, `apps/web/src/components/*` (exists) | App shell, auth screens, matches, scoreboard and feed |
| `apps/web/src/components/{PredictionPanel,Leaderboard,ChatPanel,AskPanel}.tsx`, `apps/web/src/lib/chat.ts` (exists) | Engagement views and message deduplication |
| `apps/api/src/modules/auth/*`, `modules/users/*` (exists) | Signup, login, admin seed, `/api/me`, user repository |
| `apps/api/src/plugins/auth.ts`, `cors.ts`, `errors.ts` (exists) | Guards; CORS and security headers; error format |
| `apps/api/src/modules/simulator/engine.ts` (exists) | Pure ball generation |
| `apps/api/src/modules/simulator/runner.ts` (exists) | Timer, persistence, events |
| `apps/api/src/modules/balls/repo.ts` (exists) | Seq allocation, `listSince` |
| `packages/shared/src/scoreboard.ts` (exists) | Scoreboard calculator |
| `apps/api/src/modules/matches/routes.ts`, `simulator/routes.ts` (exists) | Public and admin match endpoints |
| `apps/api/src/events/bus.ts` (exists) | Local delivery events |
| `apps/api/src/events/redisBus.ts`, `apps/api/test/redisBus.test.ts` (exist) | Redis match event transport and two-listener recovery test |
| `apps/api/src/leader.ts`, `apps/api/test/leader.test.ts` (exist) | PostgreSQL session advisory-lock leadership and takeover |
| `apps/api/src/modules/ratelimit/redisStore.ts`, `apps/api/test/ratelimit.redis.test.ts` (exist) | Shared chat and Ask limits |
| `apps/api/Dockerfile`, `.dockerignore` (exist) | Production API image, migration command and build context allow-list |
| `docker-compose.scale.yml`, `docker/scale.Dockerfile`, `docker/scale-haproxy.cfg` (exist) | Local two-instance stack and leader-aware simulator routing |
| `apps/api/migrations/002_matches.sql`, `003_balls.sql` (exists) | Squads, seed, cursor and deliveries |
| `apps/api/src/modules/realtime/*` (exists) | Upgrade, hub, replay, fan-out |
| `packages/shared/src/events.ts` (exists) | WebSocket schemas |
| `tests/contract/api.test.ts`, `tests/contract/vitest.config.ts` (exist) | Black-box HTTP and WebSocket contract against a running API |
| `scripts/loadtest-ws.mjs` (exists) | Latency and reconnect verification |
| `apps/api/src/modules/predictions/*`, `004_predictions.sql` (exists) | Locking, scoring and leaderboard |
| `packages/shared/src/predictions.ts` (exists) | Run buckets and scoring |
| `apps/api/src/modules/chat/*`, `moderation/*`, `ratelimit/*`, `005_chat.sql` (exists) | Chat, moderation and limits |
| `apps/api/src/modules/llm/*` (exists) | Groq gateway and fake client |
| `apps/api/src/modules/commentary/*`, `006_commentary.sql` (exists) | Delivery commentary, fallback and recovery |
| `apps/api/src/modules/ask/*` (exists) | Intent routing, stats and verified answers |
| `apps/api/src/modules/summary/*`, `apps/api/migrations/007_summaries.sql`, `apps/api/test/summary.test.ts` (exist) | Completed innings detection, grounded generation and summary history |
| `apps/web/src/components/InningsSummary.tsx`, `apps/web/src/lib/summaries.ts` (exist) | Live highlights and HTTP history merge |
| `apps/web/public/manifest.webmanifest`, `apps/web/public/sw.js`, `apps/web/public/icons/` (exist) | Installable app and public shell cache |
| `apps/web/src/lib/offlineStore.ts`, `apps/web/src/components/OfflineBanner.tsx` (exist) | Bounded scorecard snapshots, offline view and replay cursor |

## Requirement to Implementation Reference
See the traceability table in [plan.md §12](plan.md) and task IDs in [implementation_plan.md](implementation_plan.md).
