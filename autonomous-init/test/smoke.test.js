#!/usr/bin/env node
// Smoke tests for autonomous-init. Plain node, no framework (Node >=14).
const { execFileSync } = require('child_process');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PKG_DIR = path.resolve(__dirname, '..');
const CLI = path.join(PKG_DIR, 'index.js');
const pkg = require(path.join(PKG_DIR, 'package.json'));

let failures = 0;
let count = 0;

function test(name, fn) {
  count++;
  try {
    fn();
    console.log(`ok ${count} - ${name}`);
  } catch (e) {
    failures++;
    console.error(`not ok ${count} - ${name}\n  ${e.message}`);
  }
}

const tmpdirs = [];
function tmpdir() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'autoinit-'));
  tmpdirs.push(d);
  return d;
}

function run(args, cwd) {
  return execFileSync(process.execPath, [CLI].concat(args), { cwd, encoding: 'utf8' });
}

// ── Tests ────────────────────────────────────────────────────────────────────

test('--version matches package.json', () => {
  assert.strictEqual(run(['--version'], tmpdir()).trim(), pkg.version);
});

test('init scaffolds the v1 file set', () => {
  const dir = tmpdir();
  run([], dir);
  const expect = [
    'CLAUDE.md', 'AGENTS.md', '.claudeignore',
    '.ai/core/project_summary.md', '.ai/core/architecture.md', '.ai/core/conventions.md',
    '.ai/knowledge/decisions.md', '.ai/knowledge/glossary.md',
    '.ai/state/active_context.md', '.ai/state/tasks.md', '.ai/state/bugs.md',
    '.ai/state/plan.md', '.ai/state/last_run.md',
    '.ai/modes/overlord.md', '.ai/modes/architect.md', '.ai/modes/reviewer.md',
    '.ai/modes/debugger.md', '.ai/modes/planner.md',
    '.ai/scripts/auto-start.sh', '.ai/scripts/detect-mode.sh', '.ai/scripts/select-task.sh',
    '.ai/scripts/build-context.sh', '.ai/scripts/commit-and-advance.sh',
  ];
  for (const f of expect) {
    assert.ok(fs.existsSync(path.join(dir, f)), `missing ${f}`);
  }
});

test('scripts are path-safe (cd to repo root)', () => {
  const dir = tmpdir();
  run([], dir);
  const s = fs.readFileSync(path.join(dir, '.ai/scripts/detect-mode.sh'), 'utf8');
  assert.ok(s.includes('git rev-parse --show-toplevel'), 'missing repo-root cd');
});

test('--dry-run writes nothing', () => {
  const dir = tmpdir();
  const out = run(['--dry-run'], dir);
  assert.ok(out.includes('[create]'));
  assert.ok(!fs.existsSync(path.join(dir, 'CLAUDE.md')));
  assert.ok(!fs.existsSync(path.join(dir, '.ai')));
});

