// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
import { createServer } from 'node:http';
import { readFile, appendFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { inventory, api, command } from './providers.mjs';
import { batch, support } from './web/policy.mjs';
const cfg = JSON.parse(process.env.RC_ACCOUNTS || '[]');
if (
  !Array.isArray(cfg) ||
  new Set(cfg.map((c) => c.label)).size !== cfg.length ||
  cfg.some((c) => !Object.hasOwn(support, c.provider) || !c.label || !c.token)
)
  throw Error('Invalid profiles');
const origin = 'http://127.0.0.1:4173',
  assets = [
    'workbench.mjs',
    'release.mjs',
    'archive.mjs',
    'direct.mjs',
    'read.mjs',
    'index.html',
    'style.css',
    'app.mjs',
    'policy.mjs',
    'pwa.mjs',
    'sw.js',
    'core.mjs',
    'manifest.json',
    'icon-192.png',
    'icon-512.png',
  ];
let current = [],
  pending,
  busy = false;
const log = async (entry) =>
  appendFile('audit.ndjson', JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n', {
    mode: 0o600,
  });
async function sync() {
  const sets = await Promise.all(cfg.map((c) => inventory(c)));
  return sets.flat();
}
async function run(x) {
  if (x.op === 'inspect') {
    const { provider, token, scope, project, environment, service, pin } = x.profile;
    if (!Object.hasOwn(support, provider) || typeof token !== 'string' || !token) throw Error();
    return {
      rows: await inventory({
        label: 'vault',
        provider,
        token,
        scope,
        project,
        environment,
        service,
        pin,
      }),
    };
  }
  if (x.op === 'refresh') {
    pending = null;
    current = [];
    current = await sync();
    return {
      rows: current,
      accounts: cfg.map((c) => ({
        label: c.label,
        provider: c.provider,
        actions: c.actions || [],
      })),
    };
  }
  if (x.op === 'plan') {
    pending = null;
    let targets = batch(current, x.ids, x.action);
    if (x.action === 'Delete' && targets.some((r) => r.type !== 'Deployment'))
      throw Error('Resource or action outside server permissions');
    for (const r of targets) {
      const c = cfg.find((c) => c.label === r.account);
      if (
        !Array.isArray(c.actions) ||
        !c.actions.includes(x.action) ||
        !c.allowIds?.some?.((id) => id === r.id)
      )
        throw Error('Resource or action outside server permissions');
      command(c, r, x.action);
    }
    const id = randomUUID();
    pending = {
      targets,
      action: x.action,
      id,
      phrase: x.action.toUpperCase() + ' ' + targets.length + ' ' + id.slice(0, 6),
      expires: Date.now() + 90000,
    };
    await log({ event: 'planned', id, action: x.action, keys: x.ids });
    return pending;
  }
  if (x.op !== 'execute') throw Error('Invalid request');
  const p = pending;
  pending = null;
  if (!p || x.id !== p.id || x.phrase !== p.phrase || Date.now() > p.expires)
    throw Error('Invalid or expired approval');
  current = [];
  const fresh = await sync();
  const check = batch(
    fresh,
    p.targets.map((r) => r.key),
    p.action,
  );
  if (JSON.stringify(check) !== JSON.stringify(p.targets) || Date.now() > p.expires)
    throw Error('Resources changed or plan expired');
  await log({ event: 'approved', id: p.id });
  let results = [];
  for (const r of check) {
    const c = cfg.find((c) => c.label === r.account);
    if (Date.now() > p.expires) break;
    await log({ event: 'dispatch', id: p.id, key: r.key });
    try {
      await api(c, ...command(c, r, p.action));
      results.push({ key: r.key, result: 'Request accepted. Refresh to verify.' });
    } catch {
      results.push({ key: r.key, result: 'Unconfirmed. Check provider before retrying.' });
      await log(results.at(-1));
      break;
    }
    await log(results.at(-1));
  }
  return { results, unattempted: check.length - results.length };
}
createServer(async (req, res) => {
  const send = (n, s) => {
    res.statusCode = n;
    res.end(s);
  };
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' blob:; connect-src 'self' https: https://api.github.com https://gitlab.com https://api.bitbucket.org https://api.vercel.com https://api.netlify.com https://api.cloudflare.com https://api.render.com https://backboard.railway.com; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
  );
  if (req.headers.host !== '127.0.0.1:4173') return send(403, 'Denied');
  if (req.url === '/control') {
    res.setHeader('Content-Type', 'application/json');
    if (
      req.method !== 'POST' ||
      req.headers.origin !== origin ||
      req.headers['content-type'] !== 'application/json' ||
      req.headers['x-rc'] !== '2'
    )
      return send(403, '{}');
    if (busy) return send(409, '{}');
    busy = true;
    try {
      let b = '';
      for await (const chunk of req) {
        b += chunk;
        if (b.length > 16000) throw Error('Large request');
      }
      send(200, JSON.stringify(await run(JSON.parse(b))));
    } catch (e) {
      const message =
        /^(Provider HTTP \d+|Resource or action outside server permissions|Invalid or expired approval|Resources changed or plan expired)$/.test(
          e.message,
        )
          ? e.message
          : 'Operation blocked or incomplete. Check provider and refresh.';
      await log({ event: 'blocked', message }).catch(() => {});
      send(400, JSON.stringify({ error: message }));
    } finally {
      busy = false;
    }
    return;
  }
  const name = req.url === '/' ? 'index.html' : req.url.slice(1);
  if (req.method !== 'GET' || !assets.includes(name)) return send(404, '');
  res.setHeader(
    'Content-Type',
    {
      html: 'text/html',
      mjs: 'text/javascript',
      js: 'text/javascript',
      css: 'text/css',
      png: 'image/png',
      json: 'application/json',
    }[name.split('.').pop()],
  );
  send(200, await readFile(new URL('./web/' + name, import.meta.url)));
}).listen(4173, '127.0.0.1', () => console.log(origin));
