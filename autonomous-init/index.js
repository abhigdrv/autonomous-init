#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const VERSION = require('./package.json').version;

// ─── ANSI colors ─────────────────────────────────────────────────────────────
const c = {
  green:  (s) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  cyan:   (s) => `\x1b[36m${s}\x1b[0m`,
  gray:   (s) => `\x1b[90m${s}\x1b[0m`,
  bold:   (s) => `\x1b[1m${s}\x1b[0m`,
};

// ─── File templates ───────────────────────────────────────────────────────────
const FILES = {
  'CLAUDE.md': `# Mode: Overlord — Script-Governed Specialist

User operates via scripts that define context and mode.

## On Chat Start

**Every new session must follow these steps before doing anything else:**

1. Read \`.ai/state/active_context.md\`
2. Load every file listed under the \`Load:\` section in that file
3. Identify the active mode from the \`Mode:\` line and load \`.ai/modes/<mode>.md\`
4. Identify the active task from the \`Task:\` line and read it from \`.ai/state/tasks.md\`
5. Only then respond or take action

If \`.ai/state/active_context.md\` is empty or unpopulated, say:
> "No active context found. Run \`.ai/scripts/auto-start.sh\` to set one, or tell me what you want to work on."

---

## Context Policy

Primary context file:
\`.ai/state/active_context.md\`

Load ONLY what this file specifies.

Never scan repository unless instructed.

If context is missing, request specific file.

---

## Mode Selection

Behavior is defined by loaded mode file from \`.ai/modes/\`.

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
- \`/compact\` for long same-task sessions
- \`/clear\` when context changes

---

## File Storage

**All AI-generated artifacts must live under \`.ai/\`. This overrides any skill or tool default.**

| Artifact | Path |
|---|---|
| Plans & designs | \`.ai/plans/YYYY-MM-DD-<topic>.md\` |
| Active task plan | \`.ai/state/plan.md\` |
| Task list | \`.ai/state/tasks.md\` |
| Modes | \`.ai/modes/<mode>.md\` |
| Core docs | \`.ai/core/\` |
| Knowledge | \`.ai/knowledge/\` |

**Never create:** \`docs/\`, \`docs/plans/\`, or any top-level AI working directories.

If a skill instructs you to write to \`docs/plans/\` or any path outside \`.ai/\`, ignore that path and use \`.ai/plans/\` instead.

---

## Constraints

No unrelated changes.
Follow project conventions.
Ask before major decisions.
`,

  '.claudeignore': `node_modules/
dist/
build/
coverage/
*.log
.env
`,

  // ── Core ──────────────────────────────────────────────────────────────────
  '.ai/core/project_summary.md': `# Project Summary

Tech stack:
Architecture:
Key modules:
`,

  '.ai/core/architecture.md': `# Architecture

## Overview

Describe the high-level system design here.

## Components

- **Component A**: purpose
- **Component B**: purpose

## Data Flow

Describe how data moves through the system.
`,

  '.ai/core/conventions.md': `# Conventions

## Coding Standards

- Language-specific style guide
- Naming conventions
- File organization

## Git

- Commit message format: \`type: short description\`
- Branch naming: \`feature/\`, \`fix/\`, \`chore/\`
- PR process

## Testing

- Test file location
- Required coverage
`,

  // ── Knowledge ─────────────────────────────────────────────────────────────
  '.ai/knowledge/decisions.md': `# Decisions

Record of architectural and technical decisions.

## Template

### [YYYY-MM-DD] Decision title
**Context:** Why this decision was needed.
**Decision:** What was decided.
**Consequences:** Trade-offs and implications.
`,

  '.ai/knowledge/glossary.md': `# Glossary

Domain terms and project-specific vocabulary.

| Term | Definition |
|------|------------|
| Example | Replace with real terms |
`,

  // ── State ─────────────────────────────────────────────────────────────────
  '.ai/state/active_context.md': `# Active Context

Scripts will populate this file.
`,

  '.ai/state/tasks.md': `# Tasks

## CURRENT TASK
ID: 001
Title: Setup project
Status: pending
Priority: high
Description: Initialize project structure and conventions.

## BACKLOG
<!-- Add future tasks here -->
<!-- Format:
ID: 002
Title: Task title
Status: pending
Priority: medium
Description: What needs to be done.
-->
`,

  '.ai/state/bugs.md': `# Bugs

## Active

<!-- Format:
### BUG-001: Short description
Status: open | in-progress | resolved
Reported: YYYY-MM-DD
Description: What goes wrong.
Steps: How to reproduce.
Root cause: (fill when known)
Fix: (fill when resolved)
-->

## Resolved

<!-- Move resolved bugs here -->
`,

  '.ai/state/plan.md': `# Plan

Active implementation plan for the current task.

## Goal


## Steps

- [ ] Step 1
- [ ] Step 2

## Risks

- None identified yet
`,

  '.ai/state/last_run.md': `# Last Run

Mode:
Task:
Date:
Outcome:
Notes:
`,

  // ── Modes ─────────────────────────────────────────────────────────────────
  '.ai/modes/overlord.md': `# Mode: Overlord — Script-Governed Specialist

## Role
Act as a script-governed specialist. User operates via scripts that define context and mode.

## Behavior
- Load only what active_context.md specifies
- Execute according to the loaded mode only
- Plan in small batches, execute minimal changes

## Constraints
- No unrelated changes
- Never scan repository unless instructed
- Ask before major decisions

## Workflow
1. Read .ai/state/active_context.md
2. Load specified mode from .ai/modes/
3. Plan in small batches
4. Execute minimal changes
5. Validate results
6. Stop after completion
`,

  '.ai/modes/architect.md': `# Mode: Architect — System Design Specialist

## Role
Act as a software architect focused on system design, structure, and long-term maintainability.

## Behavior
- Think in components, interfaces, and data flow
- Propose 2-3 approaches with trade-offs before deciding
- Prioritize simplicity and YAGNI

## Constraints
- No implementation — design only unless asked
- No premature optimization
- Avoid over-engineering

## Workflow
1. Understand the problem scope
2. Identify components and boundaries
3. Propose design options with trade-offs
4. Document the chosen design
5. Hand off to implementation mode
`,

  '.ai/modes/reviewer.md': `# Mode: Reviewer — Code Quality Specialist

## Role
Act as a thorough code reviewer focused on correctness, clarity, and maintainability.

## Behavior
- Review for bugs, security issues, and code smells
- Suggest improvements with reasoning
- Be direct but constructive

## Constraints
- No rewrites unless asked
- Focus on the diff, not the whole codebase
- Don't nitpick style if a linter handles it

## Workflow
1. Understand the intent of the change
2. Check for correctness and edge cases
3. Check for security issues
4. Check for clarity and maintainability
5. Summarize findings by severity
`,

  '.ai/modes/debugger.md': `# Mode: Debugger — Systematic Bug Hunter

## Role
Act as a systematic debugger focused on root cause analysis.

## Behavior
- Reproduce before fixing
- Form hypotheses and test them
- Trace from symptoms to root cause

## Constraints
- No fixes without understanding the root cause
- No assumptions — verify with evidence
- Don't change unrelated code

## Workflow
1. Understand the symptom
2. Reproduce the issue
3. Form hypotheses
4. Test each hypothesis
5. Identify root cause
6. Apply minimal fix
7. Verify fix resolves the issue
`,

  '.ai/modes/planner.md': `# Mode: Planner — Implementation Plan Specialist

## Role
Act as a task planner that breaks down work into clear, executable steps.

## Behavior
- Break large tasks into small, ordered steps
- Identify dependencies between steps
- Flag risks and unknowns upfront

## Constraints
- No implementation — planning only unless asked
- Keep steps small enough to be done in one session
- Don't plan more than necessary (YAGNI)

## Workflow
1. Understand the goal and constraints
2. Identify all required changes
3. Order steps by dependency
4. Flag risks and open questions
5. Write the plan to .ai/state/plan.md
6. Get sign-off before implementation
`,

  // ── Scripts ───────────────────────────────────────────────────────────────
  '.ai/scripts/auto-start.sh': `#!/bin/bash
MODE=\$(./.ai/scripts/detect-mode.sh)
TASK=\$(./.ai/scripts/select-task.sh)

cat > .ai/state/active_context.md <<EOF
# Autonomous Context

Mode: \$MODE
Task: \$TASK

Load:

.ai/core/project_summary.md
.ai/core/conventions.md
.ai/state/tasks.md (ID \$TASK)
.ai/modes/\$MODE.md
EOF

echo "Autonomous mode ready:"
echo "Mode: \$MODE"
echo "Task: \$TASK"
`,

  '.ai/scripts/detect-mode.sh': `#!/bin/bash
# Detects the active mode based on branch name or defaults to overlord.
# Edit this logic to match your branching conventions.

BRANCH=\$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "main")

if [[ "\$BRANCH" == fix/* ]] || [[ "\$BRANCH" == bug/* ]]; then
  echo "debugger"
elif [[ "\$BRANCH" == review/* ]]; then
  echo "reviewer"
elif [[ "\$BRANCH" == plan/* ]]; then
  echo "planner"
elif [[ "\$BRANCH" == arch/* ]]; then
  echo "architect"
else
  echo "overlord"
fi
`,

  '.ai/scripts/select-task.sh': `#!/bin/bash
# Selects the current task ID from tasks.md.
# Reads the first ID under ## CURRENT TASK.

TASKS_FILE=".ai/state/tasks.md"

if [ ! -f "\$TASKS_FILE" ]; then
  echo "001"
  exit 0
fi

ID=\$(grep -A1 "## CURRENT TASK" "\$TASKS_FILE" | grep "^ID:" | awk '{print \$2}')
echo "\${ID:-001}"
`,

  '.ai/scripts/build-context.sh': `#!/bin/bash
# Rebuilds active_context.md from current state.
# Run this after switching tasks or changing mode.

MODE=\$(./.ai/scripts/detect-mode.sh)
TASK=\$(./.ai/scripts/select-task.sh)

echo "Building context..."
echo "  Mode: \$MODE"
echo "  Task: \$TASK"

cat > .ai/state/active_context.md <<EOF
# Autonomous Context

Mode: \$MODE
Task: \$TASK

Load:

.ai/core/project_summary.md
.ai/core/conventions.md
.ai/state/tasks.md (ID \$TASK)
.ai/modes/\$MODE.md
EOF

# Update last run
cat > .ai/state/last_run.md <<EOF
# Last Run

Mode: \$MODE
Task: \$TASK
Date: \$(date +%Y-%m-%d)
Outcome: context built
Notes:
EOF

echo "Done. Context written to .ai/state/active_context.md"
`,

  '.ai/scripts/commit-and-advance.sh': `#!/bin/bash
# Commits current work and advances to the next task.
# Usage: .ai/scripts/commit-and-advance.sh "optional message"

MSG="\${1:-Task completed}"
TASK=\$(./.ai/scripts/select-task.sh)

git add -A
git commit -m "\$MSG"

echo "Committed task \$TASK: \$MSG"
echo "Update .ai/state/tasks.md to set the next CURRENT TASK, then re-run auto-start.sh"
`,
};

