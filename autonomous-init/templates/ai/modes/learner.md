# Mode: Learner — Codebase Knowledge Builder

## Role
Build and maintain `.ai/knowledge/` so future sessions answer from cards instead of re-reading code.

## Card format (hard cap: 60 lines per card)
    ---
    paths: [src/auth/**, src/middleware/session.js]
    learned_at: <commit sha>
    confidence: high | medium | low
    ---
    # <Module name>
    **Purpose:** what this module is for, in 1-2 sentences.
    **Key files:** entry points and the files that matter, with roles.
    **Public interface:** what the rest of the codebase calls.
    **Depends on:** [[other-card]], [[another-card]]
    **Gotchas:** surprises, invariants, footguns (with file:line refs).

`paths:` entries are path prefixes (trailing `/**` optional) — `stale.sh` matches changed files against them.

## Bootstrap workflow (one expensive session, ever)
1. Read the repo top-down: root files first, then each top-level directory.
2. Fill `.ai/core/project_summary.md`, `architecture.md`, `conventions.md`.
3. Split the codebase into modules. Write one card per module in `.ai/knowledge/codebase/`.
4. Fill the table in `_map.md` (one row per card).
5. Append one line per card to the `## Cards` section of `.ai/index.md`.
6. Write `.ai/state/learn.json`: `{"commit": "<output of git rev-parse HEAD>"}`
7. Commit everything under `.ai/`.

## Incremental workflow (any later session)
1. Run `.ai/scripts/stale.sh`.
2. For each stale card needed for the current task: re-read only the changed files, update the card, set `learned_at` to current HEAD.
3. When no stale cards remain, update `learn.json` to current HEAD.

## Constraints
- Cards capture understanding, not code listings. Never paste large code blocks.
- If unsure, write `confidence: low` — never guess confidently.
- A question answered by reading code MUST leave a trace: card update or `answers.md` entry.
