// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
// Derived from RepoCleaner v1 inventory concepts. No network, tokens or write operations.
const DAY = 86400000;
const isRecord = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const str = (x) => (typeof x === 'string' ? x.slice(0, 300) : '');
const finite = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const date = (x) =>
  typeof x === 'number' && Number.isFinite(x)
    ? x
    : typeof x === 'string' && x.trim()
      ? Date.parse(x)
      : NaN;
const iso = (x) =>
  Number.isFinite(x) && Math.abs(x) <= 8640000000000000 ? new Date(x).toISOString() : null;
function identifier(x) {
  return typeof x === 'number' && Number.isSafeInteger(x) ? String(x) : str(x);
}
function list(x, key) {
  if (Array.isArray(x)) return x;
  if (isRecord(x) && Array.isArray(x[key])) return x[key];
  throw Error('Expected a ' + key + ' array or API response object.');
}
export function normalise(input, kind) {
  if (!['repos', 'projects', 'deployments', 'netlifySites', 'netlifyDeploys'].includes(kind))
    throw Error('Unknown inventory type.');
  const entries = list(input, kind);
  if (entries.length > 10000) throw Error('Maximum 10,000 records per import.');
  const rows = [],
    seen = new Set();
  let skipped = 0;
  for (const x of entries) {
    if (!isRecord(x)) {
      skipped++;
      continue;
    }
    const id = identifier(kind === 'deployments' ? (x.uid ?? x.id) : x.id),
      name = str(
        kind === 'repos'
          ? (x.full_name ?? x.name)
          : kind === 'netlifyDeploys'
            ? (x.name ?? x.site_name ?? x.id)
            : x.name,
      );
    if (!id || !name || seen.has(id)) {
      skipped++;
      continue;
    }
    seen.add(id);
    if (kind === 'repos')
      rows.push({
        id,
        name,
        kind,
        archived: typeof x.archived === 'boolean' ? x.archived : null,
        private: typeof x.private === 'boolean' ? x.private : null,
        stars: finite(x.stargazers_count),
        size: finite(x.size),
        activity: iso(date(x.pushed_at)),
        fork: typeof x.fork === 'boolean' ? x.fork : null,
      });
    if (kind === 'projects')
      rows.push({ id, name, kind, activity: iso(date(x.updatedAt)), framework: str(x.framework) });
    if (kind === 'netlifySites')
      rows.push({ id, name, kind, activity: iso(date(x.updated_at)), framework: str(x.framework) });
    if (kind === 'netlifyDeploys')
      rows.push({
        id,
        name,
        kind,
        activity: iso(date(x.created_at)),
        status: str(x.state).toUpperCase(),
        target: str(x.context).toLowerCase(),
        projectId: identifier(x.site_id),
      });
    if (kind === 'deployments')
      rows.push({
        id,
        name,
        kind,
        activity: iso(date(x.createdAt)),
        status: str(x.readyState ?? x.state).toUpperCase(),
        target: str(x.target).toLowerCase(),
        projectId: identifier(x.projectId),
      });
  }
  return { rows, skipped };
}
export function classify(row, { now = Date.now(), days = 90 } = {}) {
  if (!Number.isFinite(now) || !Number.isInteger(days) || days < 1 || days > 3650)
    throw Error('Invalid inactivity threshold.');
  const t = date(row.activity);
  const old = Number.isFinite(t) && t <= now && now - t >= days * DAY;
  if (row.kind === 'repos') {
    if (row.archived === true) return { level: 'protected', reason: 'Already archived; preserve.' };
    if (
      row.archived !== false ||
      row.private !== false ||
      row.fork !== false ||
      row.stars === null ||
      row.stars < 0
    )
      return {
        level: 'protected',
        reason: 'Private, forked or ownership/visibility metadata incomplete; preserve.',
      };
    if (row.stars > 0) return { level: 'protected', reason: 'Public stars present; preserve.' };
    if (!Number.isFinite(t) || t > now)
      return { level: 'unknown', reason: 'Missing or invalid push date.' };
    if (old)
      return {
        level: 'review',
        reason: 'No recorded push within threshold; inspect dependencies and backups.',
      };
    return { level: 'keep', reason: 'Recent push; no review suggested.' };
  }
  if (row.kind === 'netlifyDeploys') {
    if (row.target === 'production')
      return { level: 'protected', reason: 'Production deployment; preserve regardless of state.' };
    if (row.target !== 'deploy-preview')
      return {
        level: 'unknown',
        reason: 'Deploy Preview context not explicitly established; preserve.',
      };
    if (!Number.isFinite(t) || t > now)
      return { level: 'unknown', reason: 'Missing or invalid creation date.' };
    if (old && ['ERROR', 'FAILED', 'CANCELED', 'CANCELLED'].includes(row.status))
      return {
        level: 'review',
        reason: 'Old failed/cancelled Deploy Preview; inspect rollback and references.',
      };
    return { level: 'keep', reason: 'No failed-old-Deploy Preview match.' };
  }
  if (row.kind === 'deployments') {
    if (row.target === 'production')
      return { level: 'protected', reason: 'Production deployment; preserve regardless of state.' };
    if (row.target !== 'preview')
      return { level: 'unknown', reason: 'Preview status not explicitly established; preserve.' };
    if (!Number.isFinite(t) || t > now)
      return { level: 'unknown', reason: 'Missing or invalid creation date.' };
    if (old && ['ERROR', 'CANCELED'].includes(row.status))
      return {
        level: 'review',
        reason: 'Old failed/cancelled preview; inspect rollback and references.',
      };
    return { level: 'keep', reason: 'No failed-old-preview match.' };
  }
  return {
    level: 'protected',
    reason: 'Project lifecycle not inferred from timestamps; preserve.',
  };
}
export function report(inventories, options = {}) {
  const now = options.now ?? Date.now(),
    days = options.days ?? 90;
  return {
    schema: 1,
    generatedAt: iso(now),
    days,
    mode: 'read-only-review',
    source: options.source ?? 'imported metadata; completeness not verified',
    rows: inventories.flatMap(({ rows }) =>
      rows.map((row) => ({ ...row, ...classify(row, { now, days }) })),
    ),
    skipped: inventories.reduce((a, x) => a + x.skipped, 0),
  };
}