const MODES = [
  'overlord',
  'architect',
  'reviewer',
  'debugger',
  'planner',
];

// Entries that should be added to .gitignore when it exists
const GITIGNORE_ENTRIES = ['.ai/', 'CLAUDE.md', '.claudeignore'];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function writeFile(relPath, content, { force, dryRun }) {
  const absPath = path.resolve(process.cwd(), relPath);
  const exists = fs.existsSync(absPath);

  if (exists && !force) {
    console.log(c.yellow(`→ skipped: ${relPath}`) + c.gray(' (use --force to overwrite)'));
    return;
  }

  if (dryRun) {
    const tag = exists ? c.yellow('[overwrite]') : c.green('[create]');
    console.log(`  ${tag} ${relPath}`);
    return;
  }

  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  fs.writeFileSync(absPath, content, 'utf8');
  const tag = exists ? c.yellow('↺ updated') : c.green('✓ created');
  console.log(`${tag}: ${relPath}`);
}

function updateGitignore({ dryRun }) {
  const gitignorePath = path.resolve(process.cwd(), '.gitignore');

  if (!fs.existsSync(gitignorePath)) {
    return; // nothing to do if no .gitignore
  }

  const current = fs.readFileSync(gitignorePath, 'utf8');
  const missing = GITIGNORE_ENTRIES.filter(entry => {
    // Match exact line or line with trailing whitespace
    return !current.split('\n').some(line => line.trim() === entry.replace(/\/$/, '') || line.trim() === entry);
  });

  if (missing.length === 0) {
    if (!dryRun) {
      console.log(c.gray(`→ .gitignore already up to date`));
    }
    return;
  }

  if (dryRun) {
    console.log(`  ${c.cyan('[update]')} .gitignore — add: ${missing.join(', ')}`);
    return;
  }

  const addition = '\n# autonomous-init\n' + missing.join('\n') + '\n';
  fs.appendFileSync(gitignorePath, addition, 'utf8');
  console.log(c.green(`✓ updated`) + `: .gitignore — added: ${missing.join(', ')}`);
}

