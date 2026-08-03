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

function tmpdir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'autoinit-'));
}

function run(args, cwd) {
  return execFileSync(process.execPath, [CLI].concat(args), { cwd, encoding: 'utf8' });
}

// ── Tests ────────────────────────────────────────────────────────────────────

test('--version matches package.json', () => {
  assert.strictEqual(run(['--version'], tmpdir()).trim(), pkg.version);
});

// ── Summary ──────────────────────────────────────────────────────────────────
console.log(`\n${count - failures}/${count} passed`);
if (failures) process.exit(1);
