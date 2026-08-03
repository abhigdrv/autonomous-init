# Agent OS — Boot & Protocols

Instructions for ANY AI coding agent working in this repository (this file follows the cross-tool AGENTS.md standard). Claude Code loads it via CLAUDE.md; other agents read it directly.

## Boot (every session, before anything else)
1. Read `.ai/index.md` — the map of everything known about this project.
2. If `.ai/state/active_context.md` exists and is populated, load ONLY what it lists.
3. Load nothing else until the task requires it. Never scan the repository speculatively.

## Read Protocol — answering questions about this codebase
1. Check `.ai/knowledge/answers.md` and the relevant card in `.ai/knowledge/codebase/` (locate via `_map.md`).
2. If a card covers the question with `confidence: high` and is not flagged by `.ai/scripts/stale.sh` → answer from the card. Do NOT open source files.
3. If the card is missing, stale, or low-confidence → read only the relevant code, answer, then update the card AND `answers.md` in the same turn.
4. Never full-repo scan when a card exists for the area.

## Learn Protocol
- Bootstrap: run one session in learner mode (`.ai/modes/learner.md`) to map the repo into cards.
- Staleness: `.ai/scripts/stale.sh` lists cards whose files changed since the last learn; refresh a stale card only when working in its area.
- Write-back rule: any session that verifies something a card didn't know must update that card before finishing. Knowledge only grows.

## File Size Protocol — main files are indexes; detail grows in the filesystem
- No `.ai/` markdown file may exceed 200 lines (`.ai/index.md` stays ≤40).
- When a file nears the cap, shard it: move bulk entries into the file's shard directory and leave one index line per shard in the main file.

| Growing file | Shard into |
|---|---|
| `.ai/knowledge/answers.md` | `.ai/knowledge/answers/<topic>.md` |
| `.ai/knowledge/decisions.md` | `.ai/knowledge/decisions/YYYY-MM.md` |
| `.ai/state/tasks.md` | `.ai/state/tasks/archive.md` |

- Knowledge cards never shard — split the module into two cards (and two `_map.md` rows) instead.
- `.ai/scripts/learn-status.sh` prints `oversized: <file> (<n> lines)` for any `.ai` markdown over the cap.

## Token Efficiency
- Knowledge first, code second: cards cost ~2k tokens; source scans cost 30k+.
- Keep cards ≤60 lines and `answers.md` entries ≤10 lines.
- Prefer fresh sessions between tasks; clear context when switching tasks.

## File Storage
All AI artifacts live under `.ai/`. Never create `docs/` or other top-level AI directories. If a skill says to write elsewhere, use the `.ai/` path instead.

| Artifact | Path |
|---|---|
| Plans & designs | `.ai/plans/YYYY-MM-DD-<topic>.md` |
| Tasks | `.ai/state/tasks.md` |
| Knowledge cards | `.ai/knowledge/codebase/<module>.md` |
| Q&A cache | `.ai/knowledge/answers.md` |
| Decisions | `.ai/knowledge/decisions.md` |

## Constraints
- No unrelated changes. Follow project conventions. Ask before major decisions.
- `.ai/` knowledge is part of the project — commit it with your work.
- Only `.ai/state/active_context.md` and `.ai/state/last_run.md` are machine-local (gitignored).