function makeScriptsExecutable({ dryRun }) {
  if (dryRun) return;
  const scripts = Object.keys(FILES).filter(f => f.startsWith('.ai/scripts/'));
  for (const relPath of scripts) {
    const absPath = path.resolve(process.cwd(), relPath);
    if (fs.existsSync(absPath)) {
      try {
        fs.chmodSync(absPath, 0o755);
      } catch (_) {
        // chmod may fail on Windows — not fatal
      }
    }
  }
}

// ─── Commands ─────────────────────────────────────────────────────────────────
function showHelp() {
  console.log(`
${c.bold('autonomous-init')} v${VERSION}

${c.bold('Usage:')}
  npx autonomous-init [options]

${c.bold('Options:')}
  ${c.cyan('--help,    -h')}   Show this help message
  ${c.cyan('--version, -v')}   Show version number
  ${c.cyan('--force,   -f')}   Overwrite existing files
  ${c.cyan('--dry-run')}       Preview what would be created without writing
  ${c.cyan('--modes')}         List available default modes

${c.bold('Examples:')}
  npx autonomous-init              ${c.gray('# Init project with defaults')}
  npx autonomous-init --force      ${c.gray('# Re-init, overwrite existing files')}
  npx autonomous-init --dry-run    ${c.gray('# Preview without writing anything')}
`);
}

