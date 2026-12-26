# Architecture

The system includes the responsive match client and offline scorecard, the API and simulator, Redis-backed fan-out and quotas, and the Groq integration. [Decisions](decisions.md) · [Requirements](../problem.md) · [Deployment status](progress.md)

## Architecture Overview
```mermaid
flowchart LR
  subgraph Client
    W[Next.js web / PWA<br/>Vercel]
  end
  subgraph Backend["API host (Docker)"]
    API[Fastify REST]
    WS[ws hub /ws]
    SIM[Simulator]
    SCORE[Over scorer]
    COM[Commentary and summary workers]
    BUS[(Event bus)]
  end
  PG[(Postgres)]
  RD[(Redis - G1)]
  LLM[Groq LLM]
  W -- HTTPS --> API
  W -- WSS --> WS
  SIM --> PG
  SIM --> BUS
  BUS --> WS
  BUS --> SCORE
  BUS --> COM
  API --> PG
  SCORE --> PG
  COM --> PG
  COM --> LLM
  API --> LLM
  BUS <-.-> RD
```

## Technology Stack and Responsibilities
| Tech | Responsibility |
|---|---|
| Next.js + React (TS) | UI, client state, PWA shell |
| Fastify | REST routes, validation (zod), auth |
| `ws` | WebSocket hub at `/ws` |
| PostgreSQL | System of record |
| Redis | Cross-instance pub/sub and shared rate-limit store (G1) |
| Groq | Commentary, intent routing, phrasing, moderation, summaries |
| Vitest | Unit, integration, contract tests |

## Directory Structure
```text
apps/
  api/
    src/
      app.ts server.ts config.ts leader.ts
      db/ (pool.ts migrate.ts)
      events/ (bus.ts redisBus.ts)
      plugins/ (auth.ts errors.ts cors.ts)
      modules/
        auth/ users/ matches/ balls/ simulator/ realtime/
        predictions/ chat/ ratelimit/ moderation/ llm/
        commentary/ ask/ summary/
    migrations/  test/  Dockerfile
  web/
    src/app/ (auth, matches, matches/[id])
    src/components/ src/lib/
    public/ (manifest, icons)
packages/shared/ src/ (types.ts scoreboard.ts predictions.ts) test/
scripts/ (loadtest-ws.mjs)
tests/contract/
docs/
docker-compose.yml  docker-compose.scale.yml  .env.example
```

## Frontend Architecture
- Next.js App Router; match page is a client component (socket data is client-only).
- The web client opens the demo match at `/matches/demo`. On small screens it switches between Ball by ball and Scorecard. Desktop places them side by side. The active panel can switch to predictions, leaderboard, chat or Ask.
- `useMatchFeed(matchId)`: loads `GET balls?since=0`, opens `WS /ws?matchId&since=lastSeq`, reducer keyed by seq (dedupe, ordered), exponential backoff reconnect using latest seq.
- Initial history uses 1,000-delivery pages. Only the current cycle is retained. The feed shows the latest 60 balls of the active innings. Commentary is keyed by ballSeq. Missing lines are checked against REST after three seconds.
- The shared scoreboard supplies player figures. Only batters already observed on strike appear, as the feed does not identify an unseen non-striker. Demo team names follow the seeded match title and home-first batting order.
- The browser restores the token from localStorage using GET /api/me per ADR-004. Only the public API and WebSocket URLs are exposed in the client bundle.
- The shared socket also receives leaderboard and chat events. A reconnect reloads public rankings, chat history and fan picks. Chat merges history, submitted messages and socket events by ID and retains the newest 200. Scoring events refresh fan picks. The server remains authoritative for lock and rate limits.
- Lists and match pages include loading, empty and error states. Chat and Ask render plain text. The match live region announces wickets and completed overs.

## Backend Architecture
Layered per module: `routes` (HTTP + zod) → `service` (rules) → `repo` (SQL). `buildApp()` assembles plugins and modules and takes injectable dependencies (db, bus, llm, clock) so tests can substitute fakes.

Background workers (leader only when G1 is on): simulator, over scorer, commentary worker, summary worker.

