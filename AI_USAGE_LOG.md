# AI Usage Log — Krikbuzz Live

This is a retrospective based on the repository’s [decision records](docs/decisions.md), [progress notes](docs/progress.md), [test results](docs/testing.md), and Git history. The earlier chat transcripts are unavailable, so this log records the decisions and work that can be traced rather than quoting prompts or attributing individual changes to a specific assistant.

## Project owner’s decisions

- Chose the application architecture and delivery scope: a Next.js frontend, a Node.js and TypeScript API, PostgreSQL for durable data, and Groq for AI features. The planned hosting split is Vercel for the web and Render for the backend. Mandatory features came first, followed by Redis scale-out, innings summaries, and the offline scorecard. [Stack and scope](docs/plan.md#6-technology-stack-confirmed-with-user)
- Confirmed the cricket and realtime rules: overs are numbered from one, wides and no-balls don’t advance the legal-ball count, and the looping `demo` keeps an increasing delivery sequence. One shared `/ws` carries typed events, with sequence-based replay for balls. [ADR-005, ADR-015 and ADR-016](docs/decisions.md)
- Confirmed adjacent-bucket prediction scoring, atomic prediction locking, HTTP 409 for duplicate or locked picks, seeded admin controls, and authenticated, rate-limited Ask. Required AI generation to stay off the ball ingestion and broadcast path and Ask answers to use verified stored data. [ADR-007–008 and ADR-017–021](docs/decisions.md)

## AI-assisted development

The repository records the earlier planning and implementation milestones through Phase 8. It also contains instructions for AI coding agents. Those records establish the project decisions and results, but don’t identify which assistant handled each earlier task. [Agent workflow](AGENTS.md) · [Progress history](docs/progress.md)

| Work recorded in this session | AI assistance and verification |
|---|---|
| Redis scale-out (`9e7f60e`) | Codex implemented Redis event fan-out, PostgreSQL worker leadership, shared chat and Ask limits, and the two-API Compose stack. A local 50-client test recorded 61 ms maximum delivery latency. A separate test killed the leader and verified takeover and ordered catch-up. |
| Innings highlights (`5ce8005`) | Codex added completed-innings detection, persistence, live events, and the web card. Tests covered exactly three grounded highlights, invalid and late model responses, and delivery of the final ball while the model was pending. |
| Offline scorecard (`21ade42`) | Codex added the manifest, service worker, and bounded scorecard snapshots. Chromium verified installation, reload with the web origin stopped, and ordered replay after reconnection. The Phase 11 regression suite passed all 88 tests. |
| Phase 12 verification | Codex traced the public API contract, added five black-box tests, and ran local load and delivery-path profiling. The 50-client run peaked at 36 ms. Codex reviewed the security controls, added production rejection of the example JWT secret, and verified the WebSocket payload limit. npm reported zero dependency advisories. |
| Submission documentation | Codex drafted this log using the repository records and this session’s verified work. |

## AI in the application

Groq is the application’s configured model provider. The API uses it for asynchronous ball commentary, chat moderation, Ask intent classification, and choosing among fact-checked innings highlights. The server computes scores and statistics from stored deliveries and renders Ask answers from those results. Model calls have deadlines and use templates, local rules, or a refusal when appropriate. Local verification used test doubles for model responses. [AI design and fallbacks](docs/architecture.md) · [AI tests](docs/testing.md)

Live Groq checks and hosted verification remain pending in the [progress tracker](docs/progress.md). The local contract, load and security results are in [the testing record](docs/testing.md#results-log). Deployment and hosted acceptance are tracked in [Phase 13](docs/implementation_plan.md#phase-p13-deployment-and-final-documentation).
