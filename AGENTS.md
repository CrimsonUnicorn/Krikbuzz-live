# AGENTS.md — Instructions for AI Coding Agents

Project: **Krikbuzz Live** — real-time cricket match centre. Source of truth: `problem.md` (never modify it). Current state: see `docs/progress.md`.

## Doc Map
| Need | File |
|---|---|
| Requirements | `problem.md` |
| Scope, requirement IDs, traceability | `docs/plan.md` |
| Phases and tasks (IDs like 0.1) | `docs/implementation_plan.md` |
| Design, API, schema | `docs/architecture.md` |
| Where we are | `docs/progress.md` |
| Links and file map | `docs/references.md` |
| ADRs and assumptions | `docs/decisions.md` |
| Known issues | `docs/troubleshooting.md` |
| Tests and Definition of Done | `docs/testing.md` |

## Before Starting Any Task
1. Read this file, `problem.md` (relevant parts) and `docs/progress.md`.
2. Find the current phase/task in `docs/implementation_plan.md`; verify dependencies are completed.
3. Read the relevant `docs/architecture.md` sections and the task's reference files.
4. Inspect existing source before changing it.
5. Ask the user if any important requirement is unclear. Do not invent business logic.

## During Implementation
- Do only the approved task/phase, in order. Do not skip dependencies.
- Follow the architecture and ADRs; reuse existing code; avoid new dependencies and overengineering.
- Do not touch unrelated files, remove functionality, or change the stack without approval.
- Never hardcode or expose secrets. Env via `.env` (never committed); document in `.env.example`.
- Document necessary deviations in `docs/decisions.md`.
- Hard rules of this product: seq strictly increasing per match; overs count legal balls only; LLM calls never block the ball broadcast path; AI answers use only stored data; server enforces roles.

## When Problems Occur
1. Find the actual error and root cause; inspect affected files.
2. Consult task references, `docs/references.md`, `docs/troubleshooting.md`, `docs/decisions.md`.
3. Check official docs and installed versions.
4. Apply the smallest fix and verify no regressions.
5. Record new issues and verified fixes in `docs/troubleshooting.md`.
Never repeat a failed fix, hide errors, disable validation, delete tests, or add temporary workarounds to look done. If stuck, mark the task Blocked, explain attempts, ask the user.

## After Each Task
1. Run the task's verification and relevant tests; check all acceptance criteria.
2. Review the diff for unintended changes.
3. Tick only verified checklist items; update `docs/implementation_plan.md` and `docs/progress.md` (status, files, results, next action).
4. Update architecture/references/decisions/troubleshooting/testing/README if affected (README must separate tested from planned commands).
5. Summarise files changed, test results, open issues, and suggest a commit message.
Do **not** commit or push unless the user explicitly says so.

## After Each Phase
Verify all tasks done; run regression, build, lint, typecheck; review phase acceptance; update checklist and progress; give a summary with risks/tech debt; **stop and wait for user approval** before the next phase.

## Documentation Consistency
Keep IDs (phases, tasks, ADRs, requirements) consistent across files; distinguish existing files from planned ones; documentation must reflect actual state.

## Definition of Done
See `docs/testing.md`.
