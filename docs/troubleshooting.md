# Troubleshooting Knowledge Base

Entries under Resolved were encountered during implementation. The rest are **Potential** issues (anticipated, unverified). Do not treat listed mitigations as proven until Status becomes Resolved.

## Template
- Issue ID / Symptoms / Root cause / Affected files / References / Attempted solutions / Successful resolution / Verification / Prevention / Status

---

## Resolved issues (encountered during implementation)

### TS-001: `tsc` error TS5097 / Vite config warning for `vitest.config.ts` importing the shared base config
- **Symptoms:** `An import path can only end with a '.ts' extension...` (tsc/`next build`) or a Vite warning that the config imports `../../vitest.config.base` without an extension.
- **Root cause:** Vitest's native config loader needs the explicit `.ts` extension, while tsc rejects it unless the file is excluded from type checking.
- **Affected files:** `apps/*/vitest.config.ts`, `apps/api/tsconfig.json`, `apps/web/tsconfig.json`
- **Resolution:** Import `../../vitest.config.base.ts` and exclude `vitest.config.ts` from the app tsconfig `include`.
- **Verification:** `npm test` and `npm run typecheck`/`npm run build` run without errors or warnings (2026-12-21).
- **Status:** Resolved

### TS-002: `ESM syntax in a file loaded as CommonJS` warning in `apps/web`
- **Resolution:** Set `"type": "module"` in `apps/web/package.json` and the root `package.json`. **Status:** Resolved

### Note for agents: `pkill -f <pattern>` in the agent shell can match and kill its own command (exit 143). Stop dev servers by PID or use `timeout`.

### TS-003: `npm` command hangs with no output in the Codespace terminal
- **Symptoms:** `npm test ...` printed nothing for over 2 minutes (normally seconds).
- **Root cause (likely):** VS Code debugger auto-attach, injected through `NODE_OPTIONS`; the stuck process was `npm` with that bootloader. Intermittent.
- **Resolution:** Run as `NODE_OPTIONS= npm test`, or turn off Auto Attach in VS Code.
- **Verification:** Same commands finished normally with `NODE_OPTIONS` empty (2026-12-22).
- **Status:** Resolved (workaround)

## Potential issues (anticipated, unverified)

## TS-P10: Login limiter sees the proxy's IP when deployed (Potential)
- **Root cause (hypothesis):** Behind a host proxy without `trustProxy`, all clients share one IP, so anyone could lock a victim's email out.
- **Prevention:** Task 13.1 added the `TRUST_PROXY` allow-list and verified client isolation locally. Confirm the Render proxy addresses and login rate-limit behavior during 13.2.
- **Status:** Potential

## TS-P01: Missed or duplicated balls around reconnect (Potential)
- **Symptoms:** Client shows a gap or repeated ball after reconnect.
- **Root cause (hypothesis):** Live ball arrives between replay query and switch to live mode.
- **Affected files:** `apps/api/src/modules/realtime/replay.ts`, planned `apps/web/src/lib/useMatchFeed.ts`
- **References:** architecture.md — Replay on connect, ADR-015
- **Server prevention:** Register before reading the committed high-water mark and deduplicate during queue drain.
- **Verified 2026-12-23:** `ws.replay.test.ts` pauses a read while a ball arrives, then checks the complete sequence.
- **Prevention:** Buffering mode first; `lastSent` filter; dedupe by seq on client.
- **Status:** Potential

## TS-P02: Simulator timer drift or stall (Potential)
- **Symptoms:** Interval between balls exceeds 3 s.
- **Root cause (hypothesis):** `setInterval` drift, slow DB writes, event-loop blocking.
- **Affected files:** `apps/api/src/modules/simulator/runner.ts`
- **Prevention:** Schedule next tick from target time; default interval below 3000 (e.g. 2800) to leave headroom; log gaps.
- **Status:** Potential

## TS-P03: Host sleeps or drops idle WebSockets (Potential) — target host is Render
- **Symptoms:** Demo stops when nobody visits; sockets close after ~60 s idle.
- **Root cause:** Free-tier sleeping; proxy idle timeouts.
- **Prevention:** Always-on Render instance (free tiers may sleep; verify in Render docs); ping/pong every ~25 s; check Render's WebSocket/idle-timeout docs; keep app portable (ADR-020).
- **Status:** Potential

## TS-P04: CORS or mixed-content failures on Vercel (Potential)
- **Symptoms:** Browser blocks API calls or `ws://` from an https page.
- **Prevention:** `CORS_ORIGINS` includes the Vercel origin; use `https`/`wss` URLs.
- **Status:** Potential

## TS-P05: Advisory lock lost with pooled connections (Potential)
- **Symptoms:** Two instances both run the simulator.
- **Root cause:** Lock taken on a pooled connection that is returned/reset.
- **Prevention:** Hold a dedicated client for the lock; idempotent jobs.
- **Status:** Potential