## Data Model
```mermaid
erDiagram
  users ||--o{ predictions : makes
  users ||--o{ chat_messages : writes
  matches ||--o{ balls : has
  matches ||--|| match_state : has
  matches ||--o{ predictions : has
  matches ||--o{ chat_messages : has
  balls ||--o| ball_commentary : has
  matches ||--o{ innings_summaries : has
  teams ||--o{ players : has
  teams ||--o{ matches : home
  teams ||--o{ matches : away
  players ||--o{ balls : bats
  players ||--o{ balls : bowls
  players |o--o{ balls : dismissed
  teams {
    int id PK
    text name
  }
  players {
    int id PK
    int team_id FK
    text name
  }
  users {
    uuid id PK
    text email UK
    text name
    text password_hash
    text role
  }
  matches {
    text id PK
    text title
    text status
    int home_team_id FK
    int away_team_id FK
  }
  balls {
    text match_id PK, FK
    int seq PK
    int cycle
    int innings
    int over
    int delivery_in_over
    int legal_balls_in_over
    bool is_legal
    int batter_id FK
    int bowler_id FK
    int runs_bat
    text extras_type
    int extras_runs
    text wicket_kind
    int player_out_id FK
    timestamptz created_at
  }
  predictions {
    uuid id PK
    uuid user_id FK
    text match_id FK
    int cycle
    int innings
    int over
    text bucket
    int points
    timestamptz scored_at
    timestamptz voided_at
  }
  chat_messages {
    uuid id PK
    text match_id FK
    uuid user_id FK
    text text
    timestamptz created_at
  }
  ball_commentary {
    text match_id PK, FK
    int seq PK, FK
    text text
    text source
  }
  match_state {
    text match_id PK, FK
    int last_seq
    int cycle
    jsonb sim_state
  }
  innings_summaries {
    text match_id PK, FK
    int cycle PK
    int innings PK
    jsonb highlights
  }
```
Key constraints: `balls` PK (match_id, seq); `predictions` UNIQUE (user_id, match_id, cycle, innings, over); `innings_summaries` PK (match_id, cycle, innings) with exactly three highlight strings; `users.email` unique (case-insensitive); `users.role` in (`fan`,`admin`). Teams and players are fictional.

## API Contracts
All under `/api`, JSON. `✱` = contract line from problem.md; others are additions.

| Method & path | Auth | Request | Response |
|---|---|---|---|
| GET `/api/health` ✱ | none | – | `{status:"ok"}` |
| POST `/api/auth/signup` ✱ | none | `{email,password,name}` | `{token,user}` (role always fan) |
| POST `/api/auth/login` ✱ | none | `{email,password}` | `{token,user}` |
| GET `/api/me` | bearer | – | `{user}` |
| GET `/api/matches` ✱ | none | – | `{matches:[{id,title,status,scoreboard}]}` |
| GET `/api/matches/:id` | none | – | `{match,scoreboard,...}` |
| GET `/api/matches/:id/balls?since=<seq>` ✱ | none | `since` int ≥ 0 | `{balls:[ball...]}` ordered, all seq>since |
| POST `/api/matches/:id/predictions` ✱ | bearer | `{innings,over,bucket}` | 201 `{prediction}`; **409** duplicate or over already started; 400/422 invalid body or ineligible over; 401/403 auth |
| GET `/api/matches/:id/predictions/me` | bearer | – | `{predictions}` |
| GET `/api/matches/:id/leaderboard` ✱ | none | – | `{leaderboard:[{rank,userId,name,points,...}]}` |
| POST `/api/matches/:id/chat` ✱ | bearer | `{text}` | 201 `{message}`; 429 limit; 422 blocked |
| GET `/api/matches/:id/chat?limit=` | none | – | `{messages}` |
| POST `/api/matches/:id/ask` ✱ | bearer (required, ADR-019) | `{question}` | `{answer}`; 429 when rate limited |
| POST `/api/matches/:id/simulate` ✱ | admin | `{action?}` | `{ok,...}` |
| GET `/api/matches/:id/summaries` | none | – | `{summaries:[{cycle,innings,highlights:[3 strings]}]}` newest cycle and innings first, `404` for an unknown match |

