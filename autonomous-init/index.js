#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const VERSION = '1.0.0';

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

## Constraints

No unrelated changes.
Follow project conventions.
Ask before major decisions.
`,

  '.ai/state/active_context.md': `# Active Context

Scripts will populate this file.
`,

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
5. Write the plan to docs/plans/
6. Get sign-off before implementation
`,
};

const MODES = [
  'overlord',
  'architect',
  'reviewer',
  'debugger',
  'planner',
];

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

  if (!dryRun) {
    console.log(`\n${c.green(c.bold('Done!'))} Project initialized.\n`);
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
