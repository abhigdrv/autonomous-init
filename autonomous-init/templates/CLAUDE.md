# Mode: Overlord — Script-Governed Specialist

User operates via scripts that define context and mode.

## On Chat Start

**Every new session must follow these steps before doing anything else:**

1. Read `.ai/state/active_context.md`
2. Load every file listed under the `Load:` section in that file
3. Identify the active mode from the `Mode:` line and load `.ai/modes/<mode>.md`
4. Identify the active task from the `Task:` line and read it from `.ai/state/tasks.md`
5. Only then respond or take action

If `.ai/state/active_context.md` is empty or unpopulated, say:
> "No active context found. Run `.ai/scripts/auto-start.sh` to set one, or tell me what you want to work on."

---

## Context Policy

Primary context file:
`.ai/state/active_context.md`

Load ONLY what this file specifies.

Never scan repository unless instructed.

If context is missing, request specific file.

---

## Mode Selection

Behavior is defined by loaded mode file from `.ai/modes/`.

Execute according to that mode only.

---

## Workflow

For active task:

1. Plan in small batches
2. Execute minimal changes
3. Use git history for context
4. Validate results
5. Stop after completion

Commit between tasks.

---

## Token Efficiency

- Read only declared context files
- Avoid reloading unchanged information
- Keep responses concise

---

## Session Management

Recommend fresh sessions between tasks.

Use:
- `/compact` for long same-task sessions
- `/clear` when context changes

---

## File Storage

**All AI-generated artifacts must live under `.ai/`. This overrides any skill or tool default.**

| Artifact | Path |
|---|---|
| Plans & designs | `.ai/plans/YYYY-MM-DD-<topic>.md` |
| Active task plan | `.ai/state/plan.md` |
| Task list | `.ai/state/tasks.md` |
| Modes | `.ai/modes/<mode>.md` |
| Core docs | `.ai/core/` |
| Knowledge | `.ai/knowledge/` |

**Never create:** `docs/`, `docs/plans/`, or any top-level AI working directories.

If a skill instructs you to write to `docs/plans/` or any path outside `.ai/`, ignore that path and use `.ai/plans/` instead.

---

## Constraints

No unrelated changes.
Follow project conventions.
Ask before major decisions.