Replay captures the latest sequence before reading. By default it streams all matching rows in batches of 1,000 in a single JSON response. Optional `limit=1..1000` requests a page with `nextSince` (null at the end). Missing `since` defaults to zero.

Simulation returns `{ok:true, action, running}`, plus `ball` for step or `cycle` for reset. Missing action defaults to step. Start and stop control the local timer. Reset clears the simulator state and advances the cycle. The timer and delivery sequence continue, and previous deliveries stay in history. A restart automatically resumes simulation. The scoreboard describes the latest innings of the current cycle. After reset it is empty until the first new ball.

Ball payload: `{type:"ball", seq, matchId, cycle, innings, over, deliveryInOver, legalBallsInOver, isLegal, batter, bowler, runsBat, extrasType, extrasRuns, totalRuns, wicket, createdAt}`; `over` is 1-based (ADR-016). `deliveryInOver` counts every delivery in the over; `legalBallsInOver` is legal balls completed after this delivery (0–6) and is not incremented by wides/no-balls. Display: scoreboard overs `<completed>.<legal>` (e.g. `12.3`).

Error shape: `{error:{code,message}}`.

Auth status codes: signup 201 (409 `EMAIL_TAKEN`), login 200 (401 `INVALID_CREDENTIALS`, 429 `RATE_LIMITED` with `Retry-After`), invalid input 400 `VALIDATION_ERROR`.

### WebSocket protocol
`GET /ws?matchId=<id>&since=<seq>` (public, one shared connection per match, ADR-015). Server → client JSON text frames; every frame has a `type`:

| `type` | Payload | Ordering/replay |
|---|---|---|
| `ball` | full ball payload above, `seq` integer | **Strictly increasing `seq`; replayed on reconnect** |
| `commentary` | `{type, matchId, ballSeq, text, source:"llm"\|"template"}` (`ballSeq` = the ball it describes) | not replayed; backfilled via balls API |
| `chat` | `{type, id, matchId, user:{id,name}, text, createdAt}` | not replayed; history via `GET chat` |
| `leaderboard` | `{type, matchId, top:[{rank,userId,name,points}]}` | not replayed; `GET leaderboard` |
| `summary` | `{type, matchId, cycle, innings, highlights:[3 strings]}` | HTTP recovery via `GET summaries` |

Rules: only `ball` frames participate in the strict sequence. On connect the server sends every ball with `seq > since` in order, then live balls; non-ball frames never affect ball ordering. Clients are read-only on the socket and post via REST.

## Authentication and Authorization
Signup creates `fan`. Login/signup issue an HS256 JWT (sub, role, exp). The `authenticate` hook verifies the Bearer token and re-reads the user and role from the database; `requireRole('admin')` guards simulate (2.7). Admin comes only from env seed. Password, login-limit and seeding rules: ADR-022. Role is enforced server-side on every protected route.

## State Management
- Server: Postgres is the only source of truth; in-memory caches are rebuildable.
- Client: reducer keyed by sequence, using the shared `addDelivery` fold. Auth remains in its own localStorage-backed context. The offline cache stores a separate, versioned public snapshot per match with both innings totals, up to 200 recent balls, and the last contiguous sequence.

### Installed app and offline scorecard

The production Next.js app serves a manifest and registers a native service worker. The worker caches public match documents and their hashed Next.js assets. Navigation tries the network first, then falls back to a cached document or the offline page. The installed start URL is `/matches/demo`. The worker bypasses API and WebSocket traffic, authenticated requests and non-GET requests. It fetches cached documents without credentials.

`localStorage` retains the public scores, cursor and recent balls. Both innings totals are stored separately from the bounded ball list so that trimming a long innings preserves the score, run rate and target. A disconnect reveals a read-only view. On reconnect the client sends the saved cursor as `since` and applies each missing ball through the normal reducer.

