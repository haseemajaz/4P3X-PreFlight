// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pack, unpack } from '../web/archive.mjs';
const file = (name, text = 'x') => ({ name, data: new TextEncoder().encode(text) });
const folder = mkdtempSync(join(tmpdir(), 'rc-cli-'));
process.on('exit', () => rmSync(folder, { recursive: true, force: true }));
copyFileSync('4p3x-preflight.mjs', join(folder, '4p3x-preflight.mjs'));
async function save(name, files) {
  writeFileSync(join(folder, name), new Uint8Array(await pack(files).arrayBuffer()));
}
await save('candidate.zip', [file('demo/index.html', 'x'.repeat(1500))]);
await save('base.zip', [file('index.html')]);
await save('deps.zip', [file('package.json', '{"dependencies":{"private_module":"1"}}')]);
await save('old.zip', [file('package.json', '{')]);
await save('sensitive.zip', [file('.env', 'secret-example')]);
function run(...args) {
  return spawnSync(process.execPath, ['4p3x-preflight.mjs', ...args], {
    encoding: 'utf8',
    cwd: folder,
    env: { ...process.env, RC_BUDGET_KB: '5000' },
  });
}
test('standalone CLI in an empty project has help and version', () => {
  assert.match(run('--help').stdout, /--freeze-deps/);
  assert.equal(run('-v').stdout.trim(), '4.3.0');
});
for (const args of [
  ['--strict', '--strict', 'base.zip'],
  ['--budget-kb', '-1', 'base.zip'],
  ['base.zip', '--max-growth-kb', '0'],
  ['--freeze-deps', 'base.zip'],
  ['base.zip', '--unknown'],
  ['--help', 'base.zip'],
  ['--budget-kb=12e2', 'base.zip'],
  ['missing-sensitive.zip'],
]) {
  test('reject bad inputs ' + args.join(' '), () => {
    const result = run(...args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert(!result.stderr.includes(folder));
    assert(!result.stderr.includes('missing-sensitive'));
  });
}
test('strict catches missing PWA evidence while default allows a non-PWA', () => {
  assert.equal(run('base.zip').status, 0);
  assert.equal(run('base.zip', '--strict').status, 1);
});
test('growth compares candidate to baseline in the right direction', () => {
  assert.equal(run('candidate.zip', 'base.zip', '--max-growth-kb', '1').status, 1);
  assert.equal(run('base.zip', 'candidate.zip', '--max-growth-kb', '0').status, 0);
});
test('freeze checks changed declarations and unreadable baseline', () => {
  for (const name of ['base.zip', 'old.zip']) {
    const result = run('deps.zip', name, '--freeze-deps');
    assert.equal(result.status, 1);
    assert(!result.stdout.includes('private_module'));
  }
});
test('static eligibility follows explicit unwrap and budget controls', () => {
  const r = run('candidate.zip', '--unwrap', '--budget-kb', '1');
  assert.equal(r.status, 1);
  assert.equal(JSON.parse(r.stdout).staticFilter, 'passed');
});
test('text output withholds paths and secret content', () => {
  const r = run('sensitive.zip', '--text');
  assert.equal(r.status, 1);
  assert.match(r.stdout, /REVIEW/);
  assert(!/sensitive.zip|\.env|secret-example/.test(r.stdout));
});
test('refuse file and folder shadows in both orders', async () => {
  const files = [file('A'), file('a/item.txt')];
  await assert.rejects(unpack(pack(files)));
  await assert.rejects(unpack(pack(files.reverse())));
});
test('refuse direction controls in paths', () => assert.throws(() => pack([file('a\u202Etxt')])));
