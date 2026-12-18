// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  inspectProject,
  compareArchives,
  cryptRecoveryFile,
  readOfflineInventory,
  scoreHealth,
  describeTimeline,
} from '../web/workbench.mjs';
const f = (name, s) => ({ name, data: new TextEncoder().encode(s) });
test('local dependencies, duplicate bytes and unresolved links', async () => {
  const r = await inspectProject([
    f('index.html', '<a href="lost.html">local</a>'),
    f('a.js', "import b from 'example'"),
    f('b.js', "import b from 'example'"),
  ]);
  assert.match(r.issues.join(' '), /lost.html/);
  assert.match(r.issues.join(' '), /example/);
  assert.equal(r.duplicates.length, 1);
});
test('secret stops static upload', async () =>
  assert.equal((await inspectProject([f('index.html', 'apiKey=abcdefghij')])).eligible, false));
test('compare detects added, deleted, moved and changed paths', async () => {
  const a = await inspectProject([f('a.js', '1'), f('b.js', '2')]),
    b = await inspectProject([f('a.js', '2'), f('c.js', '3')]);
  assert.deepEqual(compareArchives(a, b).slice(1), ['~ a.js', '+ c.js', '− b.js']);
});
test('recovery rejects wrong password and tamper', async () => {
  const pass = 'sample passphrase',
    b = await cryptRecoveryFile(new Blob(['hello']), pass);
  assert.equal(await (await cryptRecoveryFile(b, pass, true)).text(), 'hello');
  await assert.rejects(cryptRecoveryFile(b, pass + '!', true));
  const a = new Uint8Array(await b.arrayBuffer());
  a[34] ^= 1;
  await assert.rejects(cryptRecoveryFile(new Blob([a]), pass, true));
});
test('latest failed record does not displace ready record', () => {
  const r = {
    type: 'Deployment',
    state: 'Ready',
    target: 'production',
    activity: '2025-08-01',
    name: 'first',
  };
  assert.match(
    describeTimeline([r, { ...r, state: 'Failed', activity: '2026-01-01', name: 'second' }])[0],
    /first/,
  );
  assert.ok(scoreHealth({ ...r, state: 'Failed' }).score < scoreHealth(r).score);
});
for (const k of [
  'apps',
  'repositories',
  'files',
  'value',
  'entries',
  'sites',
  'items',
  'projects',
  'inventory',
  'releases',
])
  test('safe import ' + k, () => {
    const [r] = readOfflineInventory(
      {
        [k]: [
          {
            name: 'example',
            token: 'omit',
            url: 'https://user:omit@example.org/?private=omit',
            locked: false,
          },
        ],
      },
      'External',
    );
    assert.equal(r.locked, true);
    assert(!JSON.stringify(r).includes('omit'));
  });
test('reject arbitrary import shapes', () =>
  assert.throws(() => readOfflineInventory({ projects: [{ access_token: 'x' }] }, 'Test')));