## Data Flow
### Ball lifecycle
```mermaid
sequenceDiagram
  participant S as Simulator
  participant DB as Postgres
  participant L as Local delivery bus
  participant B as Match event transport
  participant H as WS hub(s)
  participant C as Clients
  participant K as Scorer
  participant M as Commentary worker
  S->>DB: tx: allocate seq, insert ball, update cursor
  S->>L: publish ball (after commit)
  L->>B: relay ball
  B->>H: ball
  H->>C: {type:ball, seq}
  L->>K: ball (score completed over)
  L->>M: ball (async)
  M->>DB: store commentary
  M->>B: commentary event
  B->>H: commentary
  K->>B: leaderboard event
```
### Replay on connect/reconnect
The public endpoint accepts a non-negative safe integer `since` (default 0). A future cursor suppresses deliveries through that sequence. The hub subscribes before reading the latest committed sequence, replays through that snapshot in batches of 250, then flushes overlapping live events with duplicate suppression. A gap closes the socket with 1011 so the client can reconnect from its last received sequence.

Only `/ws` accepts upgrades. A supplied Origin must be on the API allow-list (403 otherwise). Unknown matches, invalid parameters and client messages close with 1008. Incoming messages are capped at 1 KiB. Ping checks run every 30 seconds. A missing pong or more than 1 MiB of pending live frames or socket backlog triggers termination. Hub metrics count current connections and queued sends. Shared schemas cover future event types, with ball, leaderboard, chat and commentary events active in P6.

```mermaid
sequenceDiagram
  participant C as Client
  participant H as Hub
  participant DB as Postgres
  C->>H: connect since=N
  H->>H: register client in buffering mode
  H->>DB: SELECT balls WHERE seq>N ORDER BY seq
  H->>C: replayed balls (in order)
  H->>C: buffered live balls where seq>lastSent
  H->>H: switch to live mode
```

### Match event transport

With `REDIS_URL` set, the API connects a Redis publisher and subscriber during startup. The bus publishes balls, commentary, chat and leaderboard events on one channel per match, scoped by `NODE_ENV`. Each API subscribes to that environment’s channels and fans out validated events to its local match rooms. With `REDIS_URL` unset, the same fan-out uses an in-memory bus. The simulator notifies local workers after committing a ball, independent of the WebSocket transport.

A Redis subscriber interruption closes local match sockets with 1013 and the API closes new match sockets with 1013 until the subscription is ready again. Clients recover missed balls through the existing PostgreSQL replay. Redis publication failures are logged after the database write. If a publish failure creates a sequence gap, the next ball triggers the existing reconnect flow.

### Background-job leadership

With Redis configured, each API competes for a PostgreSQL session advisory lock scoped to the current database schema. Only the holder starts the simulator, scoring, commentary and summary workers. Simulator writes use the lock-owning session, so a lost connection also stops its writes. A new leader reconciles pending scores and queues commentary and summary recovery from stored data. `/api/health/leader` returns 200 on a ready leader and 503 on a follower. The local HAProxy configuration uses this check for admin simulate requests and `/api/health` for ordinary traffic.

### Commentary and Ask

The demo worker reads committed deliveries in batches of eight from PostgreSQL. On startup it finds the first delivery without commentary. Only the latest eight pending deliveries qualify for model calls. Older entries, invalid lines and requests exceeding 1.5 seconds use a delivery template. An insert keyed by match and sequence precedes the live commentary frame. HTTP history attaches `commentary: {text, source}` when available.

Ask shares the Groq client with moderation and commentary. It caps questions at 500 characters, waits up to two seconds for classification and falls back to local patterns on model failure. The model can select a statistic and explicit scope. Only server templates render answers, with a final number check. Unsupported requests and missing data return a refusal. Provider saturation and user limits return 429.

Score, run rate and over summaries default to the latest innings. Leaders, boundary counts and the last wicket default to the visible match cycle. Explicit innings scope narrows the data. Ties include all leaders. Run-outs do not count towards bowling wickets.

### Innings summaries

