# Krikbuzz Live

A real-time, mobile-first live cricket match centre with AI commentary, predictions, leaderboard, fan chat and "Ask the match". A ball simulator keeps a demo match (`demo`) permanently live.

> **Phase 8 complete.** The API provides authentication, a looping T20 simulator, scoreboards, ordered ball replay, admin controls, over predictions, a live leaderboard, fan chat, commentary and Ask the match. The web client provides signup, login, a match list, a live scoreboard and a ball feed with commentary. Fans can predict runs, follow the leaderboard, chat and ask questions. The API streams committed balls and replays missed deliveries over WebSocket. See [docs/progress.md](docs/progress.md).

## Objectives
- Every ball reaches every connected fan within 1 s; reconnecting clients replay missed balls in order.
- Sequenced ball storage and a scoreboard correct to the ball.
- Over predictions, live leaderboard, rate-limited and AI-moderated chat, grounded AI commentary and Q&A.
- Good-to-have: Redis scale-out (G1), AI innings summary (G2). Bonus: offline PWA scorecard.

## Technology Stack (planned)
TypeScript, Next.js (Vercel), Node.js + Fastify, `ws`, PostgreSQL, Redis (G1), Groq LLM, Vitest, Docker.

## Prerequisites
Node.js >= 20 (developed on 24), npm, Docker with Compose (for Postgres and Redis). Set GROQ_API_KEY and GROQ_MODEL in .env for AI moderation, commentary and question routing. Without credentials or during a provider failure, local rules alone screen chat and may miss subtle abuse.

## Installation (tested)
```bash
npm install
cp .env.example .env     # defaults work with docker-compose; JWT_SECRET must be >= 32 chars
docker compose up -d     # Postgres 16 + Redis 7
npm run db:migrate
```

## Environment Configuration
Every variable is documented in `.env.example` (validated by `apps/api/src/config.ts`). The API refuses to start without `DATABASE_URL` and a `JWT_SECRET` of at least 32 characters. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (8+ characters) before first start to create an admin. Never commit `.env`.

## Development Commands (tested)
```bash
npm run dev:api     # http://localhost:4000/api/health
npm run dev:web     # http://localhost:3000
npm run db:migrate
npm run format      # prettier (markdown/docs are excluded)
```

## Web client (tested locally)
Open `http://localhost:3000` to watch the demo, or visit `/matches` for the match list. Match viewing is public. Use `/signup` or `/login` for a persistent session. Use the match view buttons for Ball by ball, Predict, Leaderboard, Fan chat and Ask. On small screens Scorecard is a separate view. Chat history and rankings are public. Log in to send messages, predict or ask questions.

Development defaults to the API on localhost port 4000. For a production build set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_WS_URL` in the web build environment (or `apps/web/.env.local`). The API must allow the web origin in `CORS_ORIGINS`. Use HTTPS and WSS for hosted deployments.

## Demo match (tested)
Run migrations before starting the API. The simulator starts on listen and resumes from PostgreSQL.
```bash
curl localhost:4000/api/matches
curl 'localhost:4000/api/matches/demo/balls?since=0'
```
Use `GET /api/matches/demo` for the current score. An admin bearer token is required for `POST /api/matches/demo/simulate`. Actions are documented in [the API contracts](docs/architecture.md#api-contracts).

## Testing (tested)
```bash
npm run lint
npm run typecheck
npm test                 # API DB tests need `docker compose up -d`
npm test -w apps/api
npm test -w apps/web
npm run build
```
### Predictions and chat (tested locally)
Fans can post predictions for the next over and read their current picks. The public leaderboard covers the top 100 across cycles. Chat accepts up to 280 characters per message. A fan gets five attempts per match in ten seconds, including blocked messages. WebSocket clients should dispatch by `type` and advance their cursor only on balls.

```bash
npm test -w apps/api -- predictions leaderboard scorer
npm test -w apps/api -- chat ratelimit moderation llm
```

### Commentary and Ask (tested locally with fake model responses)
Each commentary frame references a ball by `ballSeq`. HTTP ball history includes `commentary` with `text` and `source` once saved. If Groq is unavailable, delivery templates and local question patterns work without credentials.

Send a bearer token and `{"question":"Who is the top scorer?"}` to `POST /api/matches/demo/ask`. The endpoint accepts up to 500 characters and defaults to 10 requests per user per minute. Unsupported questions receive a refusal in the same `{answer}` format.

```bash
npm test -w apps/api -- commentary ask stats
```

### Innings highlights (tested locally with fake model responses)

After a completed innings, the match feed shows three highlights covering the leading batter, leading bowler and highest-scoring over. The API stores each summary and sends it over WebSocket. Refreshing the page reloads completed summaries from `GET /api/matches/:id/summaries`. Without model credentials or when a completion fails validation, the API uses the same stored facts to fill templates.

```bash
npm test -w apps/api -- summary
```

### WebSocket verification (tested locally)
With the API running, use a second terminal.

```bash
npm test -w apps/api -- ws
npm run loadtest:ws -- --url ws://localhost:4000 --clients 50
```

The public, read-only endpoint is `ws://localhost:4000/ws?matchId=demo&since=0`. Reconnect with the last ball sequence received. Browser origins must appear in `CORS_ORIGINS`. The load test checks ordering, drops a random tenth of clients and verifies catch-up before measuring further live deliveries. Remote latency measurements require synchronized clocks.

