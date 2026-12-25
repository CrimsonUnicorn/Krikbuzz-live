# Project Plan — Krikbuzz Live

Source of truth: [`problem.md`](../problem.md). Nothing is implemented yet (planning stage). Last updated: 2026-12-21.

## 1. Project Overview
Krikbuzz Live is a mobile-first, real-time cricket match centre. Fans see a live scoreboard and ball-by-ball feed, predict each over, climb a leaderboard, chat, and ask questions answered by an AI from stored match data. A built-in ball simulator keeps a demo match (`id = demo`) permanently live.

## 2. Problem Statement
Millions of fans open the same screen at once. Scores must reach everyone in under one second, a fan who loses network must catch up without missing a ball, and the app must feel alive through AI commentary, predictions and chat.

## 3. Objectives
1. Deliver every ball to every connected fan within 1 s, and replay missed balls in order on reconnect.
2. Store every delivery with a sequence number; keep the scoreboard correct to the ball.
3. Provide predictions, leaderboard, chat with rate limiting and AI moderation, grounded AI commentary and Q&A.
4. Match the required API/WebSocket contract exactly (used by automated tests).
5. Ship a documented, tested, deployed live link.

## 4. Requirements

### 4.1 Requirement IDs
| ID | Requirement (problem.md) | Type |
|---|---|---|
| C1 | `GET /api/health` → `{status:"ok"}` | Contract |
| C2 | `POST /api/auth/signup`, `/login` → `{token,user}`; Bearer auth | Contract |
| C3 | `GET /api/matches`; `GET /api/matches/:id/balls?since=<seq>` → `{balls:[...]}` | Contract |
| C4 | WS `/ws?matchId&since`; ball messages `type:"ball"` with increasing integer `seq` | Contract |
| C5 | `POST /api/matches/:id/predictions {innings,over,bucket}` | Contract |
| C6 | `GET .../leaderboard`; `POST .../chat {text}`; `POST .../ask {question}` → `{answer}` | Contract |
| C7 | `POST /api/matches/:id/simulate` admin only | Contract |
| SIM | Ball simulator, demo match `demo`, ≥1 ball per 3 s, loops forever | Mandatory (architecture) |
| M1 | Auth and roles (fan, admin) enforced on server | Mandatory |
| M2 | Sequenced deliveries; scoreboard runs, wickets, overs (legal balls only), run rate | Mandatory |
| M3 | WS fan-out ≤ 1 s; reconnect replay in order before live | Mandatory |
| M4 | Predictions: bucket per next over, lock at over start, one per fan per over, scoring 10/3, live leaderboard | Mandatory |
| M5 | Realtime chat, 5 msgs/10 s limit, AI moderation → HTTP 422 | Mandatory |
| M6a | One-line AI commentary per ball from ball data only, never blocking feed | Mandatory |
| M6b | "Ask the match" grounded in stored data; never invent numbers; refuse unanswerable | Mandatory |
| M7 | Responsive mobile UI, loading/empty/error states, keyboard and screen-reader basics | Mandatory |
| G1 | WS hub across 2 instances with Redis pub/sub | Good to have (**in scope**) |
| G2 | AI innings summary with 3 highlights | Good to have (**in scope**) |
| B1 | PWA offline scorecard | Bonus (**in scope**, chosen bonus) |
| B2 | Wicket push notifications | Bonus (out of scope) |
| B3 | Voice "Ask the match" | Bonus (out of scope) |
| NFR-1 | 50 concurrent clients on the live link each get every ball in ≤ 1 s | Non-functional |
| NFR-2 | Contract tests, unit tests, docs, meaningful commits, UX | Non-functional |
| NFR-3 | Secure by default (hashed passwords, validation, no secrets in repo) | Non-functional |

### 4.2 Non-Functional Requirements
- Latency: persist-then-broadcast path must not wait on any LLM call.
- Correctness: seq is strictly increasing per match, no gaps, no duplicates.
- Availability: demo match always live (always-on backend host).
- Resilience: LLM outages degrade to template commentary/answers and rule-based moderation.
- Isolation: AI work (commentary, summaries) runs off the ingestion/broadcast path and can never block ball ingestion, scoreboard updates or WebSocket broadcast.
- Atomicity: prediction lock and one-per-over uniqueness are enforced in the backend inside a database transaction (not by the UI).
- Grounding: AI answers use only verified stored data and never invent statistics.
- Accessibility: keyboard operable, labelled controls, polite live regions.