The background worker checks committed deliveries for 120 legal balls, ten wickets or a successful chase. It recovers completed innings from prior cycles when the API starts or takes leadership. An admin reset leaves unfinished innings out of the summary history.

Each summary lists the leading batter, the leading bowler and the highest-scoring over, with all tied players included. The highest-scoring over includes extras and uses the first over when runs are tied. The model chooses among sentences populated from stored facts. The worker verifies the wording and numbers, uses templates for invalid or late responses and uses templates for historical recovery. It persists one row per innings before publishing the live event. The match feed shows the latest two completed innings and refreshes summary history after reconnect.

### Fan chat

GET returns the latest 50 messages by default (limit 1–100), oldest first. An authenticated POST consumes a per-user, per-match sliding window slot before validation and moderation. With Redis configured, one atomic operation using Redis time enforces the window across replicas. Ask has a separate per-user Redis window. If the store is unavailable, affected requests return 503 with `Retry-After`. With Redis unset, the API uses in-memory windows. Groq receives the text as untrusted JSON with a 1.5 second total deadline, four concurrent calls and one retry for server errors. Missing credentials, overload, invalid verdicts or provider failures leave local rules in effect. Only committed messages reach the hub.

### Prediction flow

Fans submit the next over during the current over. The public top 100 ranks scored predictions across cycles by total points descending, then user UUID ascending. Personal history covers the current cycle. Reconciliation runs at startup and on committed deliveries. See ADR-025.
```mermaid
flowchart TD
  A[POST predictions] --> B{Token valid?}
  B -- no --> X1[401]
  B -- yes --> C{Target over eligible<br/>and not started?}
  C -- started --> X2[409]
  C -- ineligible --> X4[400/422]
  C -- yes --> D{Already predicted?}
  D -- yes --> X3[409]
  D -- no --> E[Atomic tx: FOR SHARE match_state, re-check latest ball, insert, UNIQUE constraint]
  F[Over completes] --> G[Score: exact 10, adjacent 3, else 0, once]
  G --> H[Broadcast leaderboard]
```

## Component and Service Responsibilities
| Component | Responsibility |
|---|---|
| Simulator engine | Pure next-ball generation and innings/cycle rules |
| Simulator runner | Timer, persistence, event publish |
| Ball repo | Atomic seq allocation, `listSince` |
| Hub | Registry, replay-then-live, heartbeat, backpressure |
| Scorer | Idempotent per-over prediction scoring |
| Limiter | Sliding-window limits via store interface |
| Moderation | Local rules plus optional Groq verdict (ADR-009) |
| Commentary worker | Async per-ball line with fallback |
| Ask | Intent routing, stats queries, verified answer |
| LLM gateway | Provider client, timeouts, retries |

### Extras and scoring rules (cricket)
- Players are `{id,name}`. Wickets are null or `{kind,playerOutId}`. Extras types include `wide`, `no-ball`, `bye`, `leg-bye` and combined `no-ball-bye` and `no-ball-leg-bye`. Combined extras include the penalty, which alone is charged to the bowler from those extras. Run-outs do not credit the bowler.
- Wide and no-ball: add 1 penalty run (plus any runs run), not a legal ball. Byes/leg-byes: legal ball, runs are extras not credited to the batter. Runs conceded by bowler exclude byes/leg-byes. Over ends after 6 legal balls. Run rate = total runs ÷ (legal balls ÷ 6).

## Error Handling
Central Fastify error handler returns `{error:{code,message}}`. Validation → 400, auth → 401/403, conflict → 409, moderation → 422, rate limit → 429 with `Retry-After`. LLM errors are caught and degrade to fallbacks; never surfaced as 5xx for commentary or moderation. WS: close codes for invalid params. Client shows retry UI.

## Security Considerations
Bcrypt hashing; zod validation everywhere; parameterised SQL only; CORS allow-list; security headers; secrets only via env; example JWT secret rejected in production; WS payload/origin limits; text-only rendering; LLM inputs treated as untrusted data (prompt-injection resistant prompts, strict JSON outputs, closed intent enum); login rate limit; `npm audit`.

