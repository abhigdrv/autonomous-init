# autonomous-init

CLI that scaffolds an **agent OS** into a repo: boot/read/learn protocols in `AGENTS.md`, a committed knowledge layer under `.ai/`, role-specific modes, and bookkeeping scripts that keep the agent's understanding of the codebase current as the code changes.

## What it is

Running it drops an `AGENTS.md` into your repo that tells any AI coding agent how to start a session, how to answer questions about the codebase, and how to keep what it knows up to date:

- **Boot protocol** — read `.ai/index.md` first, load `.ai/state/active_context.md` if present, and never scan the repo speculatively.
- **Read protocol** — check `.ai/knowledge/` for an answer before opening source files; if a card is missing, stale, or low-confidence, read the code, answer, and update the card in the same turn.
- **Learn protocol** — a one-time bootstrap session maps the codebase into knowledge cards; `.ai/scripts/stale.sh` flags cards whose source files changed since they were last verified.
- **File size protocol** — no `.ai/` markdown file may exceed 200 lines; when one nears the cap, its bulk entries shard into a subdirectory and the main file becomes an index over the shards. `learn-status.sh` reports any file over the cap.

Everything the agent learns is written to `.ai/knowledge/` as markdown cards and committed to the repo like any other source file — it's part of the project, not a personal cache.

## Works with any agent

The protocols live in `AGENTS.md` — the cross-tool standard file read by Codex, Cursor, Gemini CLI, and most other AI coding agents. The scaffolded `CLAUDE.md` is a thin pointer that imports `AGENTS.md` for Claude Code. One knowledge layer, every agent: cards written by a Claude Code session are read by a Codex session and vice versa, because the knowledge is plain committed markdown, not tool-specific state.

## Why

Most of an agent's token spend on an established codebase isn't the task — it's re-deriving context it already figured out in a previous session: what a module does, where the entry points are, why a decision was made. Reading source to answer that is expensive, on the order of 30k-100k tokens for a non-trivial question.

A knowledge card answers the same question for roughly 2k-4k tokens, because it's already the distilled answer, not the raw material. `.ai/knowledge/answers.md` caches specific Q&A pairs even cheaper. `stale.sh` diffs a card's declared `paths:` against files changed since `learned_at`, so the agent knows when a card can no longer be trusted without re-reading.

This doesn't make the first pass over unfamiliar code free — the initial learner-mode session, and any first-time question about an area with no card yet, costs what it always cost. What changes is the second time: a repeat or already-covered question drops by roughly 90% or more because it's answered from a card instead of a re-scan. Coverage compounds — every session that writes back a card update or an `answers.md` entry makes the next session's average cost lower, without ever needing a full re-read of the codebase.

## Usage

**No install (run once with npx):**
```bash
npx autonomous-init
npx autonomous-init --help
npx autonomous-init --dry-run
```

**Install globally:**
```bash
npm install -g autonomous-init

autonomous-init
autonomous-init --help
autonomous-init --dry-run
```

**Upgrading an existing v1 project:**
```bash
npx autonomous-init upgrade --fix-gitignore
```
v1 projects sometimes gitignored `.ai/` entirely, which is wrong for v2 — `.ai/` is committed knowledge, not machine-local state. `upgrade` never overwrites existing files; `--fix-gitignore` removes the legacy `.ai/`-wide ignore entries (if a `.gitignore` exists) so the knowledge layer can be committed. Use `--dry-run` to preview changes first.

### Options

| Option | Description |
|---|---|
| `--help`, `-h` | Show the help message |
| `--version`, `-v` | Show the version number |
| `--force`, `-f` | Overwrite existing files |
| `--dry-run` | Preview what would be created/changed without writing |
| `--modes` | List available default modes |
| `--fix-gitignore` | (`upgrade` only) Remove legacy `.ai/`-wide gitignore entries from v1 projects |

## What it creates

```
AGENTS.md                          ← boot/read/learn/file-size protocols (cross-agent standard)
CLAUDE.md                          ← thin pointer importing AGENTS.md for Claude Code
.claudeignore
.ai/
  index.md                         ← map of everything known about the project
  core/
    project_summary.md
    architecture.md
    conventions.md
  knowledge/
    codebase/
      _map.md                      ← one row per knowledge card
    answers.md                     ← cached Q&A (shards into answers/ past 200 lines)
    decisions.md                   ← shards into decisions/ past 200 lines
    glossary.md
  state/
    active_context.md              ← machine-local, gitignored
    tasks.md
    plan.md
    bugs.md
    last_run.md                    ← machine-local, gitignored
  modes/
    overlord.md
    architect.md
    reviewer.md
    debugger.md
    planner.md
    learner.md
  scripts/
    auto-start.sh
    detect-mode.sh
    select-task.sh
    build-context.sh
    commit-and-advance.sh
    stale.sh
    learn-status.sh
```

## How learning works

The first time an agent works in a repo with no `.ai/knowledge/codebase/` cards, it should run a learner-mode session (`.ai/modes/learner.md`). That session reads the repo top-down, fills in `.ai/core/*.md`, splits the codebase into modules, and writes one knowledge card per module. Card format, capped at 60 lines:

```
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
```

`paths:` are path prefixes (`/**` suffix optional); `stale.sh` matches them against files changed since `learned_at` to decide whether a card can still be trusted. The bootstrap session finishes by writing `.ai/state/learn.json` (`{"commit": "<HEAD sha>"}`) and committing everything under `.ai/`.

After that, learning is incremental: run `.ai/scripts/stale.sh`, re-read and update only the cards it flags, and only when the task actually touches that area. The write-back rule applies to every session, not just learner-mode ones: if you verify something a card didn't know, update that card (or add an `answers.md` entry) before finishing. Knowledge only grows — it's never thrown away and re-derived from scratch.

## Committed vs machine-local

Everything under `.ai/` is committed knowledge — including the modes, scripts, and every knowledge card — with two exceptions:

- `.ai/state/active_context.md`
- `.ai/state/last_run.md`

Both are machine-local/session-local and gitignored; everything else in `.ai/` ships with the repo and is shared across sessions and contributors.

## Modes

| Mode | Purpose |
|------|---------|
| `overlord` | Script-governed specialist — the default Claude Code behavior |
| `architect` | System design, planning, and architecture decisions |
| `reviewer` | Code review, feedback, and quality checks |
| `debugger` | Systematic bug hunting and root cause analysis |
| `planner` | Breaking tasks into steps, writing implementation plans |
| `learner` | Builds and maintains `.ai/knowledge/` so future sessions answer from cards instead of re-reading code |

Each mode lives in `.ai/modes/` and can be referenced from `.ai/state/active_context.md` to control how Claude Code behaves in your project.

## License

MIT
