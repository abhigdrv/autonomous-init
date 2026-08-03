# autonomous-init v2 — "Agent OS" Design

**Date:** 2026-08-03
**Status:** Draft — awaiting user approval
**Goal:** Evolve autonomous-init from a mode-file scaffolder into an agent operating system that (a) cuts token cost by ~90% for repeat work on a codebase, and (b) learns the codebase autonomously so future questions are answered from stored knowledge, falling back to reading code only when confidence is low.

---

## 1. Problem

The v1 scaffold tells the agent to "load only declared context," but gives it nothing cheap to load *instead* of code. Every real question ("where is auth handled?", "what does module X depend on?") still requires scanning source files — tens of thousands of tokens, every session, forever.

Token cost is dominated by re-derivation: the agent re-reads the same files across sessions because nothing durable captures what it learned. The fix is not compression — it's **persistence plus a read protocol**.

Additional v1 problems this design fixes:

- `.ai/` and `CLAUDE.md` are added to `.gitignore`, so knowledge cannot persist across clones or be shared. For a learning system, knowledge **must** be committed.
- Templates are inline JS strings in `index.js` (655 lines) — unmaintainable, unlintable.
- `VERSION` in `index.js` (1.1.0) disagrees with `package.json` (1.1.1).
- No tests.

## 2. Approaches considered

**A. Smart templates + git-driven bookkeeping scripts (chosen).**
Keep the CLI a zero-dependency scaffolder. Ship a knowledge architecture (cards + index + protocols) as templates, plus small shell/node scripts that do deterministic bookkeeping (staleness detection via git diff, index assembly). The *agent* is the indexer — a one-time `/learn` bootstrap session writes the knowledge; scripts only tell it what went stale.
*Trade-off:* learning quality depends on the agent following protocol; nothing enforces it mechanically. But zero deps, works for any language, and the agent is genuinely better at summarizing code than any static analyzer.

**B. Built-in static code indexer (tree-sitter/ctags in the CLI).**
Mechanically reliable, but adds heavy per-language dependencies, produces symbol lists rather than understanding, and duplicates what LSPs already do. Rejected: high cost, low marginal value over A.

**C. Memory MCP server with embeddings/vector search.**
Most powerful retrieval, but a runtime service with API costs, infra, and a much larger scope. Rejected for now (YAGNI); the card architecture in A is forward-compatible with adding retrieval later.

## 3. Architecture (what `autonomous-init` scaffolds)

```
CLAUDE.md                      ← ~40 lines: boot + read/learn protocols only
.ai/
  index.md                     ← THE map. One line per knowledge asset. Always loaded.
  core/
    project_summary.md         ← stack, entry points, how to run/test
    architecture.md            ← components, boundaries, data flow
    conventions.md             ← style, git, testing conventions
  knowledge/
    codebase/
      _map.md                  ← directory → module-card lookup table
      <module>.md              ← one card per module/area (see §4)
    answers.md                 ← Q&A cache: question → answer → source refs
    decisions.md               ← ADR log (kept from v1)
    glossary.md                ← (kept from v1)
  state/
    active_context.md          ← current mode/task/loads (kept from v1)
    tasks.md, plan.md, bugs.md, last_run.md   ← (kept from v1)
    learn.json                 ← last-indexed commit hash + card→path mappings
  modes/
    overlord|architect|reviewer|debugger|planner.md   ← (kept from v1)
    learner.md                 ← NEW: protocol for bootstrap + incremental learning
  scripts/
    auto-start.sh              ← (kept from v1)
    stale.sh                   ← NEW: git diff since learn.json commit → stale cards
    learn-status.sh            ← NEW: coverage report (mapped vs unmapped dirs)
```