## 5. Mandatory vs Optional
**Priority rule (user-confirmed):** all mandatory items (C1–C7, SIM, M1–M7) are implemented and verified before any of G1, G2 or bonus work starts. Phases P9–P11 may not start until P0–P8 are complete.
- Mandatory: C1–C7, SIM, M1–M7.
- Optional, in scope: G1, G2, B1.
- Optional, out of scope: B2, B3.

## 6. Technology Stack (confirmed with user)
| Layer | Choice | Justification |
|---|---|---|
| Language | TypeScript everywhere | Shared types and scoring logic across client and server |
| Web | Next.js (App Router) on Vercel | Suggested by brief; mobile-first, easy deploy |
| API | Node.js + Fastify | Fast, schema-friendly, simple testing via `inject` |
| WebSocket | `ws` on the Fastify HTTP server | Native WebSockets match the `/ws?matchId&since` contract exactly |
| DB | PostgreSQL | Unique constraints (one prediction per over), transactions, aggregates |
| Pub/Sub | Redis (G1) | Cross-instance fan-out |
| LLM | Groq (via gateway interface) | Low latency, suited to per-ball commentary |
| Tests | Vitest, fastify.inject, `ws` clients, custom load script | Fast, TypeScript native |
| Hosting | Vercel (web) + **Render** (API container, Postgres, Redis) | Vercel cannot hold the WS server; Render supports long-lived WebSockets. Kept portable via Docker + env vars (ADR-014/ADR-020) |

See [decisions.md](decisions.md) for ADRs.

## 7. Scope
In scope: everything in §5 marked in scope, plus docs, tests, deployment.
Out of scope: real cricket data feeds, payments, social login, push notifications, voice, admin UI beyond the simulate endpoint, email verification, password reset, moderation dashboard.

## 8. Constraints and Assumptions
Confirmed by user: Node+TS, Postgres, Groq, Vercel + separate backend host, scope M1–M7 + G1 + G2 + PWA, "next bucket" = adjacent bucket either side, seeded admin from env with simulate actions, T20 two innings × 20 overs looping with predictions for the next over.

Confirmed by user (2026-12-21 answers, recorded as ADR-016..ADR-021):
- Q-01: `over` is 1-based. Legal deliveries are tracked separately from total deliveries; wides and no-balls never increment the legal-ball count. Overs are displayed in standard cricket notation.
- Q-02: One shared `/ws` carries `ball`, `commentary`, `chat`, `leaderboard` and other match events with distinct `type`s and defined payload schemas. Only `ball` events take part in the strict `seq`/replay mechanism. Reconnecting clients get missed balls in order before live balls.
- Q-03: HTTP 409 for duplicate predictions and predictions after the over has started.
- Q-04: `ask` requires a valid Bearer token and its own rate limit (anti AI abuse).
- Q-05: Backend on **Render** (persistent WebSockets, always-on instance preferred); code must stay portable (Docker + env vars only, no provider-specific code).
- Priority: M1–M7 (and the contract) before G1, G2 or any bonus.
- Hard guarantees: AI never blocks ball ingestion, scoreboard updates or broadcast; prediction lock and duplicate prevention are enforced atomically in the backend; AI answers use only verified stored data.

Assumptions (minor/reversible, also in [decisions.md](decisions.md)):
- A2: No predictions for over 1 of an innings (no window exists without violating the ≤3 s cadence). Predictions for over N+1 are open from the first ball of over N until the first delivery of over N+1.
- A3: Because the demo loops, each loop is a `cycle`; `seq` keeps increasing forever. Prediction `{innings, over}` resolves against the current cycle.
- A4: Over runs for scoring include extras. Wides/no-balls are not legal balls.
- A5: Read endpoints (matches, balls, leaderboard, WS) are public; predictions, chat and ask need a Bearer token.
- A7: Other status codes where the brief is silent: 401 unauthenticated, 403 wrong role, 422 invalid input / moderation block / prediction target not eligible (e.g. over 1, non-existent over), 429 rate limited.
- A8: Fictional player names are used.
- A10: Ball label in feed uses cricket notation `<completedOvers>.<legalBallsAttempted>`; e.g. first legal ball of the match is `0.1`, a wide before it is also labelled `0.1`. Display only; API `over` stays 1-based.
- A11: Ask rate limit default 10 requests per minute per user (configurable via env). Values are not from `problem.md`.