### Redis match event bus (tested locally)
Set `REDIS_URL` to enable cross-instance WebSocket fan-out, PostgreSQL leader election and shared chat and Ask rate limits. Leaving it unset uses in-memory fan-out and rate limits with one simulator per API process.

With the local PostgreSQL and Redis services running, the scale integration tests verify Redis reconnect, leadership takeover and shared quotas. Use a dedicated Redis test service and set `TEST_REDIS_URL` to include these tests in a full run.

```bash
TEST_REDIS_URL=redis://127.0.0.1:6379 npm test -w apps/api -- redisBus leader ratelimit
```

### Two API instances behind HAProxy (tested locally)

The scale stack runs migrations, starts both APIs and binds the proxy to `127.0.0.1:4080`. PostgreSQL and Redis are private to the Compose network. The load test requires both APIs to serve WebSocket connections. Optional `SCALE_ADMIN_EMAIL` and `SCALE_ADMIN_PASSWORD` seed an admin for simulator controls through the proxy.

```bash
export SCALE_JWT_SECRET="$(openssl rand -hex 32)"
docker compose -f docker-compose.scale.yml up --build -d
curl --retry 15 --retry-connrefused --retry-delay 1 -fsS http://127.0.0.1:4080/api/health
npm run loadtest:ws -- --url ws://127.0.0.1:4080 --clients 50 --expected-backends 2
docker compose -f docker-compose.scale.yml down
```

### Black-box API contract (tested locally)

Start a migrated API with a seeded admin and a running demo. Export
`CONTRACT_ADMIN_EMAIL` and `CONTRACT_ADMIN_PASSWORD` for that admin, then run:

```bash
BASE_URL=http://localhost:4000 npm run test:contract
```

Use the API origin for `BASE_URL`. Each run creates a fan, submits a prediction
and chat message, and steps the demo once as admin. Hosted verification is
tracked in task 13.4.

## Installable app and offline scorecard (tested locally in Chromium)

Open a production build on HTTPS or localhost and choose **Install app** when the browser offers it. The installed app opens the demo scorecard. Visit a match online to save its score, then reopen the same match without a connection. The offline view shows the last known totals and recent deliveries, with a timestamp. Live updates resume from the last saved ball when the connection returns.

```bash
NEXT_PUBLIC_API_URL=http://localhost:4000 NEXT_PUBLIC_WS_URL=ws://localhost:4000 npm run build
npm run start -w apps/web
```

## Production API container (tested locally)

Build from the repository root. Use a gitignored `.env.api-docker` with
`DATABASE_URL`, a generated `JWT_SECRET`, and any optional values listed in
[the environment example](.env.example). For the commands below, use
`postgres` and `redis` as the service hostnames and set `PORT=4100`.

```bash
docker compose -p krikbuzz-live up -d --wait postgres redis
docker build -f apps/api/Dockerfile -t krikbuzz-api:local .
docker run --rm --network krikbuzz-live_default --env-file .env.api-docker \
  krikbuzz-api:local node --import tsx apps/api/src/db/migrate.ts
docker run --rm --network krikbuzz-live_default --env-file .env.api-docker \
  -p 127.0.0.1:4100:4100 krikbuzz-api:local
```

From another terminal, check `curl -fsS http://127.0.0.1:4100/api/health`.
Set `TRUST_PROXY` to the confirmed proxy IPs or CIDRs when running behind a
trusted proxy. A direct local container run can leave it blank.

## Hosted deployment (planned)

The API container, PostgreSQL and Redis-compatible Key Value will run on
Render. The Next.js frontend will run on Vercel. [Deployment architecture](docs/architecture.md#deployment-architecture)

See [the testing record](docs/testing.md#results-log) for verification results.

## Documentation Index
| Doc | Purpose |
|---|---|
| [problem.md](problem.md) | Requirements (source of truth) |
| [AGENTS.md](AGENTS.md) / [CLAUDE.md](CLAUDE.md) | AI agent workflow |
| [AI_USAGE_LOG.md](AI_USAGE_LOG.md) | Project owner decisions, development assistance, and in-app AI use |
| [docs/plan.md](docs/plan.md) | Scope, risks, traceability |
| [docs/implementation_plan.md](docs/implementation_plan.md) | Phases and tasks |
| [docs/architecture.md](docs/architecture.md) | Design, API, schema |
| [docs/progress.md](docs/progress.md) | Progress tracker |
| [docs/references.md](docs/references.md) | References index |
| [docs/decisions.md](docs/decisions.md) | ADRs |
| [docs/troubleshooting.md](docs/troubleshooting.md) | Known issues |
| [docs/testing.md](docs/testing.md) | Test strategy |
