// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pack } from '../web/archive.mjs';
import {
  reviewCopy,
  compareReleases,
  firstChange,
  releaseSummary,
  assessRelease,
} from '../web/release.mjs';
const file = (name, text = 'data') => ({ name, data: new TextEncoder().encode(text) });
const html = file('index.html', '<title>Example</title>');
test('01 · wrapper opt-in preserves originals and refuses ambiguous or protected roots', async () => {
  const src = [file('project-main/index.html')];
  assert.equal((await reviewCopy(src)).report.eligible, false);
  assert.equal((await reviewCopy(src, true)).report.eligible, true);
  assert.equal(src[0].name, 'project-main/index.html');
  for (const list of [
    [...src, file('sibling.txt')],
    [file('.git/index.html')],
    [file('functions/index.html')],
  ])
    assert.equal((await reviewCopy(list, true)).unwrapped, false);
});
test('02 · moved files require a unique removed and added content pair', async () => {
  const a = await reviewCopy([file('a.js')]),
    b = await reviewCopy([file('b.js')]),
    c = await reviewCopy([file('b.js'), file('c.js')]);
  assert.deepEqual(compareReleases(a, b).moves, ['a.js → b.js']);
  assert.deepEqual(compareReleases(a, c).moves, []);
});
test('03 · changed lines cap output, skip binary and withhold secrets in either version', async () => {
  const a = await reviewCopy([file('a.txt', 'ok\none')]);
  for (const [value, re] of [
    ['ok\ntwo', /line 2/],
    ['password=syntheticsecret', /hidden/],
    ['\0binary', /Binary/],
    ['x'.repeat(120001), /120 KB/],
  ]) {
    const b = await reviewCopy([file('a.txt', value)]);
    assert.match(firstChange(a, b, 'a.txt'), re);
  }
});
test('04 · size limit rejects invalid numbers and measures expanded bytes', async () => {
  const copy = await reviewCopy([file('a.txt', 'x'.repeat(1001))]);
  for (const b of [0, NaN, 1.5, Infinity, 12001]) assert.throws(() => releaseSummary(copy, b));
  assert.equal(releaseSummary(copy, 1).overBudget, true);
  assert.equal(releaseSummary(copy, 2).overBudget, false);
});
test('05 · three identical files count two extra copies and keep all files', async () => {
  const copy = await reviewCopy(['a', 'b', 'c'].map((n) => file(n)));
  assert.equal(copy.duplicateBytes, 8);
  assert.equal(copy.files.length, 3);
});
test('06 · version change without exposing registry URLs and invalid package cannot appear clean', async () => {
  const project = (v) =>
    reviewCopy([file('package.json', JSON.stringify({ dependencies: { app: v } }))]);
  const a = await project('1'),
    b = await project('https://example.org/private');
  assert.deepEqual(compareReleases(a, b).dependencies, ['~ dependencies / app']);
  assert.equal(compareReleases(a, await reviewCopy([file('package.json', '{')])).invalid, true);
});
test('07 · check local manifest paths, missing icons and external start URLs', async () => {
  const inspect = (url) =>
    reviewCopy([
      file('index.html', '<link rel="manifest" href="manifest.json">'),
      file(
        'manifest.json',
        JSON.stringify({
          name: 'App',
          start_url: url,
          icons: [{ src: 'a.png', sizes: '192x192' }],
        }),
      ),
      file('a.png'),
    ]);
  assert.equal((await inspect('./')).manifest.length, 1);
  assert.equal((await inspect('https://example.org/')).manifest.length, 2);
});
test('08 · risky sidecars block handover and static eligibility', async () => {
  for (const path of ['token.rc4', 'src/app.js.map', 'logs/secret.ndjson', 'a.zip', '.env.local']) {
    const copy = await reviewCopy([html, file(path)]);
    assert.equal(copy.report.eligible, false);
    assert(copy.blocked.has(path));
  }
});
test('09 · count report excludes user strings, file content and fingerprints', async () => {
  const x = await reviewCopy([file('client-name.txt', 'client-data')]);
  const s = JSON.stringify(releaseSummary(x, 12, compareReleases(x, x)));
  assert(!s.includes('client'));
  assert(!s.includes(x.report.hash));
});
test('10 · command returns separate status for review findings and invalid ZIP', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rc-review-')),
    path = join(dir, 'local.zip');
  try {
    for (const [input, status] of [
      [pack([html]), 0],
      [pack([file('private.log')]), 1],
      [new Blob(['not a zip']), 2],
    ]) {
      writeFileSync(path, new Uint8Array(await input.arrayBuffer()));
      const result = spawnSync(process.execPath, ['review.mjs', path], {
        encoding: 'utf8',
        env: { ...process.env, RC_BUDGET_KB: '5000' },
      });
      assert.equal(result.status, status);
      assert(!result.stdout.includes('private.log'));
      assert(!result.stderr.includes(dir));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test('Project can inspect its own licence and ignores embedded HTML samples inside scripts', async () => {
  const x = await reviewCopy([
    html,
    file('LICENSE', 'MIT'),
    file('app.mjs', 'const fixture = \'<img src="sample.png">\';'),
  ]);
  assert(x.report.eligible);
  assert(!x.report.issues.join(' ').includes('sample.png'));
});
test('11 · dependency freezing ignores JSON key order but flags a version change', async () => {
  const project = (dependencies) =>
    reviewCopy([file('package.json', JSON.stringify({ dependencies }))]);
  const baseline = await project({ alpha: '1.0.0', beta: '2.0.0' });
  const reordered = await project({ beta: '2.0.0', alpha: '1.0.0' });
  const changed = await project({ beta: '2.0.1', alpha: '1.0.0' });
  const options = { budget: 5000, growth: null, freeze: true };
  assert.deepEqual(compareReleases(baseline, reordered).dependencies, []);
  assert.equal(assessRelease(reordered, baseline, options).verdict, 'PASS');
  assert.deepEqual(compareReleases(baseline, changed).dependencies, ['~ dependencies / beta']);
  assert.equal(assessRelease(changed, baseline, options).verdict, 'REVIEW');
});