## Environment Configuration (`.env.example`)
| Variable | Purpose |
|---|---|
| `PORT` | API port (default 4000) |
| `DATABASE_URL` | Postgres connection |
| `REDIS_URL` | Optional; enables Redis bus |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Token signing |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Seeded admin |
| `CORS_ORIGINS` | Allowed web origins |
| `TRUST_PROXY` | Optional comma-separated IPs or CIDRs that Fastify can trust for forwarded client addresses |
| `GROQ_API_KEY`, `GROQ_MODEL` | LLM |
| `SIM_BALL_INTERVAL_MS` | Default 3000 (max 3000 enforced) |
| `CHAT_RATE_LIMIT_MAX`, `CHAT_RATE_LIMIT_WINDOW_MS` | Defaults 5 and 10000 |
| `ASK_RATE_LIMIT_MAX`, `ASK_RATE_LIMIT_WINDOW_MS` | Defaults 10 and 60000 (assumption A11) |
| `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WS_URL` | Web client |

## Deployment Architecture

The [Vercel frontend](https://krikbuzz-live-lake-one.vercel.app) uses the
[Render API](https://krikbuzz-api-ywg5.onrender.com/api/health) for HTTP and the
Render origin for WSS. The second API replica in the diagram represents the
scale-out configuration verified locally.

```mermaid
flowchart LR
  U[Fans' phones] --> V[Vercel: Next.js]
  U -- REST/WSS --> LB[Host load balancer]
  LB --> A1[API instance 1]
  LB --> A2[API instance 2 - G1]
  A1 & A2 --> PG[(Managed Postgres)]
  A1 & A2 --> RD[(Managed Redis)]
  A1 & A2 --> G[Groq]
```
Target host: **Render** (API container, Postgres, Redis; always-on instance, persistent WebSockets). Portability rules (ADR-020): Docker-based, env-var configuration only, no provider-specific code. Build the API image from the monorepo root with `apps/api/Dockerfile`. The image
runs Node as the unprivileged `node` user and uses `PORT` for the listener and
health probe. Node receives SIGTERM directly and closes Fastify, workers,
WebSockets and database connections.

Run `node --import tsx apps/api/src/db/migrate.ts` from the same image as a release
step before starting the API. On Render, configure that as the pre-deploy
command and use `/api/health` for the HTTP health check. Provide runtime variables
through the service configuration, including `DATABASE_URL`, `JWT_SECRET`,
`CORS_ORIGINS` and `REDIS_URL` for Redis-backed delivery. Confirm the Render proxy
chain before setting `TRUST_PROXY` and verify client IP handling during the hosted
smoke test. [Render Docker setup](https://render.com/docs/docker) · [Render deploy lifecycle](https://render.com/docs/deploys) · [Fastify proxy trust](https://fastify.dev/docs/latest/Reference/Server/#trustproxy)

## Trade-offs

| Decision | Benefit and cost |
|---|---|
| Persist before broadcasting | Clients can replay committed deliveries from PostgreSQL after a disconnect. Every delivery includes a database transaction on the live path. |
| Redis pub/sub with PostgreSQL replay | Redis fans out live events across instances. Reconnects use durable PostgreSQL history when pub/sub delivery is interrupted. |
| One simulator leader with Redis enabled | A PostgreSQL advisory lock coordinates one writer and one set of background workers. Takeover waits for the previous lock to release and the new leader to recover its state. |
| Asynchronous commentary and innings highlights | Model work stays off the delivery path. A live ball can appear before its commentary, and the UI fills it in later. |
| Grounded statistics for Ask | The API renders answers from stored data. The supported question types are limited to the implemented statistics. |
| Bounded offline snapshot | The last score and recent deliveries are readable offline. Older history and actions require connectivity. |

## Coding and Naming Conventions
TypeScript strict; files `camelCase.ts` for modules, `PascalCase.tsx` for components; DB `snake_case`, JSON `camelCase`; one module per domain with routes/service/repo; no default exports in API; conventional commits (`feat`, `fix`, `test`, `docs`, `chore`, `perf`); tests live beside module in `test/` named `*.test.ts`.