test('re-run without --force skips existing files', () => {
  const dir = tmpdir();
  run([], dir);
  fs.writeFileSync(path.join(dir, 'CLAUDE.md'), 'USER EDIT');
  const out = run([], dir);
  assert.ok(out.includes('skipped'), 'expected skip notice');
  assert.strictEqual(fs.readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8'), 'USER EDIT');
});

test('gitignore gets only machine-local state entries', () => {
  const dir = tmpdir();
  fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\n');
  run([], dir);
  const gi = fs.readFileSync(path.join(dir, '.gitignore'), 'utf8');
  assert.ok(gi.includes('.ai/state/active_context.md'), 'missing active_context entry');
  assert.ok(gi.includes('.ai/state/last_run.md'), 'missing last_run entry');
  const lines = gi.split('\n').map(l => l.trim());
  assert.ok(!lines.includes('.ai/'), '.ai/ must NOT be gitignored — knowledge is committed');
  assert.ok(!lines.includes('CLAUDE.md'), 'CLAUDE.md must NOT be gitignored');
});

test('init scaffolds v2 knowledge layer', () => {
  const dir = tmpdir();
  run([], dir);
  for (const f of ['.ai/index.md', '.ai/knowledge/codebase/_map.md', '.ai/knowledge/answers.md', '.ai/modes/learner.md']) {
    assert.ok(fs.existsSync(path.join(dir, f)), `missing ${f}`);
  }
  const agentsMd = fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8');
  assert.ok(agentsMd.includes('Read Protocol'), 'AGENTS.md missing Read Protocol');
  assert.ok(agentsMd.includes('Learn Protocol'), 'AGENTS.md missing Learn Protocol');
  assert.ok(agentsMd.includes('.ai/index.md'), 'AGENTS.md must boot from .ai/index.md');
  const learner = fs.readFileSync(path.join(dir, '.ai/modes/learner.md'), 'utf8');
  assert.ok(learner.includes('learn.json'), 'learner mode must define learn.json');
  assert.ok(learner.includes('paths:'), 'learner mode must define card frontmatter');
});

test('AGENTS.md is the brain; CLAUDE.md points at it', () => {
  const dir = tmpdir();
  run([], dir);
  const agentsMd = fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8');
  assert.ok(agentsMd.includes('File Size Protocol'), 'AGENTS.md missing File Size Protocol');
  const claudeMd = fs.readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8');
  assert.ok(claudeMd.includes('AGENTS.md'), 'CLAUDE.md must reference AGENTS.md');
  assert.ok(claudeMd.split('\n').length <= 10, 'CLAUDE.md must stay a thin pointer');
});

test('growing templates carry sharding notes', () => {
  const dir = tmpdir();
  run([], dir);
  const answers = fs.readFileSync(path.join(dir, '.ai/knowledge/answers.md'), 'utf8');
  assert.ok(answers.includes('.ai/knowledge/answers/'), 'answers.md missing shard target');
  const decisions = fs.readFileSync(path.join(dir, '.ai/knowledge/decisions.md'), 'utf8');
  assert.ok(decisions.includes('.ai/knowledge/decisions/'), 'decisions.md missing shard target');
  const tasks = fs.readFileSync(path.join(dir, '.ai/state/tasks.md'), 'utf8');
  assert.ok(tasks.includes('.ai/state/tasks/archive.md'), 'tasks.md missing shard target');
});

function gitRepo(dir) {
  const g = (cmd) => execFileSync('git', cmd, { cwd: dir, encoding: 'utf8' }).trim();
  g(['init', '-q']);
  g(['config', 'user.email', 'test@test.local']);
  g(['config', 'user.name', 'Test']);
  return g;
}

test('stale.sh reports not-learned when learn.json is missing', () => {
  const dir = tmpdir();
  const g = gitRepo(dir);
  run([], dir);
  g(['add', '-A']); g(['commit', '-q', '-m', 'init']);
  const out = execFileSync('bash', ['.ai/scripts/stale.sh'], { cwd: dir, encoding: 'utf8' });
  assert.ok(out.includes('not learned yet'), out);
});

test('stale.sh flags cards whose paths changed and reports unmapped files', () => {
  const dir = tmpdir();
  const g = gitRepo(dir);
  run([], dir);
  fs.mkdirSync(path.join(dir, 'src/auth'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src/auth/login.js'), 'x');
  fs.writeFileSync(path.join(dir, '.ai/knowledge/codebase/auth.md'),
    '---\npaths: [src/auth/**]\nlearned_at: x\nconfidence: high\n---\n# Auth\n');
  g(['add', '-A']); g(['commit', '-q', '-m', 'learned state']);
  const sha = g(['rev-parse', 'HEAD']);
  fs.writeFileSync(path.join(dir, '.ai/state/learn.json'), `{"commit": "${sha}"}`);
  // change a mapped file and an unmapped file, commit
  fs.writeFileSync(path.join(dir, 'src/auth/login.js'), 'changed');
  fs.writeFileSync(path.join(dir, 'orphan.js'), 'y');
  g(['add', '-A']); g(['commit', '-q', '-m', 'changes']);
  const out = execFileSync('bash', ['.ai/scripts/stale.sh'], { cwd: dir, encoding: 'utf8' });
  assert.ok(out.includes('stale: .ai/knowledge/codebase/auth.md'), out);
  assert.ok(out.includes('unmapped: orphan.js'), out);
});

test('stale.sh reports up-to-date when nothing changed', () => {
  const dir = tmpdir();
  const g = gitRepo(dir);
  run([], dir);
  g(['add', '-A']); g(['commit', '-q', '-m', 'init']);
  const sha = g(['rev-parse', 'HEAD']);
  fs.writeFileSync(path.join(dir, '.ai/state/learn.json'), `{"commit": "${sha}"}`);
  const out = execFileSync('bash', ['.ai/scripts/stale.sh'], { cwd: dir, encoding: 'utf8' });
  assert.ok(out.includes('up to date'), out);
});

test('stale.sh matches path segments, not raw prefixes', () => {
  const dir = tmpdir();
  const g = gitRepo(dir);
  run([], dir);
  fs.mkdirSync(path.join(dir, 'src/auth'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'src/authorization'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src/auth/login.js'), 'x');
  fs.writeFileSync(path.join(dir, 'src/authorization/other.js'), 'x');
  fs.writeFileSync(path.join(dir, '.ai/knowledge/codebase/auth.md'),
    '---\npaths: [src/auth/**]\nlearned_at: x\nconfidence: high\n---\n# Auth\n');
  g(['add', '-A']); g(['commit', '-q', '-m', 'learned state']);
  const sha = g(['rev-parse', 'HEAD']);
  fs.writeFileSync(path.join(dir, '.ai/state/learn.json'), `{"commit": "${sha}"}`);
  // change a file in an unrelated sibling directory whose name shares a prefix
  fs.writeFileSync(path.join(dir, 'src/authorization/other.js'), 'changed');
  g(['add', '-A']); g(['commit', '-q', '-m', 'changes']);
  const out = execFileSync('bash', ['.ai/scripts/stale.sh'], { cwd: dir, encoding: 'utf8' });
  assert.ok(!out.includes('stale: .ai/knowledge/codebase/auth.md'), out);
  assert.ok(out.includes('unmapped: src/authorization/other.js'), out);
});

test('stale.sh ignores paths-shaped lines after the frontmatter block', () => {
  const dir = tmpdir();
  const g = gitRepo(dir);
  run([], dir);
  fs.mkdirSync(path.join(dir, 'src/auth'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'src/other'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src/auth/login.js'), 'x');
  fs.writeFileSync(path.join(dir, 'src/other/util.js'), 'x');
  // card body contains a horizontal rule followed by a paths:-shaped example line
  fs.writeFileSync(path.join(dir, '.ai/knowledge/codebase/auth.md'),
    '---\npaths: [src/auth/**]\nlearned_at: x\nconfidence: high\n---\n# Auth\nbody text\n\n---\n\npaths: [src/other/**]\nmore body text\n');
  g(['add', '-A']); g(['commit', '-q', '-m', 'learned state']);
  const sha = g(['rev-parse', 'HEAD']);
  fs.writeFileSync(path.join(dir, '.ai/state/learn.json'), `{"commit": "${sha}"}`);
  fs.writeFileSync(path.join(dir, 'src/other/util.js'), 'changed');
  g(['add', '-A']); g(['commit', '-q', '-m', 'changes']);
  const out = execFileSync('bash', ['.ai/scripts/stale.sh'], { cwd: dir, encoding: 'utf8' });
  assert.ok(!out.includes('stale: .ai/knowledge/codebase/auth.md'), out);
  assert.ok(out.includes('unmapped: src/other/util.js'), out);
});

test('learn-status.sh reports oversized .ai markdown files', () => {
  const dir = tmpdir();
  const g = gitRepo(dir);
  run([], dir);
  const big = new Array(220).fill('line of accumulated knowledge').join('\n') + '\n';
  fs.writeFileSync(path.join(dir, '.ai/knowledge/answers.md'), big);
  g(['add', '-A']); g(['commit', '-q', '-m', 'init']);
  const out = execFileSync('bash', ['.ai/scripts/learn-status.sh'], { cwd: dir, encoding: 'utf8' });
  assert.ok(/oversized: \.ai\/knowledge\/answers\.md \(\d+ lines\)/.test(out), out);
});

test('learn-status.sh reports card count and last learn', () => {
  const dir = tmpdir();
  const g = gitRepo(dir);
  run([], dir);
  g(['add', '-A']); g(['commit', '-q', '-m', 'init']);
  const out = execFileSync('bash', ['.ai/scripts/learn-status.sh'], { cwd: dir, encoding: 'utf8' });
  assert.ok(out.includes('cards: 0'), out);
  assert.ok(out.includes('last learn: never'), out);
});

test('upgrade adds missing v2 files without touching existing ones', () => {
  const dir = tmpdir();
  run([], dir);
  fs.writeFileSync(path.join(dir, 'CLAUDE.md'), 'USER EDIT');
  fs.unlinkSync(path.join(dir, '.ai/index.md')); // simulate v1 project
  const out = run(['upgrade'], dir);
  assert.ok(fs.existsSync(path.join(dir, '.ai/index.md')), 'upgrade must add missing files');
  assert.strictEqual(fs.readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8'), 'USER EDIT', 'upgrade must never overwrite');
  assert.ok(out.toLowerCase().includes('upgrade'), out);
});

test('upgrade --fix-gitignore removes legacy entries, keeps others', () => {
  const dir = tmpdir();
  fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\n.ai/\nCLAUDE.md\n.claudeignore\n');
  run(['upgrade', '--fix-gitignore'], dir);
  const lines = fs.readFileSync(path.join(dir, '.gitignore'), 'utf8').split('\n').map(l => l.trim());
  assert.ok(lines.includes('node_modules/'), 'must keep unrelated entries');
  assert.ok(!lines.includes('.ai/'), 'must remove .ai/');
  assert.ok(!lines.includes('CLAUDE.md'), 'must remove CLAUDE.md');
  assert.ok(!lines.includes('.claudeignore'), 'must remove .claudeignore');
  assert.ok(lines.includes('.ai/state/active_context.md'), 'must add machine-local entries');
});

test('upgrade with no .ai/ behaves as init', () => {
  const dir = tmpdir();
  run(['upgrade'], dir);
  assert.ok(fs.existsSync(path.join(dir, '.ai/index.md')));
  assert.ok(fs.existsSync(path.join(dir, 'CLAUDE.md')));
});

test('--modes lists learner mode', () => {
  const out = run(['--modes'], tmpdir());
  assert.ok(out.includes('learner'), out);
});

// ── Summary ──────────────────────────────────────────────────────────────────
console.log(`\n${count - failures}/${count} passed`);

for (const d of tmpdirs) {
  try {
    if (typeof fs.rmSync === 'function') {
      fs.rmSync(d, { recursive: true, force: true });
    } else {
      fs.rmdirSync(d, { recursive: true });
    }
  } catch (_) { /* best-effort cleanup */ }
}

if (failures) process.exit(1);
