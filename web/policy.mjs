// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
export const support = {
  GitHub: { Repository: ['Archive', 'Restore', 'Delete'] },
  GitLab: { Repository: ['Archive', 'Restore', 'Delete'] },
  Bitbucket: { Repository: ['Delete'] },
  Vercel: { Project: ['Delete'], Deployment: ['Redeploy', 'Delete'] },
  Netlify: { Site: ['Deploy', 'Delete'], Deployment: ['Restore', 'Delete'] },
  Cloudflare: { Deployment: ['Redeploy', 'Delete'] },
  Render: { Service: ['Deploy'] },
  Railway: { Deployment: ['Redeploy'] },
};
export function guard(r, a) {
  if (!support[r.provider]?.[r.type]?.includes(a)) return 'Unsupported action';
  if (r.locked) return 'Owner protection';
  if (r.state === 'Archived' && a !== 'Restore') return 'Archived resource';
  if (a === 'Restore' && r.type === 'Repository' && r.state !== 'Archived') return 'Already active';
  if (r.type === 'Deployment' && !['production', 'preview'].includes(r.target))
    return 'Unverified environment';
  if (a === 'Delete' && r.type === 'Deployment' && r.target !== 'preview')
    return 'Production protected';
  if (a === 'Delete' && r.type === 'Repository' && r.private !== false)
    return 'Private or unknown visibility';
  if (['Building', 'Queued', 'Pending'].includes(r.state)) return 'Operation in progress';
  if (a === 'Restore' && r.type === 'Deployment' && r.state !== 'Ready')
    return 'Restore requires a ready build';
  return '';
}
export function impact(r, a) {
  if (a === 'Delete')
    return (
      'Potentially permanent loss of ' +
      r.type.toLowerCase() +
      ' and associated data. Check backups and linked services.'
    );
  if (a === 'Archive') return 'Makes the repository read-only. Check downstream builds.';
  if (a === 'Restore')
    return r.type === 'Deployment'
      ? 'Publishes this build to the live site.'
      : 'Reopens the repository for changes.';
  return 'Can change the live site, run build scripts and incur usage charges.';
}
export function batch(rows, ids, a) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 20 || new Set(ids).size !== ids.length)
    throw Error('Choose 1–20 distinct resources.');
  return ids.map((id) => {
    const r = rows.find((x) => x.key === id);
    if (!r) throw Error('Missing target. Refresh.');
    const stop = guard(r, a);
    if (stop) throw Error(stop);
    if (
      a === 'Delete' &&
      ['Project', 'Site'].includes(r.type) &&
      rows.some(
        (x) =>
          x.account === r.account &&
          x.type === 'Deployment' &&
          (!x.parent || String(x.parent) === r.id),
      )
    )
      throw Error('Linked or unresolved deployments. Parent deletion blocked.');
    return r;
  });
}
