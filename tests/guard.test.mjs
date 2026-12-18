// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { guard, batch, support } from '../web/policy.mjs';
import { command, inventory } from '../providers.mjs';
const repo = {
  provider: 'GitHub',
  key: 'a',
  id: '1',
  type: 'Repository',
  name: 'example/demo',
  private: false,
  state: 'Active',
};
for (const [key, value] of Object.entries({ private: true, locked: true, state: 'Archived' }))
  test('reject ' + key, () =>
    assert.throws(() => batch([{ ...repo, [key]: value }], ['a'], 'Delete')),
  );
for (const target of ['production', 'unknown', null])
  test('protect ' + target, () =>
    assert.ok(guard({ provider: 'Vercel', type: 'Deployment', target }, 'Delete')),
  );
test('bulk limits, duplicates, missing IDs', () => {
  for (const ids of [[], ['a', 'a'], ['b'], Array.from({ length: 21 }, (_, i) => i)])
    assert.throws(() => batch([repo], ids, 'Delete'));
});
test('invalid paths blocked', () =>
  assert.throws(() => command({ provider: 'GitHub' }, { ...repo, name: '../x' }, 'Archive')));
test('provider routes for every supported action', () => {
  for (const [provider, types] of Object.entries(support))
    for (const [type, actions] of Object.entries(types))
      for (const a of actions) {
        const [url, verb] = command(
          { provider, scope: 'test', project: 'test' },
          { ...repo, type, parent: 'test' },
          a,
        );
        assert.ok(!url.includes('undefined'));
        assert.ok(['POST', 'DELETE', 'PATCH'].includes(verb));
      }
});
for (const provider of Object.keys(support))
  test(provider + ' fixture listing', async () => {
    const x = {
      id: '1',
      uid: 'v1',
      uuid: 'b1',
      name: 'sample',
      full_name: 'a/b',
      path_with_namespace: 'a/b',
      token: 'REDACTME',
    };
    const out = await inventory(
      {
        provider,
        label: 'test',
        scope: 'org',
        project: 'site',
        service: 'svc',
        environment: 'env',
      },
      async () =>
        ({
          GitHub: [x],
          GitLab: [x],
          Bitbucket: { values: [x] },
          Vercel: { projects: [x], deployments: [{ ...x, id: undefined }] },
          Netlify: [x],
          Cloudflare: { result: [x] },
          Render: [{ service: x }],
          Railway: {
            data: { deployments: { edges: [{ node: x }], pageInfo: { hasNextPage: false } } },
          },
        })[provider],
    );
    assert.ok(out.length);
    assert.ok(!JSON.stringify(out).includes('REDACTME'));
  });
for (const parent of ['1', undefined])
  test('deny parent deletion with deployment ' + parent, () => {
    const project = { ...repo, provider: 'Vercel', type: 'Project' };
    assert.throws(
      () => batch([project, { type: 'Deployment', parent, target: 'production' }], ['a'], 'Delete'),
      /Parent deletion blocked/,
    );
  });
test('Vercel live connector response format, preview redeploy and production denial', async () => {
  const c = { provider: 'Vercel', label: 'check', pin: 'prj_1' };
  const rows = await inventory(c, async (_, url) =>
    url.startsWith('/v9/')
      ? {
          projects: [
            { id: 'prj_1', name: 'demo' },
            { id: 'other', name: 'elsewhere' },
          ],
        }
      : {
          deployments: [
            { id: 'p', name: 'demo', state: 'READY', target: null },
            { id: 'prod', name: 'demo', state: 'READY', target: 'production' },
          ],
        },
  );
  assert.equal(rows.length, 3);
  assert.deepEqual(command(c, rows[1], 'Redeploy')[2], {
    deploymentId: 'p',
    name: 'demo',
    project: 'prj_1',
  });
  assert.throws(() => batch(rows, [rows[2].key], 'Delete'));
});
test('block cross-site Netlify deploy and limit requests to pinned site', async () => {
  const calls = [];
  await assert.rejects(
    inventory({ provider: 'Netlify', label: 'check', pin: 'one' }, async (_, url) => {
      calls.push(url);
      return url.startsWith('/sites?')
        ? [
            { id: 'two', name: 'bar' },
            { id: 'one', name: 'foo' },
          ]
        : [{ site_id: 'two', id: 'unrelated' }];
    }),
    /Site mismatch/,
  );
  assert.equal(calls.length, 2);
  assert.match(calls[1], /^\/sites\/one\//);
});
test('GitHub pin does not fall back to another repository', async () => {
  await assert.rejects(
    inventory({ provider: 'GitHub', label: 'check', pin: '77' }, async () => [
      { id: 42, full_name: 'demo/other' },
    ]),
    /Pinned/,
  );
});
test('Netlify published production example is protected', async () => {
  const rows = await inventory({ provider: 'Netlify', label: 'check' }, async (_, url) =>
    url.startsWith('/sites?')
      ? [{ id: 'test', name: 'demo' }]
      : [{ id: 'prod', site_id: 'test', context: 'production', state: 'ready' }],
  );
  assert.throws(() => batch(rows, [rows[1].key], 'Delete'), /Production/);
});
test('conflicting Vercel deployment identities fail closed', async () => {
  await assert.rejects(
    inventory({ provider: 'Vercel', label: 'demo' }, async () => ({
      projects: [],
      deployments: [{ id: 'wrong', uid: 'correct', name: 'example' }],
    })),
    /Conflicting/,
  );
});