Everything under `.ai/` is **committed to git**. The CLI stops adding `.ai/` and `CLAUDE.md` to `.gitignore` (only `.ai/state/active_context.md` and `last_run.md` stay ignored — they're machine-local).

## 4. Knowledge cards

One markdown file per module/area, hard-capped at ~60 lines, with frontmatter:

```markdown
---
paths: [src/auth/**, src/middleware/session.js]
learned_at: <commit-sha>
confidence: high | medium | low
---
# Auth module
**Purpose:** …
**Key files:** login.js (entry), token.js (JWT sign/verify)…
**Public interface:** …
**Depends on:** [[database]], [[config]]
**Gotchas:** refresh tokens stored hashed; see token.js:88
```

`paths:` frontmatter is what `stale.sh` matches git-diff output against. `learned_at` records the commit the card was written at. Cards link to each other with `[[name]]`.

`answers.md` caches non-trivial Q&A: each entry is question, one-paragraph answer, file:line refs, and the commit hash when answered. `stale.sh` flags entries whose referenced paths changed.

## 5. The three protocols (contents of the new CLAUDE.md template)

**Boot protocol (~5 lines):** read `.ai/index.md` (≤1k tokens). Then read `.ai/state/active_context.md` if present. Load nothing else until needed.

**Read protocol (answers questions cheaply):**
1. Check `answers.md` and the relevant knowledge card first.
2. If the card is confident and not stale → answer from it. **Do not open source files.**
3. If unsure, card is stale, or `stale.sh` flags it → verify in code, then **update the card and answers.md in the same turn** (this is the learning loop).
4. Never full-repo scan when a card exists for the area.

**Learn protocol:**
- *Bootstrap:* user runs a session in `learner` mode; the agent walks the repo top-down, writes `_map.md`, one card per module, fills `core/*`, sets `learn.json` to HEAD, updates `index.md`. One expensive session, ever.
- *Incremental:* `auto-start.sh` calls `stale.sh`; stale cards are listed in `active_context.md`. The agent refreshes a stale card only when it actually touches that area — learning stays lazy, cost stays amortized.
- *Write-back rule:* any session that discovers something a card didn't know must update the card before finishing. Knowledge only grows.

**Token math (honest framing):** first-time questions cost the same. Repeat/covered questions drop from "read 5–20 source files" (~30–100k tokens) to "index + 1–2 cards" (~2–4k tokens) — that's where the ~90%+ reduction lives, and coverage grows every session.

## 6. CLI changes

- **Extract templates** from `index.js` into a `templates/` directory mirroring the output tree; the CLI copies them (still zero runtime deps). `package.json` `files` includes `templates/`.
- **Subcommands:** `autonomous-init` / `autonomous-init init` (scaffold), `--force`, `--dry-run`, `--modes` as today. New: `autonomous-init upgrade` — adds missing v2 files to an existing v1 `.ai/` without touching user-edited content (default behavior of writeFile already skips existing; `upgrade` is `init` minus the "Done, next steps" noise plus a v1→v2 migration note that removes `.ai/` from `.gitignore` if the user confirms via `--fix-gitignore`).
- **Fixes:** single source of truth for version (read from `package.json`); stop gitignoring `.ai/`; scripts made path-safe (`cd "$(git rev-parse --show-toplevel)"` at top).
- **Tests:** one smoke test script (`npm test`): run CLI in a temp dir, assert file tree, run `--dry-run` and `stale.sh` happy paths. Plain node, no test framework.

## 7. Error handling

- `stale.sh` with no `learn.json` → prints "not learned yet — run a learner session" and exits 0 (never blocks boot).
- Not a git repo → scripts degrade gracefully (empty staleness, warning line).
- `upgrade` on a repo with no `.ai/` → behaves as `init`.
- Card matching is by path prefix/glob against `git diff --name-only <sha>..HEAD`; unmatched changed paths are reported as "unmapped — extend _map.md".

## 8. Out of scope (explicitly)

- Embeddings/vector retrieval, MCP servers, background daemons.
- Auto-running learn sessions (user triggers the bootstrap).
- Multi-agent orchestration templates.

## 9. Success criteria

1. `npx autonomous-init` scaffolds the full v2 tree; `upgrade` migrates a v1 project non-destructively.
2. After a bootstrap learn session on a real repo, a question like "where is X handled?" is answerable by loading only `index.md` + one card.
3. `stale.sh` correctly flags cards whose `paths:` intersect commits made after `learned_at`.
4. Smoke test passes on Node ≥14.