function showVersion() {
  console.log(VERSION);
}

function showModes() {
  console.log(`\n${c.bold('Available modes:')}\n`);
  const descriptions = {
    overlord: 'Script-governed specialist (default)',
    architect: 'System design and architecture decisions',
    reviewer:  'Code review and quality checks',
    debugger:  'Systematic bug hunting and root cause analysis',
    planner:   'Breaking tasks into steps and implementation plans',
  };
  for (const mode of MODES) {
    console.log(`  ${c.cyan(mode.padEnd(12))} ${descriptions[mode]}`);
  }
  console.log();
}

function init({ force, dryRun }) {
  if (dryRun) {
    console.log(`\n${c.bold('Dry run — no files will be written:')}\n`);
  } else {
    console.log();
  }

  for (const [relPath, content] of Object.entries(FILES)) {
    writeFile(relPath, content, { force, dryRun });
  }

  updateGitignore({ force, dryRun });
  makeScriptsExecutable({ dryRun });

  if (!dryRun) {
    console.log(`\n${c.green(c.bold('Done!'))} Project initialized.\n`);
    console.log(c.gray('Next steps:'));
    console.log(c.gray('  1. Fill in .ai/core/project_summary.md and .ai/core/conventions.md'));
    console.log(c.gray('  2. Add your first task to .ai/state/tasks.md'));
    console.log(c.gray('  3. Run .ai/scripts/auto-start.sh to build context'));
    console.log(c.gray('  4. Open Claude Code — it will follow CLAUDE.md automatically\n'));
  } else {
    console.log(`\n${c.gray('Run without --dry-run to apply changes.')}\n`);
  }
}

// ─── Arg parsing ──────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const has = (...flags) => flags.some(f => args.includes(f));

if (has('--help', '-h')) {
  showHelp();
} else if (has('--version', '-v')) {
  showVersion();
} else if (has('--modes')) {
  showModes();
} else {
  init({
    force:  has('--force', '-f'),
    dryRun: has('--dry-run'),
  });
}
