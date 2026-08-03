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
const TEMPLATES_DIR = path.join(__dirname, 'templates');

function outputPath(rel) {
  if (rel === 'claudeignore') return '.claudeignore';
  if (rel === 'ai' || rel.startsWith('ai/')) return '.' + rel;
  return rel;
}

function collectTemplates(dir, base) {
  dir = dir || TEMPLATES_DIR;
  base = base || '';
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? base + '/' + entry.name : entry.name;
    if (entry.isDirectory()) {
      out.push.apply(out, collectTemplates(path.join(dir, entry.name), rel));
    } else {
      out.push({ src: path.join(dir, entry.name), dest: outputPath(rel) });
    }
  }
  return out;
}

const MODES = [
  'overlord',
  'architect',
  'reviewer',
  'debugger',
  'planner',
  'learner',
];

// Machine-local state only. Everything else under .ai/ is knowledge and MUST be committed.
const GITIGNORE_ENTRIES = ['.ai/state/active_context.md', '.ai/state/last_run.md'];
// What v1 wrongly ignored — removed by `upgrade --fix-gitignore`.
const LEGACY_GITIGNORE_ENTRIES = ['.ai/', 'CLAUDE.md', '.claudeignore'];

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
  for (const t of collectTemplates()) {
    if (!t.dest.startsWith('.ai/scripts/')) continue;
    const absPath = path.resolve(process.cwd(), t.dest);
    if (fs.existsSync(absPath)) {
      try { fs.chmodSync(absPath, 0o755); } catch (_) { /* Windows */ }
    }
  }
}

// ─── Commands ─────────────────────────────────────────────────────────────────
function showHelp() {
  console.log(`
${c.bold('autonomous-init')} v${VERSION}

${c.bold('Usage:')}
  npx autonomous-init [init] [options]   # scaffold (default)
  npx autonomous-init upgrade [--fix-gitignore] [--dry-run]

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
    learner:   'Codebase knowledge building and maintenance',
  };
  for (const mode of MODES) {
    console.log(`  ${c.cyan(mode.padEnd(12))} ${descriptions[mode]}`);
  }
  console.log();
}

function fixGitignore({ dryRun }) {
  const gitignorePath = path.resolve(process.cwd(), '.gitignore');
  if (!fs.existsSync(gitignorePath)) return;
  const lines = fs.readFileSync(gitignorePath, 'utf8').split('\n');
  const kept = lines.filter(line => !LEGACY_GITIGNORE_ENTRIES.includes(line.trim()));
  if (kept.length === lines.length) return;
  if (dryRun) {
    console.log(`  ${c.cyan('[update]')} .gitignore — remove legacy: ${LEGACY_GITIGNORE_ENTRIES.join(', ')}`);
    return;
  }
  fs.writeFileSync(gitignorePath, kept.join('\n'), 'utf8');
  console.log(c.green('✓ updated') + ': .gitignore — removed legacy entries (knowledge in .ai/ is now committed)');
}

function upgrade({ dryRun, fixGitignoreFlag }) {
  console.log(`\n${c.bold('Upgrading to autonomous-init v2')} ${c.gray('(existing files are never overwritten)')}\n`);
  for (const t of collectTemplates()) {
    writeFile(t.dest, fs.readFileSync(t.src, 'utf8'), { force: false, dryRun });
  }
  if (fixGitignoreFlag) fixGitignore({ dryRun });
  updateGitignore({ dryRun });
  makeScriptsExecutable({ dryRun });
  if (!dryRun) {
    console.log(`\n${c.green(c.bold('Upgrade done.'))}`);
    console.log(c.gray('  If .ai/ was previously gitignored, run with --fix-gitignore and commit .ai/ —'));
    console.log(c.gray('  knowledge must be versioned. Then run a learner-mode session to build cards.\n'));
  }
}

function init({ force, dryRun }) {
  if (dryRun) {
    console.log(`\n${c.bold('Dry run — no files will be written:')}\n`);
  } else {
    console.log();
  }

  for (const t of collectTemplates()) {
    writeFile(t.dest, fs.readFileSync(t.src, 'utf8'), { force, dryRun });
  }

  updateGitignore({ dryRun });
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
const command = args.find(a => !a.startsWith('-')) || 'init';

if (has('--help', '-h')) {
  showHelp();
} else if (has('--version', '-v')) {
  showVersion();
} else if (has('--modes')) {
  showModes();
} else if (command === 'upgrade') {
  upgrade({ dryRun: has('--dry-run'), fixGitignoreFlag: has('--fix-gitignore') });
} else {
  init({
    force:  has('--force', '-f'),
    dryRun: has('--dry-run'),
  });
}
