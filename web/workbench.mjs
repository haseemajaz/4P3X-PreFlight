// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
import { analyseZip, pack, unpack, digest } from './archive.mjs';
const decodeText = (b) => new TextDecoder().decode(b);
const requireValid = (ok, message) => {
  if (!ok) throw Error(message);
};
export function scoreHealth(r) {
  const gaps = [];
  if (r.state === 'Failed') gaps.push(['failed build', 45]);
  if (r.state === 'Archived' || r.state === 'Suspended') gaps.push(['inactive', 25]);
  if (!Date.parse(r.activity)) gaps.push(['undated', 10]);
  else if (Date.now() - Date.parse(r.activity) > 90 * 86400000) gaps.push(['over 90 days', 15]);
  if (r.type !== 'Repository' && !r.repo && !r.parent) gaps.push(['no known link', 15]);
  if (r.type === 'Deployment' && !r.commit) gaps.push(['revision missing', 10]);
  return {
    score: Math.max(0, 100 - gaps.reduce((s, x) => s + x[1], 0)),
    why: gaps.map((x) => x.join(' −')).join(', ') || 'no flags in available metadata',
  };
}
export function describeTimeline(rows) {
  const sorted = rows
    .slice()
    .sort((a, b) => (Date.parse(b.activity) || 0) - (Date.parse(a.activity) || 0));
  const ready = sorted.filter(
    (x) => x.type === 'Deployment' && x.state === 'Ready' && Date.parse(x.activity),
  );
  const display = (x) =>
    [x.provider, x.name, x.target, x.commit || x.id, x.activity].filter(Boolean).join(' · ');
  return ['production', 'preview']
    .map((t) => {
      const x = ready.find((r) => r.target === t);
      return t + ' · ' + (x ? display(x) : 'No dated ready build');
    })
    .concat(
      ['Latest ready records only. Check the live alias and functionality separately.'],
      sorted.map((x) => display(x) + ' · ' + x.state),
    );
}
function resolveLocalReference(path, ref) {
  const parts = ref.startsWith('/') ? [] : path.split('/').slice(0, -1);
  for (const k of ref.split(/[?#]/)[0].split('/')) {
    if (k === '..') {
      if (!parts.length) return null;
      parts.pop();
    } else if (k && k !== '.') parts.push(k);
  }
  if (ref.split(/[?#]/)[0].endsWith('/')) parts.push('index.html');
  return parts.join('/');
}
export async function inspectProject(files) {
  const report = await analyseZip(files),
    paths = new Set(files.map((x) => x.name)),
    issues = [],
    deps = new Set(),
    refs = new Set();
  let viewport = false,
    manifest = false,
    worker = false,
    version = '',
    title = '',
    preview = '',
    external = 0;
  const counts = new Map();
  for (const [path, h] of report.paths) counts.set(h, [...(counts.get(h) || []), path]);
  for (const f of files) {
    const path = f.name;
    if (!/\.(html?|[cm]?[jt]sx?|css|json|webmanifest)$/i.test(path)) continue;
    const text = decodeText(f.data);
    if (path === 'package.json') {
      try {
        const pkg = JSON.parse(text);
        version = String(pkg.version || '').slice(0, 60);
        for (const d of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) deps.add(d);
      } catch {
        issues.push('Repair invalid package.json');
      }
    }
    if (path === 'index.html') {
      viewport = /name\s*=\s*["']?viewport/i.test(text);
      manifest = /rel\s*=\s*["']?manifest/i.test(text);
      title = text.match(/<title[^>]*>([^<]+)/i)?.[1]?.slice(0, 120) || '';
      preview = text
        .slice(0, 80000)
        .replace(/<(script|style|head)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 480);
    }
    if (/serviceWorker\s*\.\s*register/.test(text)) worker = true;
    const re =
      /(?:\b(?:src|href)\s*=\s*|\b(?:import|from|require|register)\s*\(?\s*|url\(\s*)["']([^"'\n]{1,350})["']/gi;
    for (const m of text.matchAll(re)) {
      if (!/\.html?$/i.test(path) && /^(src|href)/i.test(m[0])) continue;
      const ref = m[1];
      if (/^(?:[a-z]+:|\/\/|#|\?)/i.test(ref)) {
        external++;
        continue;
      }
      if (!/^(?:src|href|url|register)/i.test(m[0]) && !/^[./]/.test(ref)) {
        refs.add(
          ref
            .split('/')
            .slice(0, ref.startsWith('@') ? 2 : 1)
            .join('/'),
        );
        continue;
      }
      const resolved = resolveLocalReference(path, ref);
      if (
        issues.length < 160 &&
        (!resolved ||
          !['', '.js', '.mjs', '.ts', '.jsx', '.tsx', '/index.js', '/index.html'].some((ext) =>
            paths.has(resolved + ext),
          ))
      )
        issues.push('Check missing local reference in ' + path + ' → ' + ref.split(/[?#]/)[0]);
    }
  }
  if (!paths.has('index.html')) issues.push('Build the site or move index.html to the ZIP root.');
  if (!viewport) issues.push('Check mobile viewport in index.html.');
  if (!manifest) issues.push('Check manifest link for installation.');
  if (!worker) issues.push('Check service worker registration for offline use.');
  for (const d of refs)
    if (!deps.has(d) && issues.length < 180)
      issues.push('Check external import or undeclared dependency · ' + d);
  if (
    deps.size &&
    !['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lock'].some((x) => paths.has(x))
  )
    issues.push('Check for a missing dependency lockfile.');
  const duplicates = [...counts.values()].filter((x) => x.length > 1).map((x) => x.join(' = '));
  const eligible = paths.has('index.html') && !report.risks.length && !report.blocked.length;
  return {
    ...report,
    eligible,
    issues,
    duplicates,
    title,
    preview,
    version,
    deps: [...deps],
    external,
  };
}
export function compareArchives(a, b) {
  const before = new Map(a.paths),
    after = new Map(b.paths),
    hashes = new Set(before.values()),
    lines = [];
  let same = 0;
  for (const [p, h] of after) {
    if (hashes.has(h)) same++;
    if (!before.has(p)) lines.push('+ ' + p);
    else if (before.get(p) !== h) lines.push('~ ' + p);
  }
  for (const p of before.keys()) if (!after.has(p)) lines.push('− ' + p);
  return [
    a.hash === b.hash
      ? 'Identical files and paths'
      : Math.round((100 * same) / after.size) + '% of second archive files match content in first',
    ...lines,
  ];
}
export async function cryptRecoveryFile(blob, password, open = false) {
  requireValid(password.length >= 12, 'Use at least 12 characters.');
  requireValid(blob.size <= 16000000, 'Recovery limit is 16 MB.');
  const data = new Uint8Array(await blob.arrayBuffer());
  const random = (n) => crypto.getRandomValues(new Uint8Array(n));
  const salt = open ? data.slice(4, 20) : random(16),
    iv = open ? data.slice(20, 32) : random(12);
  if (open)
    requireValid(
      decodeText(data.slice(0, 4)) === 'RC04',
      'Choose a 4P3X PreFlight™ or RepoCleaner v4 backup.',
    );
  const raw = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const k = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    raw,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  try {
    if (open)
      return new Blob([await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, k, data.slice(32))]);
    return new Blob([
      'RC04',
      salt,
      iv,
      await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, data),
    ]);
  } catch {
    throw Error('Incorrect passphrase or damaged backup.');
  }
}
export function readOfflineInventory(payload, provider) {
  const data = Array.isArray(payload)
    ? payload
    : payload.inventory ||
      payload.projects ||
      payload.apps ||
      payload.repositories ||
      payload.applications ||
      payload.releases ||
      payload.sites ||
      payload.value ||
      payload.files ||
      payload.entries ||
      payload.items;
  requireValid(
    Array.isArray(data) && data.length && data.length <= 5000,
    'Choose a JSON inventory array with 1–5,000 entries.',
  );
  const clean = (v) =>
    ['number', 'string'].includes(typeof v)
      ? String(v)
          .replace(/[\x00-\x1f]/g, '')
          .slice(0, 240)
      : '';
  return data.map((r, i) => {
    const d = r.spec || r,
      name = clean(
        d.full_name || d.path_with_namespace || d.name || r.displayName || r.repository || r.slug,
      );
    requireValid(name, 'Each item needs a name.');
    const id = clean(r.id || r.appId || r.uid || r.key) || String(i);
    requireValid(
      ![clean(r.type), clean(r.provider)].some((x) => Object.hasOwn(Object.prototype, x)),
      'Unsupported identifier.',
    );
    const type =
      clean(r.type) || (['Codeberg', 'Gitea'].includes(provider) ? 'Repository' : 'Project');
    const date = Date.parse(
      r.activity ||
        r.updated_at ||
        r.updatedAt ||
        r.updateTime ||
        r.lastModifiedDateTime ||
        r.modifiedTime ||
        r.server_modified,
    );
    let url = '';
    try {
      const u = new URL(r.url || r.defaultUri || r.live_url || r.html_url || r.webUrl);
      if (u.protocol === 'https:') url = u.origin + u.pathname;
    } catch {}
    return {
      name,
      id,
      type,
      provider: provider || clean(r.provider) || 'Local',
      state: clean(r.state || r.status || r.phase) || 'Unknown',
      account: clean(r.account) || provider || 'Offline',
      key: 'offline-' + i,
      commit: clean(r.commit || r.sha),
      repo: clean(r.repo || r.source?.repo),
      parent: clean(r.parent),
      target: clean(r.target),
      url,
      activity: Number.isFinite(date) ? new Date(date).toISOString() : '',
      private: r.private !== false,
      locked: true,
      admin: r.admin === true,
    };
  });
}
