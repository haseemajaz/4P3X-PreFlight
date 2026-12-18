// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
import { pack, unpack, analyseZip, sensitive } from '../web/archive.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const file = (name, text = 'test') => ({ name, data: new TextEncoder().encode(text) });
test('snapshot roundtrip and content digest', async () => {
  const items = [file('index.html'), file('images/1.png')];
  const restored = await unpack(pack(items));
  assert.deepEqual(restored, items);
  assert.equal((await analyseZip(restored)).hash, (await analyseZip(items.reverse())).hash);
});
for (const p of ['../key', '/root', 'C:/secret', 'foo//x', 'a/./x', 'test.', 'back\\slash'])
  test('unsafe archive path ' + p, () => assert.throws(() => pack([file(p)])));
test('case collision', async () =>
  assert.rejects(unpack(pack([file('logo.png'), file('Logo.png')]))));
test('checksum corruption', async () => {
  const data = new Uint8Array(await pack([file('index.html')]).arrayBuffer());
  data[41] ^= 1;
  await assert.rejects(unpack(new Blob([data])));
});
test('secret patterns and config block', async () => {
  assert.ok(sensitive('password = "notarealsecret"'));
  const r = await analyseZip([file('.env'), file('api/index.js'), file('package.json')]);
  assert.equal(r.risks.length, 1);
  assert.equal(r.blocked.length, 3);
});
test('GitHub commit comment with valid directory', async () => {
  const bytes = new Uint8Array(await pack([file('README.md')]).arrayBuffer());
  bytes[bytes.length - 2] = 40;
  assert.deepEqual(await unpack(new Blob([bytes, 'a'.repeat(40)])), [file('README.md')]);
  await assert.rejects(unpack(new Blob([bytes, 'a'.repeat(39)])));
  bytes[bytes.length - 14] = 0;
  await assert.rejects(unpack(new Blob([bytes, 'a'.repeat(40)])));
});
test('inconsistent local encryption flag', async () => {
  const bytes = new Uint8Array(await pack([file('index.html')]).arrayBuffer());
  bytes[6] |= 1;
  await assert.rejects(unpack(new Blob([bytes])));
});
for (const prefix of ['Bearer ', 'nfp_', 'vcp_'])
  test('block ' + prefix, () => assert.ok(sensitive(prefix + 'x'.repeat(24))));
