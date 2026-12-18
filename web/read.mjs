// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
// Fixed provider endpoints only. Original GitHub owner listing and Vercel inventory ported from v1.
export const roots = {
  GitHub: 'https://api.github.com',
  GitLab: 'https://gitlab.com/api/v4',
  Bitbucket: 'https://api.bitbucket.org/2.0',
  Vercel: 'https://api.vercel.com',
  Netlify: 'https://api.netlify.com/api/v1',
  Cloudflare: 'https://api.cloudflare.com/client/v4',
  Render: 'https://api.render.com/v1',
  Railway: 'https://backboard.railway.com/graphql/v2',
};
export const enc = (v) => {
  if (typeof v !== 'string' || !v || v === '.' || v === '..' || /[\\/?#%\x00-\x1f]/.test(v))
    throw Error('Invalid identifier');
  return encodeURIComponent(v);
};
export const pair = (s) => {
  const parts = s.split('/');
  if (parts.length !== 2) throw Error('Invalid repository');
  return parts.map(enc).join('/');
};
export async function api(c, path, method = 'GET', body) {
  let url = new URL(roots[c.provider] + path);
  if (c.provider === 'Vercel' && c.scope) url.searchParams.set('teamId', c.scope);
  const res = await fetch(url, {
    method,
    credentials: 'omit',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: 'Bearer ' + c.token,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw Error('Provider HTTP ' + res.status);
  const t = await res.text(),
    j = t ? JSON.parse(t) : {};
  if (j.errors?.length || j.success === false) throw Error('Provider refused request');
  return j;
}
const status = (s) =>
  ({
    READY: 'Ready',
    SUCCESS: 'Ready',
    LIVE: 'Ready',
    ERROR: 'Failed',
    FAILED: 'Failed',
    BUILD_FAILED: 'Failed',
    CANCELED: 'Cancelled',
    BUILDING: 'Building',
    QUEUED: 'Queued',
    PENDING: 'Pending',
  })[String(s).toUpperCase()] || String(s || 'Unknown').slice(0, 50);
export async function inventory(c, call = api) {
  const p = c.provider,
    rows = [],
    scope = () => enc(c.scope),
    get = (path) => call(c, path);
  function add(type, id, name, state, time, other = {}) {
    if (c.pin && type !== 'Deployment' && String(id) !== c.pin) return;
    if (c.pin && type === 'Deployment' && String(other.parent) !== c.pin)
      throw Error('Unexpected project identity');
    if (!id || !name) throw Error('Missing resource identity');
    const key = JSON.stringify([c.label, type, String(id)]);
    const date = new Date(time || NaN);
    rows.push({
      key,
      account: c.label,
      provider: p,
      type,
      id: String(id),
      name: String(name),
      state,
      activity: isNaN(date) ? null : date.toISOString(),
      ...other,
      locked: (c.protect || []).includes(String(id)),
    });
  }
  async function pages(path, field, cb, mode = 'page') {
    let cursor = '';
    for (let i = 1; i <= 50; i++) {
      const param =
        mode === 'vercel'
          ? 'limit=100' + (cursor ? '&until=' + encodeURIComponent(cursor) : '')
          : mode === 'render'
            ? 'limit=100' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '')
            : mode === 'bb'
              ? 'pagelen=100&page=' + i
              : 'per_page=100&page=' + i;
      const data = await get(path + (path.includes('?') ? '&' : '?') + param),
        list = field ? data[field] : data;
      if (!Array.isArray(list)) throw Error('Unexpected provider response');
      for (const item of list) cb(item);
      if (!list.length) return;
      if (mode === 'vercel') {
        cursor = data.pagination?.next;
        if (!cursor) return;
      } else if (mode === 'bb') {
        if (!data.next) return;
      } else if (mode === 'render') {
        if (list.length < 100) return;
        cursor = list.at(-1).cursor;
        if (!cursor) throw Error('Incomplete page');
      } else if (mode === 'cf') {
        if (
          i >= (data.result_info?.total_pages ?? Infinity) ||
          (!data.result_info && list.length < 100)
        )
          return;
      } else if (list.length < 100) return;
    }
    throw Error('Inventory limit reached');
  }
  switch (p) {
    case 'GitHub':
      await pages('/user/repos?sort=updated&affiliation=owner', null, (x) =>
        add('Repository', x.id, x.full_name, x.archived ? 'Archived' : 'Active', x.pushed_at, {
          branch: x.default_branch,
          admin: x.permissions?.admin ?? null,
          private: x.private ?? null,
          revision: x.updated_at,
          lockedHint: !!x.fork || !!x.stargazers_count,
        }),
      );
      break;
    case 'GitLab':
      await pages('/projects?owned=true', null, (x) =>
        add(
          'Repository',
          x.id,
          x.path_with_namespace,
          x.archived ? 'Archived' : 'Active',
          x.last_activity_at,
          { private: x.visibility !== 'public' },
        ),
      );
      break;
    case 'Bitbucket':
      await pages(
        '/repositories/' + scope(),
        'values',
        (x) =>
          add('Repository', x.uuid, x.full_name, 'Active', x.updated_on, {
            private: x.is_private ?? null,
          }),
        'bb',
      );
      break;
    case 'Vercel':
      await pages(
        '/v9/projects',
        'projects',
        (x) =>
          add('Project', x.id, x.name, 'Project', x.updatedAt, {
            repo: x.link?.org && x.link?.repo ? x.link.org + '/' + x.link.repo : '',
          }),
        'vercel',
      );
      if (c.pin && !rows.length) throw Error('Unknown project');
      await pages(
        '/v6/deployments' + (c.pin ? '?projectId=' + enc(c.pin) : ''),
        'deployments',
        (x) => {
          if (x.uid && x.id && x.uid !== x.id) throw Error('Conflicting identifiers');
          add(
            'Deployment',
            x.uid ?? x.id,
            x.name,
            status(x.state || x.readyState),
            x.createdAt || x.created,
            {
              url: x.url ? 'https://' + x.url : undefined,
              target: x.target === null ? 'preview' : x.target || 'unknown',
              parent: x.projectId ?? (c.pin && x.name === rows[0]?.name ? c.pin : undefined),
              commit: x.meta?.githubCommitSha || '',
            },
          );
        },
        'vercel',
      );
      break;
    case 'Netlify':
      await pages('/sites', null, (x) =>
        add('Site', x.id, x.name, 'Site', x.updated_at, {
          url: x.ssl_url,
          repo: x.build_settings?.repo_path || '',
          manual:
            x.build_settings === null ||
            (x.build_settings?.repo_url === null && !x.build_settings?.repo_path),
        }),
      );
      for (const site of rows.slice())
        await pages('/sites/' + enc(site.id) + '/deploys', null, (x) => {
          if (x.site_id && x.site_id !== site.id) throw Error('Site mismatch');
          add('Deployment', x.id, x.name || site.name, status(x.state), x.created_at, {
            url: x.deploy_ssl_url,
            parent: site.id,
            lockedHint: !!x.locked || (!!x.published_at && x.context === 'deploy-preview'),
            target: x.context === 'deploy-preview' ? 'preview' : x.context || 'unknown',
            commit: x.commit_ref || '',
          });
        });
      break;
    case 'Cloudflare':
      await pages(
        '/accounts/' + scope() + '/pages/projects/' + enc(c.project) + '/deployments',
        'result',
        (x) =>
          add('Deployment', x.id, c.project, status(x.latest_stage?.status), x.created_on, {
            target: x.environment,
            commit: x.deployment_trigger?.metadata?.commit_hash || '',
          }),
        'cf',
      );
      break;
    case 'Render':
      await pages(
        '/services',
        null,
        (x) => {
          const s = x.service;
          add(
            'Service',
            s.id,
            s.name,
            s.suspended === 'suspended' ? 'Suspended' : 'Service',
            s.updatedAt,
            {
              repo: (s.repo || '')
                .replace(/^https:\/\/(github.com|gitlab.com|bitbucket.org)\//, '')
                .replace(/\.git$/, ''),
            },
          );
        },
        'render',
      );
      break;
    case 'Railway': {
      const data = await call(c, '', 'POST', {
        query:
          'query ($input: DeploymentListInput!) { deployments(first:100,input:$input) { pageInfo { hasNextPage } edges { node { id status createdAt } } } }',
        variables: {
          input: { projectId: c.scope, environmentId: c.environment, serviceId: c.service },
        },
      });
      const d = data.data.deployments;
      if (d.pageInfo.hasNextPage) throw Error('Railway inventory exceeds 100');
      for (const { node: x } of d.edges)
        add('Deployment', x.id, c.service, status(x.status), x.createdAt, { target: 'production' });
      break;
    }
    default:
      throw Error('Unknown provider');
  }
  if (c.pin && !rows.length) throw Error('Pinned resource unavailable');
  if (new Set(rows.map((r) => r.key)).size !== rows.length) throw Error('Duplicate identities');
  for (const r of rows) if (r.lockedHint) r.locked = true;
  return rows;
}
