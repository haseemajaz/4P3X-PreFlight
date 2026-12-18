// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
let count = 0;
globalThis.fetch = async (url, opts) => {
  if (opts.headers.Authorization === 'Bearer rejected-token')
    return new Response('', { status: 401 });
  if (url.hostname !== 'api.github.com') throw Error('Unexpected host');
  if (opts.method === 'GET') {
    count++;
    return Response.json([
      {
        id: 1,
        full_name: 'studio/mock',
        private: false,
        archived: false,
        pushed_at: '2025-01-01',
        updated_at: count === 1 ? 'before' : 'changed',
      },
    ]);
  }
  if (opts.method !== 'PATCH' || url.pathname !== '/repos/studio/mock')
    throw Error('Unexpected action');
  return Response.json({ archived: true });
};
