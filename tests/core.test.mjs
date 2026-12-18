// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalise, classify, report } from '../web/core.mjs';
const now = Date.parse('2026-12-18T00:00:00Z'),
  opts = { now, days: 90 };
const repo = {
  id: 1,
  full_name: 'demo/old',
  archived: false,
  private: false,
  fork: false,
  stargazers_count: 0,
  size: 0,
  pushed_at: '2024-01-01',
};
const dep = {
  uid: '1',
  name: 'preview',
  target: 'preview',
  state: 'ERROR',
  createdAt: 1704067200000,
};
const R = (x) => classify(normalise([x], 'repos').rows[0], opts).level;
const D = (x) => classify(normalise([x], 'deployments').rows[0], opts).level;
test('old public unstarred repo flagged only for review', () => assert.equal(R(repo), 'review'));
test('private, unknown privacy, forks, archived and stars protected', () => {
  for (const x of [
    { private: true },
    { private: undefined },
    { fork: true },
    { fork: undefined },
    { archived: true },
    { archived: undefined },
    { stargazers_count: 3 },
    { stargazers_count: undefined },
  ])
    assert.equal(R({ ...repo, ...x }), 'protected');
});
test('missing/future activity cannot be classified as old', () => {
  assert.equal(R({ ...repo, pushed_at: null }), 'unknown');
  assert.equal(R({ ...repo, pushed_at: '2030-01-01' }), 'unknown');
});
test('recent repo kept', () => assert.equal(R({ ...repo, pushed_at: '2026-12-17' }), 'keep'));
test('production deployment protected even if failed', () =>
  assert.equal(D({ ...dep, target: 'production' }), 'protected'));
test('unknown target is not a preview', () => assert.equal(D({ ...dep, target: null }), 'unknown'));
test('old failed preview review only', () => assert.equal(D(dep), 'review'));
test('successful old preview kept', () => assert.equal(D({ ...dep, state: 'READY' }), 'keep'));
test('duplicate and malformed records counted, secret fields removed', () => {
  const v = normalise([repo, repo, null, { id: 2, name: 'test', token: 'fictional' }], 'repos');
  assert.equal(v.skipped, 2);
  assert.equal(v.rows.length, 2);
  assert.ok(!JSON.stringify(v).includes('fictional'));
});
test('malformed input and excessive import reject', () => {
  assert.throws(() => normalise({}, 'repos'));
  assert.throws(() => normalise(Array(10001).fill(repo), 'repos'));
  assert.throws(() => normalise([], 'anything'));
});
test('bad thresholds fail closed', () => {
  for (const days of [0, NaN, 1.5, 3651])
    assert.throws(() => classify(normalise([repo], 'repos').rows[0], { now, days }));
});
test('projects protected; reports contain no action instructions', () => {
  const v = report([normalise([{ id: 'p', name: 'old', updatedAt: 0 }], 'projects')], opts);
  assert.equal(v.rows[0].level, 'protected');
  assert.equal(v.mode, 'read-only-review');
});
const nd = {
  id: 'nd1',
  name: 'netlify-example',
  context: 'deploy-preview',
  state: 'error',
  created_at: '2024-01-01',
};
const N = (x) => classify(normalise([x], 'netlifyDeploys').rows[0], opts).level;
test('Netlify production deploy protected even if error', () =>
  assert.equal(N({ ...nd, context: 'production' }), 'protected'));
test('Netlify ambiguous and branch contexts not candidates', () => {
  for (const context of ['branch-deploy', 'dev', null, 'preview'])
    assert.equal(N({ ...nd, context }), 'unknown');
});
test('explicit old failed Netlify Deploy Preview is review only', () =>
  assert.equal(N(nd), 'review'));
test('Netlify sites protected and private fields excluded', () => {
  const r = normalise(
    [{ id: 's1', name: 'site', updated_at: '2024-01-01', token: 'synthetic' }],
    'netlifySites',
  );
  assert.equal(classify(r.rows[0], opts).level, 'protected');
  assert.ok(!JSON.stringify(r).includes('synthetic'));
});
