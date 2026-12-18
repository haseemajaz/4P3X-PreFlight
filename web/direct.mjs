// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
import { enc, pair } from './read.mjs';
export function command(c, r, a) {
  const id = enc(r.id),
    del = a === 'Delete',
    archive = a === 'Archive';
  switch (c.provider) {
    case 'GitHub':
      return [
        '/repos/' + pair(r.name),
        del ? 'DELETE' : 'PATCH',
        del ? undefined : { archived: archive },
      ];
    case 'GitLab':
      return [
        '/projects/' + id + (del ? '' : archive ? '/archive' : '/unarchive'),
        del ? 'DELETE' : 'POST',
      ];
    case 'Bitbucket':
      return ['/repositories/' + enc(c.scope) + '/' + id, 'DELETE'];
    case 'Vercel':
      return del
        ? [(r.type === 'Project' ? '/v9/projects/' : '/v13/deployments/') + id, 'DELETE']
        : [
            '/v13/deployments',
            'POST',
            {
              name: r.name,
              ...(r.parent ? { project: r.parent } : {}),
              deploymentId: r.id,
              ...(r.target === 'production' ? { target: 'production' } : {}),
            },
          ];
    case 'Netlify':
      return r.type === 'Deployment' && del
        ? ['/deploys/' + id, 'DELETE']
        : r.type === 'Deployment'
          ? ['/sites/' + enc(r.parent) + '/deploys/' + id + '/restore', 'POST']
          : ['/sites/' + id + (del ? '' : '/builds'), del ? 'DELETE' : 'POST'];
    case 'Cloudflare':
      return [
        '/accounts/' +
          enc(c.scope) +
          '/pages/projects/' +
          enc(c.project) +
          '/deployments/' +
          id +
          (del ? '' : '/retry'),
        del ? 'DELETE' : 'POST',
      ];
    case 'Render':
      return ['/services/' + id + '/deploys', 'POST', { clearCache: 'do_not_clear' }];
    case 'Railway':
      return [
        '',
        'POST',
        {
          query: 'mutation ($id: String!) { deploymentRedeploy(id:$id) { id } }',
          variables: { id: r.id },
        },
      ];
    default:
      throw Error('Unsupported');
  }
}