## 9. Risks and Mitigations
| ID | Risk | Mitigation |
|---|---|---|
| RK-01 | LLM latency or outage delays or breaks features | Async worker, timeouts, template fallbacks, rule-based moderation fallback |
| RK-02 | Hallucinated numbers in Ask/summary | Closed intent catalog, data-only answers, numeric verification, refusal path |
| RK-03 | Replay/live race causing gaps or duplicates | Buffer-then-replay protocol with per-client lastSent; dedupe by seq |
| RK-04 | Strict hidden tests may expect only `ball` messages on `/ws` (user confirmed shared channel) | Non-ball messages carry other `type` and no ball shape; only `ball` has `seq`. If tests break, raise with the user before adding an `events` filter |
| RK-05 | Host sleeps or proxies drop idle WS | Always-on Render instance, ping/pong heartbeat, document in P13 |
| RK-11 | An always-on Render instance may require a paid plan (free tiers typically sleep; verify in Render docs at P13) | Raise with user before 13.2; keep app portable (ADR-020) |
| RK-06 | Ambiguous hidden contract details (status codes, `over` base, simulate body) | Documented assumptions A1, A7; keep responses permissive; confirm if user knows more |
| RK-07 | Groq free-tier rate limits at 1 call/3 s plus chat/ask | Bounded queue, fallback, caching, model choice via env |
| RK-08 | Duplicate background jobs with 2 instances | Leader election (9.2) and idempotent jobs |
| RK-09 | Clock skew corrupts latency measurement | Report receive spread between clients plus server timestamps |
| RK-10 | Scope creep | Out-of-scope list enforced; phases need approval |

## 10. Expected Deliverables
Deployed web (Vercel) and API; source repository with meaningful commits; contract, unit, integration and load tests; documentation set under `docs/`; README with tested commands.

## 11. Success Criteria
- Contract suite passes against the live link.
- 50 clients receive every ball within 1 s on the live link; reconnect replay verified.
- Predictions lock, score and rank correctly with no duplicates.
- Chat limit and 422 moderation verified; commentary never blocks the feed.
- Ask answers match data; unanswerable questions refused.
- Accessible, responsive UI with loading/empty/error states.

## 12. Requirement Traceability
| Req | Phase | Tasks | Acceptance (summary) | Verification |
|---|---|---|---|---|
| C1 | P0 | 0.2 | Exact body `{status:"ok"}` | `health.test.ts`; contract suite |
| C2, M1 | P1 | 1.1..1.4 | `{token,user}`, 401/403, hashed passwords | `auth.test.ts`, `roles.test.ts` |
| C3, M2 | P2 | 2.1, 2.2, 2.3, 2.6 | `since` returns exactly seq>N in order | `scoreboard.test.ts`, `matches.test.ts` |
| SIM | P2 | 2.4, 2.5 | ≤3 s cadence, loops, resumes | `engine.test.ts`, `runner.test.ts` |
| C7 | P2 | 2.7 | 401/403/2xx | `simulate.test.ts` |
| C4, M3 | P3 | 3.1..3.4 | Replay in order then live; ≤1 s to 50 clients | `ws.*.test.ts`, `loadtest-ws` |
| C5, M4 | P4 | 4.1..4.4 | Lock, one per over, 10/3/0 scoring | `predictions.test.ts`, `scorer.test.ts` |
| C6 leaderboard | P4 | 4.4 | Ranked live | `leaderboard.test.ts` |
| C6 chat, M5 | P5 | 5.1..5.5 | 429 on 6th, 422 on abuse, realtime | `chat.e2e.test.ts`, `moderation.test.ts` |
| M6a | P6 | 6.1 | Per-ball, non-blocking, data-only | `commentary.test.ts` |
| C6 ask, M6b | P6 | 6.2..6.4 | Grounded, refusals | `ask.test.ts` |
| M7 | P7, P8 | 7.1..7.4, 8.1..8.5 | States, responsive, a11y | Manual + audit |
| G1 | P9 | 9.1..9.4 | Cross-instance ≤1 s | `redisBus.test.ts`, scale load test |
| G2 | P10 | 10.1 | 3 grounded highlights | `summary.test.ts` |
| B1 | P11 | 11.1, 11.2 | Offline scorecard | Chromium installability and offline navigation, `offlineStore.test.ts` |
| NFR-1 | P3, P12, P13 | 3.4, 12.2, 13.4 | p100 < 1 s | load script |
| NFR-2 | P12, P13 | 12.1, 13.5 | Contract tests, docs | `test:contract` |
| NFR-3 | P1, P12 | 1.4, 12.3 | No high-severity findings | Security review |

## 13. Open Questions
Q-01 to Q-05 are **resolved** (see §8 and ADR-016..ADR-020). No open questions currently block planning. Residual items to confirm when relevant:
- Q-06: Render plan/cost for an always-on instance (decide before task 13.2).
- Q-07: If evaluators' tests call `ask` without a token, we will ask the user before relaxing auth (ADR-019).