## TS-P06: Groq rate limit (HTTP 429) or model deprecated (Potential)
- **Symptoms:** Commentary falls back to templates; moderation relies on rules only.
- **Prevention:** Fallbacks, bounded queue, configurable `GROQ_MODEL`; verify limits in official docs.
- **Status:** Potential

## TS-P07: Next.js cannot import `packages/shared` (Potential)
- **Symptoms:** Build error on TypeScript source from workspace package.
- **Prevention:** Configure `transpilePackages` or build the package; see ADR-001 fallback.
- **Status:** Potential

## TS-P08: `citext` extension unavailable on managed Postgres (Potential)
- **Prevention:** Use `lower(email)` unique index instead.
- **Status:** Potential

## TS-P09: Clock skew skews latency measurements (Potential)
- **Prevention:** Measure cross-client receipt spread and server-timestamp deltas; run client on same host for baseline.
- **Status:** Potential

- **Observed 2026-12-26:** The hosted 50-client run received 440 live samples and five ordered reconnects. The script rejected negative server-relative latencies. Repeat the absolute latency measurement from a clock-synchronized runner.

### TS-004: Restricted development shell denies local socket access
On 2026-12-23 Docker socket access failed and tsx reported `listen EPERM` for its IPC pipe. Running Compose, migrations and database checks in the approved environment with local socket access resolved both errors. Migration rerun and all DB tests passed.

### Local PostgreSQL tests
On 2026-12-24, sandboxed connections to both loopback addresses on port 5432 failed with EPERM. The same tests passed with approved local socket access after starting the Compose postgres service.
The sandboxed Next.js build also failed to parse TypeScript --showConfig. Standalone TypeScript succeeded and the approved build passed unchanged. The same symptom and recovery were verified in Phase 12 on 2026-12-26.

### Local Redis verification
The restricted shell could neither resolve the npm registry nor access the Docker socket. The Redis client installed and the Compose-backed integration test passed with approved network and socket access. The Redis integration test requires `TEST_REDIS_URL` in addition to the PostgreSQL test URL.

### Local scale stack startup and failover
HAProxy can return 503 during startup before its API health checks pass. Wait for `/api/health` before starting the load test. An admin probe timed out during the forced leader shutdown. Retrying the idempotent `start` probe after the health checks converged confirmed the new leader, and the reconnect delivered the intervening sequence without gaps.

### Chromium runtime for local verification
The Codespace lacked Chromium runtime libraries, starting with `libatk-1.0.so.0`. Extracting the missing Ubuntu packages in a temporary directory and setting `LD_LIBRARY_PATH` for the smoke test let Chromium launch. The 360 px live update and desktop reload checks passed with the production build.

### PWA offline reload verification
Combining Playwright’s offline network emulation with Chromium’s navigator state override produced intermittent `ERR_INTERNET_DISCONNECTED` responses on document reload. A separate test stopped the production web origin and changed navigator state. Chromium then reloaded the saved scorecard from the service worker and replayed the missing balls after reconnecting.

### Web match metadata
The match detail response returns the cycle in scoreboard.cycle. The public match metadata omits the internal last_seq cursor. The client obtains its reconnect cursor from the last contiguous ball. Chromium verified a reconnect using since=22 and subsequent catch-up.

### Home link accessible name
The axe label-content-name-mismatch check flagged the brand link. The adjacent brand words lacked a text separator and the explicit accessible name differed. The link now derives its name from the visible words with a space and a visually hidden home suffix. The production axe rerun passed.

## TS-12.1: Vitest supplies its own BASE_URL

The contract suite initially read Vite's asset base `/` in its test worker and
failed to parse it as an API URL. The Vitest config now reads the shell's
`BASE_URL` and passes it to the worker as `CONTRACT_API_URL`. Verified with
`BASE_URL=http://127.0.0.1:4000`.

[Vite built-in environment constants](https://vite.dev/guide/env-and-mode#built-in-constants) · [Vitest test environment](https://vitest.dev/config/env)

## TS-12.2: Example JWT secret accepted in production (Fixed)

Production previously accepted the placeholder in `.env.example` because it met
the length requirement. Configuration now rejects that value in production
and tells the operator to replace it. The config test verifies both production
rejection and local development compatibility.

## TS-13.1: Non-root process could not read nested source files (Fixed)

The first build from an archived checkout inherited directories without execute
permission for the runtime user. `COPY --chmod=u=rwX,go=rX` now normalizes source
and migration permissions in the image. The rebuilt image ran migrations and
passed all five API contract tests as the unprivileged user. The smoke test
waited for the API listener before treating the published port as ready.
