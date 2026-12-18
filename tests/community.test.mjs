// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import extension from '../extension.cjs';
import { formatDiagnostic } from '../web/release.mjs';
const temp = mkdtempSync(join(tmpdir(), 'community-'));
process.on('exit', () => rmSync(temp, { force: true, recursive: true }));
function action(candidate, extras = {}) {
  const output = join(temp, 'result');
  writeFileSync(output, '');
  const result = spawnSync(process.execPath, ['action.cjs'], {
    encoding: 'utf8',
    env: {
      GITHUB_WORKSPACE: process.cwd(),
      GITHUB_OUTPUT: output,
      INPUT_CANDIDATE: candidate,
      ...extras,
    },
  });
  const logged = readFileSync(output, 'utf8').trim().split('\n');
  assert.equal(logged.length, 2);
  assert.deepEqual(JSON.parse(result.stdout), JSON.parse(logged[1].slice(7)));
  return result;
}
for (const [sample, status] of [
  ['fixed', 0],
  ['manifest', 1],
  ['broken', 1],
  ['private', 1],
])
  test('GitHub action and extension agree with CLI · ' + sample, async () => {
    const zip = 'docs/sample-' + sample + '.zip';
    const result = action(zip, { INPUT_STRICT: 'true' });
    assert.equal(result.status, status);
    const report = await extension.inspectZip({ scheme: 'file', fsPath: resolve(zip) }, true);
    assert.deepEqual(report, JSON.parse(result.stdout));
    const cli = spawnSync(process.execPath, ['4p3x-preflight.mjs', zip, '--strict', '--markdown'], {
      encoding: 'utf8',
    });
    assert.equal(cli.status, status);
    assert.equal(cli.stdout.trim(), formatDiagnostic(report));
    assert(!cli.stdout.includes('debug.log'));
  });
for (const path of [
  '../file.zip',
  '/tmp.zip',
  'docs/../sample.zip',
  '--help',
  'x\nverdict=PASS.zip',
])
  test('Action rejects untrusted path ' + JSON.stringify(path), () =>
    assert.equal(action(path).status, 2),
  );
test('Action refuses invalid settings and enforces growth', () => {
  assert.equal(
    action('docs/sample-fixed.zip', { INPUT_GROWTH: '0', INPUT_BASELINE: 'docs/sample-broken.zip' })
      .status,
    1,
  );
  assert.equal(action('docs/sample-fixed.zip', { INPUT_STRICT: '1' }).status, 2);
});
test('Action rejects symlinks', () => {
  symlinkSync(resolve('docs/sample-fixed.zip'), join(temp, 'link.zip'));
  assert.equal(action('link.zip', { GITHUB_WORKSPACE: temp }).status, 2);
});
test('Extension refuses remote locations', async () =>
  await assert.rejects(extension.inspectZip({ scheme: 'https', fsPath: 'private.zip' }, true)));
test('Markdown excludes arbitrary strings', () => {
  const r = formatDiagnostic({
    verdict: 'leak',
    policy: {},
    files: 'leak',
    staticFilter: 'leak',
    findings: [],
    secret: 'leak',
  });
  assert(!r.includes('leak'));
});
test('CLI rejects conflicting output switches', () =>
  assert.equal(
    spawnSync(process.execPath, [
      '4p3x-preflight.mjs',
      'docs/sample-fixed.zip',
      '--markdown',
      '--text',
    ]).status,
    2,
  ));

test('Legacy CLI and branded standalone CLI remain interchangeable', () => {
  assert.deepEqual(readFileSync('repocleaner.mjs'), readFileSync('4p3x-preflight.mjs'));
  const bins = JSON.parse(readFileSync('package.json')).bin;
  assert.equal(bins.repocleaner, bins['4p3x-preflight']);
  assert.equal(Object.hasOwn(bins, 'preflight'), false);
});

test('Branded pages, manifests and documentation use the current GitHub routes', () => {
  for (const path of [
    'web/index.html',
    'web/manifest.json',
    'docs/index.html',
    'README.md',
    'extension.json',
    'action.yml',
  ]) {
    const page = readFileSync(path, 'utf8');
    assert.ok(page.includes('4P3X PreFlight™'), path);
    assert.doesNotMatch(page, /RepoCleaner-v4|REPOCLEANER/);
  }
});

test('Existing vault namespace, PWA scope and header remain compatible', () => {
  const entry = readFileSync('web/app.mjs', 'utf8');
  assert.ok(entry.includes('RepoCleaner.vault.1'));
  assert.ok(entry.includes("'X-RC': '2'"));
  assert.equal(JSON.parse(readFileSync('web/manifest.json')).id, './');
  assert.ok(readFileSync('web/workbench.mjs', 'utf8').includes('RC04'));
});
