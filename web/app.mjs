// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
import {
  assessRelease,
  formatDiagnostic,
  reviewCopy,
  compareReleases,
  firstChange,
  releaseSummary,
} from './release.mjs';
import { support, guard, impact, batch } from './policy.mjs';
import { normalise, classify } from './core.mjs';
import { command } from './direct.mjs';
import { inventory, roots, api } from './read.mjs';
import { pack, unpack, digest, sensitive, analyseZip } from './archive.mjs';
import {
  scoreHealth,
  describeTimeline,
  compareArchives,
  cryptRecoveryFile,
  readOfflineInventory,
} from './workbench.mjs';

if (window.top !== window.self) throw Error('Open 4P3X PreFlight™ in its own tab.');
const $ = (id) => document.getElementById(id);
let manage = false,
  studio = false,
  staged = null,
  verified = null,
  monitor = null,
  alerts = false;
const knownLinks = new Set(),
  shields = new Set(),
  sites = new Map(),
  expenses = [];
let mode = 'Simulation',
  rows = [],
  selected = new Set(),
  events = [],
  view = 'all',
  plan = null,
  busy = false,
  accounts = [],
  limit = 60;
const providers = Object.keys(support),
  local = location.origin === 'http://127.0.0.1:4173';
function node(tag, txt, cls) {
  const n = document.createElement(tag);
  n.textContent = txt;
  if (cls) n.className = cls;
  return n;
}
function note(message) {
  $('notice').textContent = message;
  events.unshift({ time: new Date().toISOString(), mode, message });
}

// Inventory and simulation
function demo() {
  const items = [
    ['GitHub', 'Repository', 'studio/harbour', 'Active'],
    ['GitHub', 'Repository', 'studio/old-map', 'Active'],
    ['GitLab', 'Repository', 'team/atlas', 'Archived'],
    ['Bitbucket', 'Repository', 'lab/tools', 'Active'],
    ['Vercel', 'Project', 'harbour', 'Project', '', 'studio/harbour'],
    ['Vercel', 'Deployment', 'harbour', 'Failed', 'preview', 'studio/harbour'],
    ['Vercel', 'Deployment', 'harbour', 'Ready', 'production', 'studio/harbour'],
    ['Netlify', 'Site', 'harbour', 'Site', '', 'studio/harbour'],
    ['Netlify', 'Deployment', 'harbour', 'Ready', 'production', 'studio/harbour'],
    ['Cloudflare', 'Deployment', 'atlas', 'Failed', 'preview', 'team/atlas'],
    ['Render', 'Service', 'tools', 'Service', '', 'lab/tools'],
    ['Railway', 'Deployment', 'worker', 'Ready', 'production'],
    ['GitHub', 'Repository', 'studio/private', 'Active'],
    ['GitHub', 'Repository', 'studio/library', 'Active'],
  ];
  return items.map(([provider, type, name, state, target, repo], i) => ({
    key: 'demo-' + i,
    id: 'demo-' + i,
    provider,
    account: provider + (i === 13 ? ' • Work' : ' • Studio'),
    name,
    type,
    state,
    target,
    repo,
    private: i === 12,
    locked: i === 12,
    activity: new Date(Date.now() - (i % 2 ? 170 : 10) * 86400000).toISOString(),
  }));
}
function reset(next, data, msg) {
  closeTool();
  clearWorkspaceViews();
  studio = false;
  staged = null;
  verified = null;
  $('hub').hidden = true;
  $('classic').hidden = false;
  $('result3').textContent = '';
  $('groups').replaceChildren();
  $('decisions').textContent = '';
  if (next !== 'Vault') manage = false;
  mode = next;
  rows = data;
  selected.clear();
  plan = null;
  limit = 60;
  $('search').value = '';
  $('filter').selectedIndex = 0;
  $('days').value = 90;
  $('account').replaceChildren(
    new Option('All accounts', ''),
    ...[...new Set(rows.map((r) => r.account))].map((a) => new Option(a, a)),
  );
  $('mode').textContent = mode;
  $('settings').open = false;
  note(msg);
  show('all');
}
function show(k) {
  view = k;
  for (const t of ['all', 'links', 'audit']) $(t).classList.toggle('active', t === k);
  $('tools').hidden = k !== 'all';
  $('dock').hidden = k !== 'all';
  render();
}
function count() {
  $('dock').hidden = view !== 'all' || !selected.size;
  $('count').textContent = selected.size + ' selected';
  $('plan').disabled =
    !selected.size ||
    busy ||
    mode === 'Scan' ||
    mode === 'Imported' ||
    (mode === 'Vault' && !manage);
  $('none').disabled = !selected.size;
}
function render() {
  renderBriefing();
  const list = $('list');
  list.replaceChildren();
  count();
  const names = new Map(),
    repos = new Map();
  for (const r of rows) {
    const base = r.name.split('/').pop().toLowerCase();
    if (r.type !== 'Deployment') names.set(base, (names.get(base) || 0) + 1);
    if (r.repo) repos.set(r.repo, [...(repos.get(r.repo) || []), r.name + ' · ' + r.account]);
  }
  let days = Number($('days').value);
  if (!Number.isInteger(days) || days < 1 || days > 3650) {
    list.textContent = 'Choose 1–3650 days.';
    $('plan').disabled = true;
    return;
  }
  const flags = (r) => {
    let f = [];
    if (!linkFor(r) && r.type !== 'Repository') f.push('Unlinked');
    if (Date.parse(r.activity) < Date.now() - days * 86400000) f.push('Idle');
    if (r.state === 'Failed') f.push('Failed');
    if (r.state === 'Archived') f.push('Archived');
    if (frozen(r) || r.private || r.target === 'production' || r.policy === 'protected')
      f.push('Protected');
    if (r.type !== 'Deployment' && names.get(r.name.split('/').pop().toLowerCase()) > 1)
      f.push('Same name');
    if (
      r.state === 'Failed' ||
      r.policy === 'review' ||
      (r.type === 'Repository' &&
        r.state === 'Active' &&
        !f.includes('Protected') &&
        Date.parse(r.activity) < Date.now() - days * 86400000)
    )
      f.push('Needs review');
    return f;
  };
  const sets = rows.map((r) => [r, flags(r)]);
  $('stats').replaceChildren(
    ...[
      ['Items', rows.length],
      ['Review', sets.filter((x) => x[1].includes('Needs review')).length],
      ['Failed', sets.filter((x) => x[1].includes('Failed')).length],
    ].map(([s, n]) => {
      const el = node('div', s);
      el.prepend(node('b', n));
      return el;
    }),
  );
  if (view === 'audit') {
    for (const e of events)
      list.append(node('article', e.time + ' · ' + e.mode + ' · ' + e.message));
    return;
  }
  if (view === 'links') {
    list.append(
      node(
        'p',
        'Declared repository links and available actions. Same names alone do not establish a connection.',
      ),
    );
    for (const p of providers) {
      const a = node('article', '');
      a.append(node('strong', p + ' · ' + rows.filter((r) => r.provider === p).length));
      for (const [type, acts] of Object.entries(support[p]))
        a.append(node('p', type + ' — ' + acts.join(', ')));
      for (const c of accounts.filter((c) => c.provider === p))
        a.append(node('small', c.label + ' · ' + (c.actions.join(', ') || 'Read only')));
      list.append(a);
    }
    $('settings').open = true;
    return;
  }
  const found = sets.filter(
    ([r, f]) =>
      (!$('account').value || r.account === $('account').value) &&
      ($('filter').value === 'All items' || f.includes($('filter').value)) &&
      [r.name, r.provider, r.repo, r.id, r.commit, r.url, r.account, r.target, r.state]
        .join(' ')
        .toLowerCase()
        .includes($('search').value.toLowerCase()),
  );
  for (const [r, f] of found.slice(0, limit)) {
    const a = node('article', ''),
      lab = node('label', ''),
      cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = selected.has(r.key);
    cb.disabled = mode === 'Scan' || mode === 'Imported' || (mode === 'Vault' && !manage) || busy;
    cb.onchange = () => {
      if (cb.checked) selected.add(r.key);
      else selected.delete(r.key);
      count();
    };
    lab.append(
      cb,
      node('strong', r.name),
      node('span', r.state, 'tag ' + (r.state === 'Failed' ? 'warn' : '')),
    );
    a.append(
      lab,
      node(
        'small',
        [r.account, r.type, r.target, r.activity?.slice(0, 10)].filter(Boolean).join(' · '),
      ),
    );
    const linked =
      r.type === 'Repository'
        ? [...new Set(repos.get(r.name) || [])].join(', ')
        : r.repo || rows.find((x) => x.account === r.account && x.id === r.parent)?.repo;
    if (linked) a.append(node('p', 'Linked · ' + linked));
    if (r.commit) a.append(node('small', 'Commit ' + r.commit.slice(0, 12)));
    if (f.length) a.append(node('p', f.join(' · ')));
    if (r.reason) a.append(node('p', r.reason));
    a.append(
      node(
        'small',
        mode === 'Imported' || mode === 'Scan' || (mode === 'Vault' && !manage)
          ? 'Read-only'
          : (support[r.provider]?.[r.type] || [])
              .filter((action) => !(mode === 'Vault' ? directPolicy(r, action) : guard(r, action)))
              .join(' · ') || 'Protected or unsupported',
      ),
    );
    const fav = node('button', starred(r) ? '★ Protected' : '☆ Protect');
    fav.onclick = () =>
      task(async () => {
        const on = starred(r),
          profile =
            key &&
            ['Vault', 'Scan'].includes(mode) &&
            profiles.find((p) => p.label === r.account && p.provider === r.provider);
        if (on && profile && !profile.stars?.includes(r.key))
          throw Error('Protected in another profile. Review protection there.');
        if (on && !confirm('Remove this favourite protection? Other safety checks stay active.'))
          return;
        if (profile) {
          const stars = new Set(profile.stars || []);
          if (on) stars.delete(r.key);
          else stars.add(r.key);
          await persist(
            profiles.map((x) => (x === profile ? { ...x, stars: [...stars] } : x)),
            epoch,
          );
          note('Updated encrypted favourites.');
        } else {
          if (on) shields.delete(r.key);
          else shields.add(r.key);
          note('Session protection updated.');
        }
        selected.delete(r.key);
      });
    a.append(fav);
    if (r.url) {
      const track = node('button', 'Track URL');
      track.onclick = () => {
        $('url3').value = r.url;
        openHub();
        $('url3').closest('details').open = true;
        $('url3').focus();
      };
      a.append(track);
    }
    list.append(a);
  }
  if (found.length > limit) {
    const more = node('button', 'Show more');
    more.onclick = () => {
      limit += 60;
      render();
    };
    list.append(more);
  }
  if (!found.length) list.textContent = 'No matching resources.';
}
async function call(op, args = {}) {
  if (!local) throw Error('Start the local companion and open its address to connect accounts.');
  const response = await fetch('/control', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-RC': '2' },
    body: JSON.stringify({ op, ...args }),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'Companion busy or unavailable.');
  return data;
}
async function task(fn) {
  if (busy) return;
  busy = true;
  const jobEpoch = epoch;
  const controls = [...document.querySelectorAll('main button:not(#panic),main select,main input')];
  controls.forEach((x) => (x.disabled = true));
  try {
    await fn();
  } catch (e) {
    if (jobEpoch !== epoch) return;
    note(e.safe || e.message);
    window.scrollTo(0, 0);
  } finally {
    busy = false;
    controls.forEach((x) => (x.disabled = false));
    render();
  }
}
async function refresh() {
  const before = epoch,
    data = await call('refresh');
  valid(before);
  accounts = data.accounts;
  if (!accounts.length) throw Error('No profiles configured. See the companion guide.');
  reset(
    'Live',
    data.rows,
    'Refreshed ' + accounts.length + ' account(s). Check scope before acting.',
  );
}
$('live').onclick = () => task(refresh);
if (!local) {
  $('live').hidden = true;
  $('help').textContent = 'Open Vault and choose Manage for reviewed actions using a saved key.';
}
$('refresh').onclick = () =>
  task(async () => {
    if (mode === 'Scan') return scanAccounts(epoch);
    if (mode === 'Vault') return refreshVault();
    if (mode === 'Live') {
      selected.clear();
      rows = [];
      await refresh();
    } else
      note(
        mode === 'Simulation'
          ? 'Simulation refreshed locally. No provider contacted.'
          : 'Local inventory rechecked. Reimport to update.',
      );
  });
$('demo').onclick = () => {
  accounts = [];
  reset('Simulation', demo(), 'Sample data • Changes stay in this session.');
};
$('clear').onclick = () => {
  lockVault();
  events = [];
  accounts = [];
  $('file').value = '';
  reset('Empty', [], 'Session cleared. Downloaded files and server logs remain separate.');
};
$('none').onclick = () => {
  selected.clear();
  render();
};
for (const k of ['all', 'links', 'audit']) $(k).onclick = () => show(k);
for (const k of ['search', 'filter', 'days', 'account'])
  $(k).oninput = () => {
    selected.clear();
    limit = 60;
    render();
  };
$('plan').onclick = () =>
  task(async () => {
    if (mode === 'Imported' || mode === 'Scan') return;
    const ids = [...selected],
      action = $('act').value,
      targets = batch(rows, ids, action);
    guardLevel(targets, action);
    plan =
      mode === 'Vault'
        ? directPlan(targets, action)
        : mode === 'Live'
          ? await call('plan', { ids, action })
          : {
              action,
              targets,
              phrase: 'TEST ' + action.toUpperCase() + ' ' + ids.length,
              expires: Date.now() + 90000,
            };
    $('reauth').hidden = mode !== 'Vault';
    $('proof').value = '';
    $('title').textContent =
      mode === 'Vault' ? 'LIVE · ' + targets[0].provider + ' · ' + action : mode + ' · ' + action;
    $('review').textContent = plan.targets
      .map((r) =>
        [r.name, r.account, r.type, r.target, r.id, r.parent, r.repo, r.commit, impact(r, action)]
          .filter(Boolean)
          .join(' • '),
      )
      .join('\n\n');
    $('challenge').textContent = 'Type ' + plan.phrase + ' within 90 seconds';
    $('answer').value = '';
    $('execute').disabled = true;
    $('execute').textContent = mode !== 'Simulation' ? 'Execute live' : 'Run simulation';
    $('dialog').showModal();
  });
$('cancel').onclick = () => $('dialog').close();
$('dialog').onclose = () => {
  plan = null;
  $('proof').value = '';
  $('answer').value = '';
  $('review').textContent = '';
};
$('proof').oninput = $('answer').oninput = () => {
  $('execute').disabled =
    !plan || $('answer').value !== plan.phrase || (mode === 'Vault' && !$('proof').value);
};
$('execute').onclick = () =>
  task(async () => {
    const p = plan,
      secret = $('proof').value;
    $('proof').value = '';
    plan = null;
    $('dialog').close();
    if (!p || Date.now() > p.expires || $('answer').value !== p.phrase)
      throw Error('Approval expired or incorrect.');
    guardLevel(p.targets, p.action);
    selected.clear();
    if (mode === 'Vault') return executeDirect(p, secret);
    if (mode === 'Live') {
      rows = [];
      const d = await call('execute', { id: p.id, phrase: p.phrase });
      for (const x of d.results) note(x.key + ' ' + x.result);
      note('Check activity. ' + d.unattempted + ' unattempted. Refresh before another action.');
      show('audit');
      return;
    }
    if (mode !== 'Simulation') throw Error('No execution permission.');
    for (const r of p.targets) {
      if (p.action === 'Delete') rows = rows.filter((x) => x.key !== r.key);
      else
        r.state =
          p.action === 'Archive' ? 'Archived' : r.type === 'Repository' ? 'Active' : 'Ready';
      note('Simulated ' + p.action + ' · ' + r.name + ' · ' + r.id);
    }
    window.scrollTo(0, 0);
  });
const types = {
  repos: ['GitHub', 'Repository'],
  projects: ['Vercel', 'Project'],
  deployments: ['Vercel', 'Deployment'],
  netlifySites: ['Netlify', 'Site'],
  netlifyDeploys: ['Netlify', 'Deployment'],
};
$('file').onchange = () =>
  task(async () => {
    const file = $('file').files[0];
    if (!file) return;
    $('file').value = '';
    if (file.size > 5000000) throw Error('Maximum 5 MB.');
    let data;
    try {
      data = JSON.parse(await file.text());
    } catch {
      throw Error('Invalid JSON');
    }
    const kinds =
      $('kind').value === 'combined'
        ? Object.keys(types).filter((k) => data?.[k])
        : [$('kind').value];
    if (!kinds.length) throw Error('Select a matching inventory type.');
    let skipped = 0;
    const items = kinds.flatMap((k) => {
      const [provider, type] = types[k],
        set = normalise(data, k);
      skipped += set.skipped;
      return set.rows.map((r) => ({
        ...r,
        key: k + r.id,
        provider,
        type,
        account: provider + ' import',
        state: r.archived ? 'Archived' : r.status === 'ERROR' ? 'Failed' : r.status || 'Active',
        policy: classify(r).level,
        reason: classify(r).reason,
      }));
    });
    accounts = [];
    reset(
      'Imported',
      items,
      'Read-only snapshot · ' +
        skipped +
        ' invalid or duplicate records skipped. Policy notes use 90 days.',
    );
  });
function save(name, obj) {
  const a = document.createElement('a');
  a.download = '4P3X-PreFlight-' + name + '.json';
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ mode, at: new Date(), [name]: obj }, null, 2)], {
      type: 'application/json',
    }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
$('logs').onclick = () => save('activity', events);
$('backup').onclick = () => save('inventory', rows);

// Local credential vault and session lifecycle
const storeName = 'RepoCleaner.vault.1',
  utf = new TextEncoder();
let key = null,
  profiles = [],
  snapshot = null,
  epoch = 0,
  timer,
  working = false,
  activeProfile = null,
  deadline = 0;
const extras = {
  GitHub: { pin: 'Repository ID (optional)' },
  Netlify: { pin: 'Site ID (optional)' },
  Bitbucket: { scope: 'Workspace slug' },
  Vercel: { scope: 'Team ID (optional)', pin: 'Project ID (optional)' },
  Cloudflare: { scope: 'Account ID', project: 'Pages project' },
  Railway: { scope: 'Project ID', environment: 'Environment ID', service: 'Service ID' },
};
const message = (s) => {
  $('vmsg').textContent = s;
  if (s && $('vault').open) $('vmsg').scrollIntoView({ block: 'nearest' });
};
function wipe() {
  for (const id of ['vpass', 'vrepeat', 'vtoken', 'vlabel']) $(id).value = '';
  $('vfields').replaceChildren();
  message('');
}
function touchVault() {
  if (!key) return;
  if (deadline && Date.now() >= deadline) return lockVault();
  clearTimeout(timer);
  deadline = Date.now() + 300000;
  timer = setTimeout(lockVault, 300000);
}
function lockVault() {
  purgeWorkspace();
  receipt = null;
  shields.clear();
  clearHub();
  $('level').value = 'Observer';
  $('dialog').close();
  $('proof').value = '';
  plan = null;
  manage = false;
  epoch++;
  key = null;
  profiles = [];
  activeProfile = null;
  deadline = 0;
  clearTimeout(timer);
  wipe();
  $('vsaved').replaceChildren();
  $('vinside').hidden = true;
  $('vbutton').textContent = 'Vault';
  $('vault').close();
  if (events.some((e) => e.mode === 'Vault' || e.mode === 'Scan')) {
    events = [];
    render();
  }
  if (mode === 'Vault' || mode === 'Scan') {
    events = [];
    reset('Empty', [], 'Vault locked. Unlock to reconnect.');
  }
}
for (const e of ['pointerdown', 'keydown', 'touchstart'])
  window.addEventListener(e, touchVault, { passive: true });
window.addEventListener('pagehide', lockVault);
document.addEventListener('visibilitychange', () => {
  if (key && Date.now() >= deadline) lockVault();
});
window.addEventListener('storage', (e) => {
  if (!e.key || e.key === storeName) lockVault();
});
function fields() {
  const p = $('vprovider').value;
  $('vtoken').value = '';
  $('vfields').replaceChildren();
  message('');
  for (const [k, name] of Object.entries(extras[p] || {})) {
    const l = node('label', name),
      i = document.createElement('input');
    i.id = 'vf' + k;
    i.maxLength = 150;
    i.autocomplete = 'off';
    l.append(i);
    $('vfields').append(l);
  }
  $('vroute').textContent =
    'Test reads inventory from ' +
    new URL(roots[p]).hostname +
    (local ? ' via your local companion.' : ' directly.') +
    ' Use the narrowest permissions needed. Saving works offline.';
}
for (const p of providers) $('vprovider').add(new Option(p, p));
$('vprovider').onchange = fields;
function panel() {
  $('vbutton').textContent = key ? 'Unlocked' : 'Vault';
  $('vinside').hidden = !key;
  $('vlogin').hidden = !!key;
  $('restoreLabel').hidden = !!snapshot;
  $('vagain').hidden = !!snapshot;
  $('vopen').textContent = snapshot ? 'Unlock vault' : 'Create vault';
  $('vintro').textContent = snapshot
    ? 'Unlock saved accounts on this device.'
    : 'Use a unique passphrase of at least 12 characters.';
  $('vsaved').replaceChildren();
  if (!key) return;
  for (const p of profiles) {
    const card = node('section', ''),
      line = node('div', '', 'line');
    card.append(
      node('strong', p.label + ' · ' + p.provider + (p.pin ? ' · ' + p.pin : '')),
      node(
        'p',
        p.checked ? 'Last read succeeded ' + new Date(p.checked).toLocaleString() : 'Unverified',
      ),
    );
    function button(name, fn) {
      const b = node('button', name);
      b.onclick = () => operate(fn);
      line.append(b);
    }
    button('Test', async (n) => {
      const data = await inspect(p, n);
      await stamp(p, n);
      message('Read succeeded · ' + data.length + ' items.');
    });
    button('Use', async (n) => {
      await loadProfile(p, n);
    });
    button('Manage', async (n) => {
      await loadProfile(p, n, true);
    });
    button('Remove', async (n) => {
      if (!confirm('Remove ' + p.label + ' from this vault? This does not revoke the token.'))
        return;
      await persist(
        profiles.filter((q) => q !== p),
        n,
      );
      if (activeProfile === p.label) {
        activeProfile = null;
        if (mode === 'Vault') reset('Empty', [], 'Account removed.');
      }
      message('Removed locally.');
    });
    card.append(line);
    $('vsaved').append(card);
  }
}
$('vbutton').onclick = () => {
  if (working || busy) return;
  wipe();
  fields();
  try {
    if (!crypto.subtle) throw Error();
    snapshot = localStorage.getItem(storeName);
    panel();
    $('vault').showModal();
    $('vault').scrollTop = 0;
  } catch {
    note('Vault unavailable. Use HTTPS or the local companion with browser storage enabled.');
  }
};
$('vclose').onclick = () => $('vault').close();
$('vault').onclose = () => {
  wipe();
  if (working) lockVault();
};
$('vlock').onclick = lockVault;
function valid(n) {
  if (n !== epoch || (deadline && Date.now() >= deadline)) throw Error('Locked');
}
function explain(e) {
  if (/^Provider HTTP [0-9]{3}$/.test(e.message))
    return e.message + ' · Check the token, account access and rate limits.';
  return 'Read failed. Check connectivity, scope and browser access. Direct actions need browser access to the provider.';
}
async function operate(fn) {
  if (working || busy) return;
  working = true;
  const n = epoch;
  message('Working…');
  const controls = [...$('vault').querySelectorAll('input,select,button:not(#vlock):not(#vclose)')];
  controls.forEach((x) => (x.disabled = true));
  try {
    await fn(n);
  } catch (e) {
    if (n === epoch) message(e.safe || explain(e));
  } finally {
    working = false;
    controls.forEach((x) => (x.disabled = false));
  }
}
function rejectVault(s) {
  throw Object.assign(Error(), { safe: s });
}
const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));
async function persist(next, n, k = key, salt = JSON.parse(snapshot).salt) {
  try {
    const iv = randomBytes(12),
      cipher = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        k,
        utf.encode(JSON.stringify(next)),
      );
    valid(n);
    if (localStorage.getItem(storeName) !== snapshot) throw Error();
    const data = JSON.stringify({ salt, iv: [...iv], cipher: [...new Uint8Array(cipher)] });
    localStorage.setItem(storeName, data);
    snapshot = data;
    key = k;
    profiles = next;
    touchVault();
    panel();
  } catch {
    rejectVault('Could not save. Check storage and reopen the vault.');
  }
}
$('vopen').onclick = () =>
  operate(async (n) => {
    const pass = $('vpass').value,
      repeat = $('vrepeat').value;
    $('vpass').value = '';
    $('vrepeat').value = '';
    if (!snapshot && (pass.trim().length < 12 || pass !== repeat))
      rejectVault('Enter matching passphrases of at least 12 characters.');
    try {
      const box = snapshot ? JSON.parse(snapshot) : { salt: [...randomBytes(16)] };
      const raw = await crypto.subtle.importKey('raw', utf.encode(pass), 'PBKDF2', false, [
        'deriveKey',
      ]);
      const k = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(box.salt), iterations: 600000 },
        raw,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt'],
      );
      valid(n);
      if (!snapshot) await persist([], n, k, box.salt);
      else {
        const plain = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: new Uint8Array(box.iv) },
          k,
          new Uint8Array(box.cipher),
        );
        valid(n);
        profiles = JSON.parse(new TextDecoder().decode(plain));
        key = k;
        touchVault();
        panel();
      }
      message('');
      $('vault').scrollTop = 0;
    } catch (e) {
      if (e.safe) throw e;
      rejectVault('Wrong passphrase or damaged vault. Saved data unchanged.');
    }
  });
function draft() {
  const p = {
    provider: $('vprovider').value,
    label: $('vlabel').value.trim(),
    token: $('vtoken').value.trim(),
  };
  if (!p.label || !p.token || /\s/.test(p.token) || p.label.includes(p.token))
    rejectVault('Enter a separate account name and a token without spaces.');
  for (const k of Object.keys(extras[p.provider] || {})) {
    p[k] = $('vf' + k).value.trim();
    if (k === 'pin' && p[k] && !/^[a-zA-Z0-9_-]+$/.test(p[k]))
      rejectVault('Enter the resource ID only.');
    if (!p[k] && k !== 'pin' && p.provider !== 'Vercel')
      rejectVault('Complete the provider fields.');
  }
  return p;
}
async function inspect(p, n) {
  valid(n);
  const data = local ? (await call('inspect', { profile: p })).rows : await inventory(p);
  valid(n);
  return data.map((r) => ({
    ...r,
    account: p.label,
    key: JSON.stringify([p.label, r.type, r.id]),
  }));
}
async function stamp(p, n) {
  await persist(
    profiles.map((q) => (q === p ? { ...p, checked: Date.now() } : q)),
    n,
  );
}
let tested = null;
$('vault').addEventListener('input', () => {
  tested = null;
  message('');
});
$('vault').addEventListener('close', () => {
  tested = null;
});
$('vtest').onclick = () =>
  operate(async (n) => {
    const p = draft();
    tested = null;
    const data = await inspect(p, n);
    tested = Date.now();
    message('Read succeeded · ' + data.length + ' items. Save locally to reuse.');
  });
$('vsave').onclick = () =>
  operate(async (n) => {
    const p = draft();
    if (profiles.some((q) => q.label.toLowerCase() === p.label.toLowerCase()))
      rejectVault('Name already used. Choose another or remove the old entry first.');
    await persist([...profiles, { ...p, checked: tested }], n);
    wipe();
    fields();
    tested = null;
    $('vault').scrollTop = 0;
  });
async function loadProfile(p, n, write = false) {
  valid(n);
  const data = write ? await inventory(p) : await inspect(p, n);
  valid(n);
  await stamp(p, n);
  valid(n);
  activeProfile = p.label;
  manage = write;
  accounts = [];
  reset(
    'Vault',
    data,
    (manage ? 'LIVE · Managed · ' : 'Read-only · ') +
      p.provider +
      ' · ' +
      data.length +
      ' items. ' +
      (p.pin ? 'Restricted to ' + p.pin + '. ' : '') +
      'Lock the vault to clear.',
  );
  $('vault').close();
  window.scrollTo(0, 0);
}
async function refreshVault() {
  const n = epoch;
  try {
    await loadProfile(
      profiles.find((p) => p.label === activeProfile),
      n,
      manage,
    );
  } catch (e) {
    if (n === epoch) note('Previous results may be stale. ' + explain(e));
  }
}

// Direct mode is deliberately separate from operator or simulated requests.
function directPolicy(r, a) {
  if (a === 'Delete' && ['Site', 'Project'].includes(r.type))
    return 'Whole site and project deletion is disabled in direct mode.';
  if (r.type === 'Deployment' && !['Ready', 'Failed', 'Cancelled'].includes(r.state))
    return 'Deployment state is not final or is unknown.';
  if (r.provider === 'Netlify' && r.type === 'Site' && r.manual && a === 'Deploy')
    return 'Manual site. Connect a repository before triggering a build.';
  if (r.state === 'Suspended') return 'Suspended service.';
  return guard(r, a);
}
function directPlan(targets, action) {
  if (
    !key ||
    !manage ||
    !targets.length ||
    targets.length > 5 ||
    (targets.length > 1 && (action !== 'Archive' || targets.some((x) => x.type !== 'Repository')))
  )
    throw Error('Archive up to five repositories. Other direct actions require one item.');
  for (const x of targets)
    if (
      x.account !== activeProfile ||
      x.provider !== targets[0].provider ||
      (action !== 'Upload' && directPolicy(x, action))
    )
      throw Error('Unsupported batch or protected resource.');
  const r = targets[0],
    reason = action === 'Upload' ? '' : directPolicy(r, action);
  if (reason) throw Error(reason);
  const c = profiles.find((x) => x.label === activeProfile);
  if (!c || r.account !== c.label || r.provider !== c.provider)
    throw Error('Reopen the saved account.');
  if (action !== 'Upload') command(c, r, action);
  const suffix = Array.from(randomBytes(4), (v) => v.toString(16).padStart(2, '0')).join('');
  return {
    targets,
    action,
    phrase: action.toUpperCase() + ' ' + targets.length + ' ' + suffix,
    expires: Date.now() + 90000,
    epoch,
    account: activeProfile,
    kind: 'direct',
  };
}
function stillApproved(p) {
  valid(p.epoch);
  if (
    $('level').value !== 'Operator' ||
    p.kind !== 'direct' ||
    !key ||
    mode !== 'Vault' ||
    !manage ||
    activeProfile !== p.account ||
    Date.now() >= p.expires ||
    localStorage.getItem(storeName) !== snapshot
  )
    throw Error('Approval expired or vault changed. Review again.');
}
async function executeDirect(p, secret) {
  stillApproved(p);
  const r = p.targets[0],
    box = JSON.parse(snapshot);
  let c;
  try {
    const raw = await crypto.subtle.importKey('raw', utf.encode(secret), 'PBKDF2', false, [
      'deriveKey',
    ]);
    const k = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(box.salt), iterations: 600000 },
      raw,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt'],
    );
    const clear = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(box.iv) },
      k,
      new Uint8Array(box.cipher),
    );
    c = JSON.parse(new TextDecoder().decode(clear)).find(
      (x) => x.label === p.account && x.provider === r.provider,
    );
    if (!c || r.account !== p.account) throw Error();
  } catch {
    throw Error('Vault verification failed. No action sent.');
  }
  stillApproved(p);
  note('Checking current provider data…');
  let sent = 0;
  try {
    for (const r of p.targets) {
      stillApproved(p);
      let fresh;
      try {
        fresh = await inventory(c);
      } catch {
        throw Error('Could not verify current inventory. No action sent.');
      }
      stillApproved(p);
      if (!sent && p.targets.length > 1) {
        const all = batch(
          fresh,
          p.targets.map((x) => x.key),
          p.action,
        );
        if (JSON.stringify(all) !== JSON.stringify(p.targets))
          throw Error('Batch changed. Refresh before retrying.');
      }
      const [target] =
        p.action === 'Upload'
          ? fresh.filter((x) => x.key === r.key)
          : batch(fresh, [r.key], p.action);
      if (
        JSON.stringify(target) !== JSON.stringify(r) ||
        (p.action !== 'Upload' && directPolicy(target, p.action))
      )
        throw Error('Resource changed. Refresh and review again. No action sent.');
      guardLevel([target], p.action);
      if (p.action === 'Delete' && target.type === 'Repository') {
        const current = await api(
          c,
          '/repos/' +
            target.name.split('/').map(encodeURIComponent).join('/') +
            '/commits/' +
            encodeURIComponent(target.branch),
        );
        if (!verified || current.sha !== verified.head)
          throw Error('Source changed. Make a new backup.');
      }
      const args = p.action === 'Upload' ? null : command(c, target, p.action);
      stillApproved(p);
      rows = [];
      render();
      const label = p.action + ' · ' + c.provider + ' · ' + c.label + ' · ' + r.name + ' · ' + r.id;
      note('Sending ' + label);
      try {
        const result = args ? await api(c, ...args) : await uploadSite(c, target, p);
        if (
          ['Deploy', 'Redeploy', 'Upload'].includes(p.action) &&
          ['Vercel', 'Netlify'].includes(c.provider)
        ) {
          if (
            !result?.id ||
            result.error ||
            /^(ERROR|FAILED|CANCELED|CANCELLED)$/i.test(result.readyState || result.state) ||
            (result.projectId &&
              result.projectId !== target.id &&
              result.projectId !== target.parent) ||
            (result.site_id && result.site_id !== target.id)
          )
            throw Error();
        }
        if (c.provider === 'Railway' && !result.data?.deploymentRedeploy?.id) throw Error();
        sent++;
        if (p.epoch === epoch)
          note('Request accepted · ' + label + '. Refresh to verify completion.');
      } catch (e) {
        if (p.epoch === epoch)
          note(
            'Unconfirmed · ' +
              label +
              '. Check the provider before retrying. ' +
              (/^Provider HTTP [0-9]{3}$/.test(e.message)
                ? e.message
                : 'Network or browser access may be restricted.'),
          );
        break;
      }
    }
  } catch (e) {
    if (sent)
      throw Error(
        sent +
          ' of ' +
          p.targets.length +
          ' requests accepted. Stopped before the next request. Refresh before retrying.',
      );
    throw e;
  }
  if (p.epoch === epoch && p.targets.length > 1)
    note(sent + ' of ' + p.targets.length + ' requests accepted. Check activity before retrying.');
  window.scrollTo(0, 0);
}

// Guardian policy and protected resources
const level = () => $('level').value;
const protectedId = (r, type, id) =>
  profiles.some(
    (p) =>
      p.provider === r.provider && p.stars?.includes(JSON.stringify([p.label, type, String(id)])),
  );
const starred = (r) => shields.has(r.key) || protectedId(r, r.type, r.id);
const frozen = (r) =>
  r.locked ||
  starred(r) ||
  (!!r.parent &&
    ['Site', 'Project'].some(
      (t) =>
        protectedId(r, t, r.parent) ||
        shields.has(JSON.stringify([r.account, t, String(r.parent)])),
    ));
const rootName = (r) => r.name.split('/').pop().toLowerCase();
function linkFor(r) {
  return (
    r.repo ||
    ((r.parent || r.projectId) &&
      rows.find((x) => x.account === r.account && x.id === (r.parent || r.projectId))?.repo) ||
    ''
  );
}
function guardLevel(targets, a) {
  if (level() === 'Restricted' || targets.some(frozen))
    throw Error('Guardian protection is active.');
  if (mode === 'Simulation') return;
  if (level() !== 'Operator') throw Error('Choose Operator for reviewed live actions.');
  for (const r of targets) {
    if (a === 'Delete' && r.type === 'Repository') {
      if (r.provider !== 'GitHub' || mode !== 'Vault')
        throw Error('Only verified GitHub source backups support repository deletion.');
      if (r.admin !== true) throw Error('GitHub admin permission unconfirmed. Deletion blocked.');
      if (
        rows.some((x) => linkFor(x).toLowerCase() === r.name.toLowerCase()) ||
        knownLinks.has(r.name.toLowerCase())
      )
        throw Error('Linked hosting detected.');
      if (!verified || verified.key !== r.key || verified.revision !== r.revision)
        throw Error(
          'Save and reload a matching GitHub source ZIP first. Other providers need external recovery verification.',
        );
    }
  }
}
function clearHub() {
  clearInterval(monitor);
  monitor = null;
  alerts = false;
  $('period3').value = '0';
  for (const d of sites.values()) if (d.img) URL.revokeObjectURL(d.img);
  knownLinks.clear();
  sites.clear();
  expenses.length = 0;
  staged = null;
  verified = null;
  for (const k of [
    'sites3',
    'siteResult',
    'costResult',
    'diagnosis',
    'archiveResult',
    'backupResult',
    'result3',
    'decisions',
    'summary3',
    'groups',
  ])
    $(k).replaceChildren();
  for (const k of [
    'log3',
    'picture3',
    'url3',
    'expiry3',
    'zip3',
    'query3',
    'service3',
    'vaultIn',
    'verify3',
    'units3',
    'quota3',
  ])
    $(k).value = '';
}
function downloadFile(name, blob) {
  const el = node('a', '');
  el.download = '4P3X-PreFlight-' + name;
  el.href = URL.createObjectURL(blob);
  el.click();
  setTimeout(() => URL.revokeObjectURL(el.href), 30000);
}
const jsonBlob = (obj) => new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
const requireCondition = (ok, msg) => {
  if (!ok) throw Error(msg);
};
function bindStudioAction(id, fn) {
  $(id).onclick = async () => {
    if (busy || working) return;
    const n = epoch;
    busy = true;
    $(id).disabled = true;
    $('result3').textContent = 'Working…';
    try {
      const msg = await fn(n);
      if (n === epoch) $('result3').textContent = msg || '';
    } catch (e) {
      if (n === epoch) {
        const msg = e.message || 'Check input.';
        $('result3').textContent = msg;
        note(msg);
        if (!studio) window.scrollTo(0, 0);
      }
    } finally {
      busy = false;
      $(id).disabled = false;
      count();
    }
  };
}

// Project tools and multi-account scans
function openHub() {
  studio = true;
  $('hub').hidden = false;
  $('classic').hidden = true;
  $('result3').textContent = '';
  const groupMap = new Map(),
    hashes = new Map();
  for (const r of rows) {
    const k =
      r.type === 'Repository'
        ? r.name
        : linkFor(r) || r.account + ' / ' + (r.parent || r.projectId || r.name);
    if (!groupMap.has(k)) groupMap.set(k, []);
    groupMap.get(k).push(r);
    if (r.commit) {
      if (!hashes.has(r.commit)) hashes.set(r.commit, new Set());
      hashes.get(r.commit).add(r.key);
    }
  }
  $('summary3').textContent =
    groupMap.size +
    ' groups · ' +
    rows.filter((r) => r.type !== 'Repository' && !linkFor(r)).length +
    ' without source links · ' +
    [...hashes.values()].filter((x) => x.size > 1).length +
    ' shared commit IDs';
  $('groups').replaceChildren();
  for (const [k, g] of groupMap) {
    const box = node('section', '');
    box.append(node('strong', k));
    const ordered = g
      .slice()
      .sort((a, b) => (Date.parse(b.activity) || 0) - (Date.parse(a.activity) || 0));
    const live = ordered.find((r) => r.target === 'production' && r.state === 'Ready');
    box.append(
      node('p', [...new Set(g.map((r) => r.provider))].join(' · ') + ' · ' + g.length + ' items'),
    );
    if (live)
      box.append(
        node('small', 'Latest ready production record · ' + (live.commit || live.id).slice(0, 14)),
      );
    const history = node('details', '');
    history.append(node('summary', 'Timeline & revisions'));
    for (const r of ordered)
      history.append(
        node(
          'p',
          [r.activity?.slice(0, 10) || 'Undated', r.name, r.target, r.state, r.commit || r.id]
            .filter(Boolean)
            .join(' · '),
        ),
      );
    box.append(history);
    $('groups').append(box);
  }
}
function showInventory() {
  studio = false;
  $('hub').hidden = true;
  $('classic').hidden = false;
  show('all');
}
$('open3').onclick = openHub;
$('back').onclick = showInventory;
$('panic').onclick = () => {
  lockVault();
  $('level').value = 'Restricted';
  events = [];
  accounts = [];
  reset('Empty', [], 'Locked. Monitoring stopped. Already dispatched actions may finish.');
  window.scrollTo(0, 0);
};
$('level').onchange = () => {
  selected.clear();
  plan = null;
  render();
  note(
    {
      Operator: 'Live changes require individual review.',
      Assistant: 'Planning enabled. Live changes blocked.',
      Observer: 'Inspection only. Simulation available.',
      Restricted: 'Action review and execution blocked.',
    }[level()],
  );
};
async function scanAccounts(n) {
  if (!key || !profiles.length) rejectVault('Unlock a populated vault first.');
  const out = [],
    failed = [];
  for (const p of profiles) {
    valid(n);
    try {
      out.push(...(await inventory(p)));
    } catch {
      failed.push(p.label);
    }
  }
  valid(n);
  for (const item of out) if (item.repo) knownLinks.add(item.repo.toLowerCase());
  accounts = [];
  reset(
    'Scan',
    out,
    'Read-only scan · ' +
      (profiles.length - failed.length) +
      ' of ' +
      profiles.length +
      ' accounts' +
      (failed.length ? ' · Failed: ' + failed.join(', ') : ''),
  );
  $('vault').close();
}
$('scanVault').onclick = () => operate(scanAccounts);
$('scan3').onclick = () => {
  if (!key) {
    $('vbutton').click();
    return;
  }
  task(() => scanAccounts(epoch));
};
$('vaultOut').onclick = () => {
  if (key && snapshot)
    downloadFile('encrypted-vault.json', new Blob([snapshot], { type: 'application/json' }));
};
$('vaultIn').onchange = () =>
  operate(async (n) => {
    const f = $('vaultIn').files[0];
    requireCondition(f && f.size < 6000000, 'Invalid file');
    const bytes = await f.text(),
      box = JSON.parse(bytes);
    if (
      !Array.isArray(box.iv) ||
      box.iv.length !== 12 ||
      !Array.isArray(box.salt) ||
      box.salt.length !== 16 ||
      !Array.isArray(box.cipher)
    )
      rejectVault('Invalid vault file.');
    const raw = await crypto.subtle.importKey(
      'raw',
      utf.encode($('vpass').value),
      'PBKDF2',
      false,
      ['deriveKey'],
    );
    const k = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(box.salt), iterations: 600000 },
      raw,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
    let data;
    try {
      data = JSON.parse(
        new TextDecoder().decode(
          await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: new Uint8Array(box.iv) },
            k,
            new Uint8Array(box.cipher),
          ),
        ),
      );
    } catch {
      rejectVault('Enter the original vault passphrase before choosing the file.');
    }
    if (
      !Array.isArray(data) ||
      data.some(
        (p) =>
          !providers.includes(p.provider) ||
          typeof p.label !== 'string' ||
          typeof p.token !== 'string',
      ) ||
      snapshot !== null ||
      localStorage.getItem(storeName) !== null
    )
      rejectVault('Recovery blocked. Use an empty profile.');
    valid(n);
    await persist(data, n, k, box.salt);
    wipe();
    fields();
    message('Vault recovered.');
  });
function cleanup() {
  requireCondition(
    level() === 'Assistant' || level() === 'Operator',
    'Select Assistant or Operator to prepare plans.',
  );
  const items = [];
  for (const r of rows) {
    if (frozen(r) || r.private || r.target === 'production' || r.policy === 'protected') continue;
    const label = r.account + ' / ' + r.name + ' · ' + r.id;
    if (r.state === 'Failed') items.push('Inspect build failure · ' + label);
    if (
      r.type === 'Repository' &&
      r.state === 'Active' &&
      Date.parse(r.activity) < Date.now() - Number($('days').value) * 86400000
    )
      items.push('Review inactivity and dependencies · ' + label);
    if (r.type !== 'Repository' && !linkFor(r)) items.push('Verify missing source link · ' + label);
  }
  $('decisions').textContent = items.join('\n') || 'No candidates under these rules.';
  note('Prepared ' + items.length + ' review items. Nothing changed.');
}
bindStudioAction('suggest', cleanup);
bindStudioAction('prior', () => {
  const ready = rows
    .filter((r) => r.type === 'Deployment' && r.state === 'Ready')
    .sort((a, b) => Date.parse(b.activity) - Date.parse(a.activity));
  $('decisions').textContent =
    ready
      .map(
        (r) =>
          r.name +
          ' · ' +
          r.id +
          ' · ' +
          r.target +
          ' · ' +
          (r.activity || '') +
          ' · ' +
          (r.provider === 'Netlify'
            ? 'Select Restore in Inventory to publish'
            : 'Inspect original revision before redeploy'),
      )
      .join('\n') || 'No ready builds.';
});
$('ask3').onclick = () => {
  $('commands').hidden = !$('commands').hidden;
  if (!$('commands').hidden) $('query3').focus();
};
$('query3').onkeydown = (e) => {
  if (e.key === 'Enter') $('run3').click();
};
bindStudioAction('run3', () => {
  const q = $('query3').value.trim().toLowerCase();
  if (
    /latest|versions?|briefing|portfolio|rescue|costs?/.test(q) &&
    !/delete|deploy\b|publish|remove/.test(q)
  ) {
    const tab = /portfolio/.test(q)
      ? 'proof4'
      : /rescue/.test(q)
        ? 'lab4'
        : /cost/.test(q)
          ? 'finance4'
          : 'map4';
    $('find4').value = q.replace(/^.*?(?:versions?|latest|briefing)(?: of| for)?(?: my)?\s*/, '');
    busy = false;
    openTool(tab);
    return;
  }
  if (/cleanup|clean up/.test(q)) {
    openHub();
    $('suggest').closest('details').open = true;
    cleanup();
    $('suggest').scrollIntoView();
    return;
  }
  requireCondition(
    !/delete|deploy\b|remove|publish|archive\b|restore/.test(q),
    'Commands cannot perform changes. Use a reviewed action.',
  );
  showInventory();
  $('search').value = '';
  $('account').value = '';
  selected.clear();
  const duration = q.match(/(\d+)\s*(day|month|year)/);
  if (duration)
    $('days').value = Math.min(
      3650,
      Number(duration[1]) * { day: 1, month: 30, year: 365 }[duration[2]],
    );
  const hit = [
    [/failed|broken builds/, 'Failed'],
    [/unlinked|orphan|without.*source/, 'Unlinked'],
    [/duplicate|same name/, 'Same name'],
    [/idle|unused|inactive|months|days|years/, 'Idle'],
    [/protected/, 'Protected'],
    [/review/, 'Needs review'],
  ].find(([re]) => re.test(q));
  $('filter').value = hit ? hit[1] : 'All items';
  if (!hit)
    $('search').value = q
      .replace(/^(find|show|search)( me)?( for)?( everything about)? /, '')
      .replace(/^all$/, '');
  render();
  note('Local filter · ' + $('filter').value + ' · No changes made.');
});
$('history3').onclick = () => $('logs').click();
bindStudioAction('report3', () => {
  const evidence = {
    mode,
    generated: new Date().toISOString(),
    items: rows.length,
    providers: providers.map((provider) => {
      const subset = rows.filter((r) => r.provider === provider);
      return {
        provider,
        repositories: subset.filter((r) => r.type === 'Repository').length,
        deployments: subset.filter((r) => r.type === 'Deployment').length,
        failed: subset.filter((r) => r.state === 'Failed').length,
      };
    }),
    scope: 'Current inventory only. Not an attribution or complete historical record.',
  };
  downloadFile('evidence.json', jsonBlob(evidence));
});
bindStudioAction('snapshot3', async (n) => {
  const payload = JSON.stringify({ mode, inventory: rows }),
    sha256 = await digest(utf.encode(payload));
  valid(n);
  downloadFile('inventory-checked.json', jsonBlob({ sha256, payload }));
  $('backupResult').textContent = 'Metadata SHA-256 ' + sha256;
});
$('verify3').onchange = async () => {
  const f = $('verify3').files[0],
    n = epoch;
  try {
    requireCondition(f.size < 20000000, 'Size');
    const { payload, sha256 } = JSON.parse(await f.text());
    requireCondition((await digest(utf.encode(payload))) === sha256, 'Mismatch');
    valid(n);
    $('backupResult').textContent =
      'Checksum matches · ' + JSON.parse(payload).inventory.length + ' records. Metadata only.';
  } catch {
    if (epoch === n) $('backupResult').textContent = 'Unreadable or changed snapshot.';
  }
};

// Source verification and static deployment
let receipt = null;
function selectedManagedResource() {
  const item = rows.find((r) => selected.has(r.key));
  requireCondition(
    item && selected.size === 1 && mode === 'Vault' && manage,
    'Open Vault → Manage, then select exactly one item in Inventory.',
  );
  return item;
}
function binary64(arr) {
  let out = '';
  for (let i = 0; i < arr.length; i += 8192)
    out += String.fromCharCode(...arr.subarray(i, i + 8192));
  return btoa(out);
}
bindStudioAction('source3', async (n) => {
  const r = selectedManagedResource(),
    c = profiles.find((p) => p.label === r.account);
  requireCondition(
    c?.provider === 'GitHub' && r.type === 'Repository' && r.branch && r.revision,
    'Select a GitHub repository with a default branch.',
  );
  const base = '/repos/' + r.name.split('/').map(encodeURIComponent).join('/');
  const head = await api(c, base + '/commits/' + encodeURIComponent(r.branch));
  valid(n);
  const tree = await api(c, base + '/git/trees/' + head.commit.tree.sha + '?recursive=1');
  valid(n);
  const blobs = tree.tree.filter((f) => f.type !== 'tree');
  requireCondition(
    !tree.truncated &&
      blobs.length &&
      blobs.length <= 150 &&
      blobs.every(
        (f) =>
          f.type === 'blob' && ['100644', '100755'].includes(f.mode) && Number.isFinite(f.size),
      ) &&
      blobs.reduce((s, f) => s + f.size, 0) <= 12000000,
    'Incomplete or unsupported tree. Use a full Git backup instead.',
  );
  const files = [];
  for (const f of blobs) {
    valid(n);
    $('backupResult').textContent = 'Reading ' + (files.length + 1) + ' / ' + blobs.length;
    const obj = await api(c, base + '/git/blobs/' + f.sha);
    valid(n);
    const data = Uint8Array.from(atob(obj.content), (s) => s.charCodeAt(0));
    requireCondition(
      data.length === f.size &&
        (await digest(
          await new Blob(['blob ' + data.length + '\0', data]).arrayBuffer(),
          'SHA-1',
        )) === f.sha &&
        !new TextDecoder().decode(data.slice(0, 80)).startsWith('version https://git-lfs.'),
      'Blob mismatch or external file. Backup stopped.',
    );
    files.push({ name: f.path, data });
  }
  const zip = pack(files),
    hash = await digest(await zip.arrayBuffer());
  await unpack(zip);
  valid(n);
  receipt = { key: r.key, revision: r.revision, hash, head: head.sha };
  verified = null;
  downloadFile('source-' + r.id + '.zip', zip);
  $('backupResult').textContent =
    'Unencrypted files · ' +
    files.length +
    ' · ' +
    head.sha +
    ' · Load this ZIP in the deployment panel to verify. No Git history or executable flags.';
});
$('zip3').onchange = () => {
  staged = null;
  $('archiveResult').textContent = '';
};
bindStudioAction('inspect3', async (n) => {
  staged = null;
  verified = null;
  $('archiveResult').textContent = '';
  const zips = [...$('zip3').files];
  requireCondition(zips.length && zips.length <= 2, 'Choose one or two ZIP files.');
  const reports = [];
  for (const f of zips) {
    const data = await unpack(f),
      report = await analyseZip(data),
      rawHash = await digest(await f.arrayBuffer());
    valid(n);
    const matched = receipt && receipt.hash === rawHash;
    if (matched) verified = { ...receipt };
    reports.push(report);
    if (
      zips.length === 1 &&
      data.some((x) => x.name === 'index.html') &&
      !report.risks.length &&
      !report.blocked.length
    )
      staged = { data, hash: report.hash };
    $('archiveResult').textContent =
      reports
        .map(
          (x, i) =>
            zips[i].name +
            ' · ' +
            x.paths.length +
            ' files\nSHA-256 ' +
            x.hash +
            '\n' +
            x.risks.length +
            ' possible secret files · ' +
            x.blocked.length +
            ' non-static paths',
        )
        .join('\n') + (matched ? '\nSource backup verified against this session.' : '');
  }
  if (reports.length === 2) {
    const [a, b] = reports,
      bmap = new Map(b.paths),
      set = new Set(bmap.values());
    $('archiveResult').textContent +=
      '\n' +
      (a.hash === b.hash ? 'Identical paths and contents' : 'Different archives') +
      ' · ' +
      a.paths.filter((x) => set.has(x[1])).length +
      ' files with matching content · ' +
      a.paths.filter(([k, v]) => bmap.has(k) && bmap.get(k) !== v).length +
      ' changed in place.';
  } else
    $('archiveResult').textContent += staged
      ? '\nStatic ZIP ready for destination review.'
      : '\nUpload disabled. Check root index.html, sensitive files and supported types.';
});
bindStudioAction('ship3', () => {
  const r = selectedManagedResource();
  requireCondition(staged, 'Check one static ZIP first.');
  requireCondition(
    ((r.provider === 'Vercel' && r.type === 'Project') ||
      (r.provider === 'Netlify' && r.type === 'Site')) &&
      !frozen(r),
    'Choose an unprotected Vercel project or Netlify site.',
  );
  guardLevel([r], 'Upload');
  plan = { ...directPlan([r], 'Upload'), payload: staged };
  $('title').textContent = 'LIVE · Upload static site';
  $('review').textContent = [
    r.provider,
    r.account,
    r.name,
    r.id,
    staged.data.length + ' files',
    staged.hash,
    r.provider === 'Netlify'
      ? 'PRODUCTION · This ZIP can immediately replace the live Netlify site.'
      : 'Vercel deployment',
    'May publish publicly, replace production or incur charges. Only use reviewed, owned files.',
  ].join('\n');
  $('challenge').textContent = 'Type ' + plan.phrase + ' within 90 seconds';
  $('proof').value = '';
  $('answer').value = '';
  $('reauth').hidden = false;
  $('execute').textContent = 'Execute live';
  $('execute').disabled = true;
  $('dialog').showModal();
});
async function uploadSite(c, r, p) {
  requireCondition(p.payload && staged === p.payload && !frozen(r), 'Staging changed.');
  const files = p.payload.data;
  staged = null;
  if (c.provider === 'Netlify') {
    const res = await fetch(roots.Netlify + '/sites/' + encodeURIComponent(r.id) + '/deploys', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + c.token, 'Content-Type': 'application/zip' },
      body: pack(files),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      signal: AbortSignal.timeout(45000),
    });
    requireCondition(res.ok, 'Upload unconfirmed');
    const result = await res.json();
    requireCondition(result.id && result.site_id === r.id, 'Wrong response');
    return result;
  }
  requireCondition(c.provider === 'Vercel', 'Invalid destination');
  const result = await api(c, '/v13/deployments', 'POST', {
    name: r.name,
    project: r.id,
    files: files.map((f) => ({ file: f.name, data: binary64(f.data), encoding: 'base64' })),
  });
  requireCondition(result.id, 'Missing deployment ID');
  return result;
}

// Website health and monitoring
function parsePublicAddress() {
  let u;
  try {
    u = new URL($('url3').value);
  } catch {
    throw Error('Enter an HTTPS URL.');
  }
  requireCondition(
    u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      !u.search &&
      !u.hash &&
      /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) &&
      !/(\.local|\.internal|\.localhost|\.home|\.lan)$/.test(u.hostname),
    'Use a public HTTPS hostname without credentials or query strings.',
  );
  return u;
}
function trackSite() {
  const u = parsePublicAddress(),
    item = sites.get(u.href) || { url: u.href, state: 'Unchecked' };
  requireCondition(sites.size < 25 || sites.has(u.href), 'Up to 25 addresses per session.');
  item.expiry = $('expiry3').value || item.expiry;
  sites.set(u.href, item);
  showSites();
  return item;
}
function showSites() {
  $('sites3').replaceChildren();
  for (const s of sites.values()) {
    const box = node('section', '');
    box.append(node('strong', s.url), node('p', s.state + ' · ' + (s.at || 'No check yet')));
    if (s.expiry)
      box.append(
        node(
          'p',
          'Manual expiry · ' + Math.ceil((Date.parse(s.expiry) - Date.now()) / 86400000) + ' days',
        ),
      );
    if (s.img) {
      const img = document.createElement('img');
      img.alt = 'Local preview';
      img.src = s.img;
      box.append(img);
    }
    const btn = node('button', 'Select');
    btn.onclick = () => {
      $('url3').value = s.url;
      $('expiry3').value = s.expiry || '';
    };
    box.append(btn);
    $('sites3').append(box);
  }
}
let monitoring = false;
async function checkSites() {
  if (monitoring) return;
  const n = epoch;
  monitoring = true;
  try {
    for (const item of sites.values()) {
      if (epoch !== n || !sites.has(item.url)) break;
      let state;
      try {
        const r = await fetch(item.url, {
          method: 'HEAD',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
          credentials: 'omit',
          cache: 'no-store',
          signal: AbortSignal.timeout(8000),
        });
        state = 'HTTP ' + r.status + (r.ok ? ' · reachable' : ' · review');
      } catch {
        state = 'Unverified · network, redirect or browser restriction';
      }
      if (epoch !== n || !sites.has(item.url)) break;
      if (alerts && state !== item.state && !state.endsWith('reachable'))
        try {
          new Notification('4P3X PreFlight™ · website needs review');
        } catch {}
      item.state = state;
      item.at = new Date().toLocaleTimeString();
      showSites();
    }
  } finally {
    monitoring = false;
  }
}
bindStudioAction('track3', () => {
  trackSite();
});
bindStudioAction('health3', async () => {
  if ($('url3').value) trackSite();
  requireCondition(sites.size, 'Track an address first.');
  await checkSites();
});
bindStudioAction('dns3', async (n) => {
  const u = parsePublicAddress(),
    res = await fetch('https://dns.google/resolve?type=A&name=' + encodeURIComponent(u.hostname), {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
  const data = await res.json();
  valid(n);
  $('siteResult').textContent =
    u.hostname +
    ' · DNS status ' +
    data.Status +
    ' · ' +
    (data.Answer || []).map((x) => x.data).join(', ');
});
$('period3').onchange = () => {
  clearInterval(monitor);
  const minutes = Number($('period3').value);
  if (minutes)
    monitor = setInterval(() => {
      if (!document.hidden && sites.size) checkSites();
    }, minutes * 60000);
  $('siteResult').textContent = minutes
    ? 'Monitoring visible tab every ' + minutes + ' min.'
    : 'Monitoring stopped.';
};
bindStudioAction('notify3', async () => {
  requireCondition('Notification' in window, 'Notifications unavailable.');
  alerts = (await Notification.requestPermission()) === 'granted';
  return alerts ? 'Notifications enabled.' : 'Permission unavailable.';
});
bindStudioAction('forget3', () => {
  for (const s of sites.values()) if (s.img) URL.revokeObjectURL(s.img);
  sites.clear();
  $('period3').value = '0';
  $('period3').onchange();
  showSites();
});
function preview3(s, blob) {
  if (s.img) URL.revokeObjectURL(s.img);
  s.img = URL.createObjectURL(blob);
  showSites();
}
$('picture3').onchange = () => {
  const f = $('picture3').files[0];
  try {
    if (f && f.size <= 4000000 && ['image/jpeg', 'image/png'].includes(f.type))
      preview3(trackSite(), f);
    else throw Error('Use a PNG or JPEG under 4 MB.');
  } catch (e) {
    $('siteResult').textContent = e.message;
  }
};
bindStudioAction('capture3', async (n) => {
  requireCondition(
    navigator.mediaDevices?.getDisplayMedia,
    'Screen sharing unavailable. Attach a screenshot instead.',
  );
  const s = trackSite(),
    stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
  try {
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    await video.play();
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = Math.round((800 * video.videoHeight) / video.videoWidth);
    canvas.getContext('2d').drawImage(video, 0, 0, 800, canvas.height);
    const image = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    valid(n);
    preview3(s, image);
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
});
bindStudioAction('diagnose3', () => {
  const text = $('log3').value;
  requireCondition(text.trim(), 'Paste text first.');
  const advice = [
    [
      /cannot find module|module not found|ERR_MODULE_NOT_FOUND/i,
      'Check imports, filename case and dependency lockfile.',
    ],
    [/enoent|no such file/i, 'Check project root and output paths.'],
    [/out of memory|heap limit|killed/i, 'Check memory limits and build concurrency.'],
    [/EACCES|forbidden|unauthorized|\b(401|403)\b/i, 'Check token scope and provider permissions.'],
    [/timed? ?out|ETIMEDOUT/i, 'Check external dependencies and build duration.'],
    [/ERESOLVE|peer dep/i, 'Resolve incompatible dependency versions.'],
    [/syntaxerror|unexpected token/i, 'Check syntax and runtime compatibility.'],
    [/429|rate limit/i, 'Wait for the provider quota to reset.'],
  ]
    .filter(([re]) => re.test(text))
    .map((x) => x[1]);
  $('diagnosis').textContent =
    (sensitive(text)
      ? 'Possible secret found. Review privately and rotate exposed keys.'
      : 'No known credential pattern found.') +
    '\n' +
    (advice.join('\n') || 'No known build pattern matched.');
  $('log3').value = '';
});
function costs() {
  $('costResult').textContent =
    expenses
      .map((x) => x.name + ' · ' + x.used + ' / ' + x.quota + ' · £' + x.cost.toFixed(2))
      .join('\n') +
    '\nMonthly estimate £' +
    expenses.reduce((a, x) => a + x.cost, 0).toFixed(2);
}
bindStudioAction('cost3', () => {
  const name = $('service3').value.trim(),
    nums = ['units3', 'quota3', 'base3', 'rate3'].map((x) => $(x).valueAsNumber);
  requireCondition(
    name && nums.every((x) => Number.isFinite(x) && x >= 0 && x <= 1e12),
    'Enter a name and non-negative amounts.',
  );
  const [used, quota, base, rate] = nums;
  expenses.push({ name, used, quota, cost: base + Math.max(0, used - quota) * rate });
  costs();
});
bindStudioAction('clearCost', () => {
  expenses.length = 0;
  costs();
});

// Workspace navigation and daily briefing
let workingCopies = [],
  costPlans = [],
  workspaceGeneration = 0;
const showText = (id, lines) => {
  $(id).textContent = Array.isArray(lines) ? lines.join('\n') : lines;
};
function renderBriefing() {
  const failed = rows.filter((r) => r.state === 'Failed').length;
  const idle = rows.filter(
    (r) => r.state === 'Active' && Date.parse(r.activity) < Date.now() - 90 * 86400000,
  ).length;
  showText('day4', new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));
  showText(
    'today4',
    failed
      ? failed + ' failed build' + (failed === 1 ? '' : 's') + ' to review'
      : rows.length
        ? 'No failed builds listed'
        : 'Start with a project',
  );
  showText(
    'brief4',
    [
      mode,
      rows.length + ' items',
      idle + ' idle repos',
      costPlans.filter((x) => !x.alt && x.used > 0 && x.used >= x.quota * 0.8).length +
        ' usage alerts',
    ].join('  ·  '),
  );
}
function closeTool() {
  $('bench4').hidden = true;
  for (const k of ['quick', 'stats', 'classic']) $(k).hidden = false;
  $('hub').hidden = true;
  studio = false;
}
function clearWorkspaceViews() {
  for (const k of [
    'maplist4',
    'hits4',
    'effect4',
    'perm4',
    'target4',
    'choices4',
    'report4',
    'status4',
    'find4',
    'author4',
  ]) {
    $(k).replaceChildren();
    if ($(k).tagName === 'INPUT') $(k).value = '';
  }
}
function purgeWorkspace() {
  workspaceGeneration++;
  workingCopies = [];
  costPlans = [];
  closeTool();
  clearWorkspaceViews();
  for (const el of $('bench4').querySelectorAll('input')) {
    if (el.type === 'checkbox') el.checked = false;
    else el.value = el.defaultValue;
  }
  for (const el of $('bench4').querySelectorAll('pre')) el.textContent = '';
  $('changePath').replaceChildren();
  showText('rootHint', '');
  showText('releaseBadge', '');
  $('copy4').replaceChildren();
  $('assets4').hidden = true;
  renderBriefing();
}
function openTool(tab) {
  if (busy || working) return;
  $('bench4').hidden = false;
  for (const k of ['quick', 'stats', 'classic', 'hub', 'commands']) $(k).hidden = true;
  for (const b of $('tabs4').children) {
    const hit = b.dataset.tool === tab;
    $(b.dataset.tool).hidden = !hit;
    if (hit) showText('tooltitle4', b.textContent);
  }
  showText('status4', '');
  if (tab === 'map4') renderProjectMap();
  if (tab === 'finance4') renderCosts();
  if (tab === 'proof4') renderShareChoices();
  $('bench4').scrollIntoView({ block: 'start' });
}
for (const b of $('tabs4').children) b.onclick = () => openTool(b.dataset.tool);
$('exit4').onclick = () => {
  closeTool();
  showInventory();
  window.scrollTo(0, 0);
};
function bindToolAction(id, fn) {
  $(id).onclick = async () => {
    if (busy || working) return;
    const n = workspaceGeneration,
      ok = () => requireCondition(n === workspaceGeneration, 'Session expired.');
    busy = true;
    $(id).disabled = true;
    // Freeze archive selection while a review or export is in flight.
    const controls = ['files4', 'folder4', 'unwrap', 'copy4'].map($);
    for (const control of controls) control.disabled = true;
    showText('status4', 'Working…');
    try {
      const msg = await fn(ok);
      if (n === workspaceGeneration) showText('status4', msg || '');
    } catch (e) {
      if (n === workspaceGeneration)
        showText('status4', e.message || 'Unable to complete the operation.');
    } finally {
      busy = false;
      $(id).disabled = false;
      for (const control of controls) control.disabled = false;
      count();
    }
  };
}

// Dependency map and consequence review
function projectGroup(r) {
  return (
    r.type === 'Repository'
      ? r.name
      : linkFor(r) || r.provider + ' / ' + r.account + ' / ' + (r.parent || r.projectId || r.id)
  ).toLowerCase();
}
function renderProjectMap() {
  const q = $('find4').value.trim().toLowerCase(),
    box = $('maplist4'),
    groups = new Map();
  box.replaceChildren();
  $('target4').replaceChildren();
  showText('effect4', '');
  for (const r of rows) {
    const k = projectGroup(r);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  let hits = 0;
  for (const [k, g] of groups) {
    if (
      ![
        k,
        ...g.flatMap((r) => [
          r.name,
          r.id,
          r.provider,
          r.account,
          r.url,
          r.commit,
          r.state,
          r.target,
        ]),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    )
      continue;
    hits++;
    for (const r of g)
      $('target4').add(new Option(r.provider + ' · ' + r.name + ' · ' + r.id, r.key));
    if (hits > 80) continue;
    const d = node('details', '');
    d.open = hits === 1;
    d.append(node('summary', k + ' · ' + g.length + ' records'));
    d.append(node('pre', describeTimeline(g).slice(0, 3).join('\n')));
    for (const r of g.slice(0, 80)) {
      const el = node('div', '', 'graph4'),
        h = scoreHealth(r);
      el.append(
        node('strong', r.provider + ' / ' + r.name + ' · ' + r.state),
        node(
          'p',
          [r.target, r.commit || r.id, r.activity || 'undated'].filter(Boolean).join(' · '),
        ),
        node('small', 'Health ' + h.score + ' / 100 · ' + h.why),
      );
      if (r.parent || linkFor(r)) el.prepend(node('p', 'Linked from ' + (r.parent || linkFor(r))));
      d.append(el);
    }
    if (g.length > 80)
      d.append(node('small', 'Showing 80. See the full timeline in Project tools.'));
    box.append(d);
  }
  for (const x of workingCopies) {
    const matches = x.report.paths.map((p) => p[0]).filter((p) => p.toLowerCase().includes(q));
    if (matches.length || x.name.toLowerCase().includes(q))
      box.prepend(
        node(
          'pre',
          x.name +
            ' · local · ' +
            (x.report.version || 'unversioned') +
            ' · untested\n' +
            matches.slice(0, 20).join('\n'),
        ),
      );
  }
  showText(
    'hits4',
    hits +
      ' groups · ' +
      workingCopies.length +
      ' local archives searched. Showing up to 80 groups. Links use declared repository names or parent IDs. Confirm ambiguous matches.',
  );
}
$('find4').oninput = renderProjectMap;
$('impact4').onclick = () => {
  const r = rows.find((x) => x.key === $('target4').value),
    a = $('simulate4').value;
  if (!r) return showText('effect4', 'Select a record first.');
  let reason = '';
  try {
    batch(rows, [r.key], a);
    guardLevel([r], a);
    if (mode !== 'Simulation') reason = directPolicy(r, a);
  } catch (e) {
    reason = e.message;
  }
  const related = rows.filter((x) => x !== r && projectGroup(x) === projectGroup(r));
  showText('effect4', [
    reason ? 'Blocked · ' + reason : 'No local policy block detected. Permissions unverified.',
    impact(r, a),
    related.length +
      ' related records · ' +
      related.filter((x) => x.target === 'production').length +
      ' production',
    ...related.slice(0, 30).map((x) => x.provider + ' / ' + x.name + ' · ' + x.state),
    'No changes sent. Relationships can be incomplete.',
  ]);
};
$('permit4').onclick = () => {
  const admins = rows.filter((r) => r.admin === true);
  showText('perm4', [
    'Reported repository admin access · ' + admins.length,
    ...admins.map((r) => r.name + ' · review need for admin access'),
    ...profiles.map(
      (p) =>
        p.provider +
        ' · ' +
        p.label +
        ' · ' +
        (p.pin ? 'local ID filter only' : 'no local ID filter'),
    ),
    'Admin flags describe reported account permissions. Token grants may differ. Check scopes with the provider before enabling writes.',
  ]);
};

// Local rescue and recovery
const selectedArchive = () => {
  const x = workingCopies[Number($('copy4').value)];
  requireCondition(x, 'Analyse a project first.');
  return x;
};
function releaseComparison() {
  return workingCopies.length === 2 ? compareReleases(...workingCopies) : null;
}
function renderChecker() {
  const paired = workingCopies.length === 2;
  $('compareSettings').hidden = !paired;
  const budget = $('budget').valueAsNumber;
  const strict = $('strictCheck').checked;
  const freeze = paired && $('freezeCheck').checked;
  const growth = paired && $('growthCheck').value !== '' ? $('growthCheck').valueAsNumber : null;
  $('copyCommand').disabled = true;
  $('saveDiagnostic').disabled = true;
  showText('diagnostic', '');
  showText('cliCommand', '');
  if (
    !Number.isInteger(budget) ||
    budget < 1 ||
    budget > 12000 ||
    (growth !== null && (!Number.isInteger(growth) || growth < 0 || growth > 12000))
  ) {
    showText('cliVerdict', 'Check limits before running.');
    return;
  }
  const candidate = workingCopies.at(-1);
  if (!candidate) return;
  const result = assessRelease(candidate, paired ? workingCopies[0] : null, {
    budget,
    strict,
    freeze,
    growth,
  });
  showText('diagnostic', formatDiagnostic(result));
  $('saveDiagnostic').disabled = false;
  // Never interpolate filenames or imported strings into a shell command.
  const args = [
    'node 4p3x-preflight.mjs candidate.zip',
    paired ? 'baseline.zip' : '',
    '--budget-kb ' + budget,
    strict ? '--strict' : '',
    freeze ? '--freeze-deps' : '',
    growth !== null ? '--max-growth-kb ' + growth : '',
    $('unwrap').checked ? '--unwrap' : '',
    '--text',
  ];
  showText(
    'cliVerdict',
    (paired ? 'Second ZIP' : 'Selected project') +
      ' · ' +
      result.verdict +
      ' · ' +
      (result.findings.join(' · ') || 'Selected checks passed'),
  );
  showText('cliCommand', args.filter(Boolean).join(' '));
  $('copyCommand').disabled = false;
}
for (const field of ['strictCheck', 'freezeCheck', 'growthCheck']) $(field).oninput = renderChecker;
$('copyCommand').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('cliCommand').textContent);
    showText('status4', 'Copied command with placeholder filenames.');
  } catch {
    showText('status4', 'Select the command and copy it manually.');
  }
};
$('tryChecker').onclick = () => {
  openTool('lab4');
  $('sample4').click();
};
function refreshBudget() {
  renderChecker();
  const copy = selectedArchive();
  try {
    const summary = releaseSummary(copy, $('budget').valueAsNumber);
    showText(
      'releaseBadge',
      summary.privacyFlags
        ? 'Privacy review'
        : summary.overBudget
          ? 'Over limit'
          : 'Within size limit',
    );
    showText(
      'weight',
      summary.expandedBytes.toLocaleString('en-GB') +
        ' bytes expanded · ' +
        summary.files +
        ' files · ' +
        summary.duplicateBytes +
        ' repeated bytes',
    );
  } catch (e) {
    showText('releaseBadge', 'Check limit');
    showText('weight', e.message);
  }
}
function renderRelease() {
  const copy = selectedArchive(),
    diff = releaseComparison();
  refreshBudget();
  showText(
    'rootHint',
    copy.unwrapped
      ? 'Working copy excludes one outer folder. Backups and exports use this layout.'
      : copy.root
        ? 'One outer folder detected. Tick the option above and analyse again to use its contents.'
        : 'Using original folder structure.',
  );
  showText(
    'largest',
    copy.largest.map(([p, n]) => n.toLocaleString('en-GB') + ' B · ' + p),
  );
  showText('preflight', [
    copy.blocked.size + ' flagged files · review before sharing',
    ...[...copy.blocked].slice(0, 30),
    ...(copy.manifest.length
      ? copy.manifest
      : ['No manifest path hints. Test installation on a real device.']),
  ]);
  $('comparePanel').hidden = !diff;
  $('changePath').replaceChildren();
  showText('snippet', '');
  showText('releaseChanges', '');
  if (!diff) return;
  showText('releaseChanges', [
    diff.delta + ' bytes net change',
    diff.added + ' added · ' + diff.removed + ' removed · ' + diff.changed.length + ' modified',
    diff.moves.length + ' possible moves (included in additions and removals)',
    ...diff.moves.slice(0, 35),
    diff.invalid
      ? 'Invalid package metadata. Dependency comparison unavailable.'
      : diff.dependencies.length + ' dependency changes',
    ...diff.dependencies.slice(0, 50),
  ]);
  for (const path of diff.changed) $('changePath').add(new Option(path, path));
  $('showChange').hidden = !diff.changed.length;
  $('changePath').hidden = !diff.changed.length;
}
$('budget').oninput = () => {
  if (workingCopies.length) refreshBudget();
};
$('changePath').onchange = () => showText('snippet', '');
$('showChange').onclick = () => {
  if (workingCopies.length === 2)
    showText('snippet', firstChange(...workingCopies, $('changePath').value));
};
bindToolAction('saveDiagnostic', () => {
  renderChecker();
  requireCondition(
    workingCopies.length && !$('saveDiagnostic').disabled,
    'Review a candidate with valid limits first.',
  );
  downloadText('diagnostic.md', $('diagnostic').textContent);
});
bindToolAction('issueReport', () => {
  const summary = releaseSummary(
    workingCopies.at(-1),
    $('budget').valueAsNumber,
    releaseComparison(),
  );
  downloadFile('review-counts.json', jsonBlob(summary));
});

function showWorkingCopy() {
  const { report: r, name } = selectedArchive();
  renderRelease();
  staged = null;
  $('consent4').checked = false;
  showText('move4', '');
  showText('repair4', [
    name + ' · ' + (r.version || 'version unknown'),
    ...(selectedArchive().blocked.size
      ? ['Preview hidden due to privacy flags.']
      : [r.title, r.preview]),
    '',
    'Static upload filter · ' + (r.eligible ? 'passed' : 'blocked'),
    r.external + ' external or special references · verify offline behaviour',
    r.deps.length + ' package dependencies · ' + r.deps.slice(0, 35).join(', '),
    'Possible secrets · ' + r.risks.length,
    ...r.risks,
    'Non-static paths · ' + r.blocked.length,
    ...r.blocked.slice(0, 20),
    'Identical file groups · ' + r.duplicates.length,
    ...r.duplicates.slice(0, 15),
    'Repair hints · ' + r.issues.length,
    ...r.issues,
    'Static checks only. Build, browser and accessibility tests still needed.',
  ]);
}
$('copy4').onchange = showWorkingCopy;
async function inspectArchives(list, ok) {
  staged = null;
  workingCopies = [];
  $('assets4').hidden = true;
  showText('analysis4', '');
  $('changePath').replaceChildren();
  showText('rootHint', '');
  showText('releaseBadge', '');
  $('copy4').replaceChildren();
  requireCondition(list.length && list.length <= 2, 'Choose one or two ZIPs.');
  const next = [],
    unwrap = $('unwrap').checked;
  for (const blob of list) {
    const files = await unpack(blob),
      copy = await reviewCopy(files, unwrap);
    ok();
    next.push({ name: blob.name, ...copy });
  }
  requireCondition(unwrap === $('unwrap').checked, 'Folder option changed. Analyse again.');
  workingCopies = next;
  for (const [i, x] of next.entries()) $('copy4').add(new Option(x.name, i));
  showText('analysis4', [
    ...next.map((x) => x.name + ' · ' + x.files.length + ' files\nSHA-256 ' + x.report.hash),
    ...(next.length === 2 ? compareArchives(...next.map((x) => x.report)) : []),
  ]);
  $('assets4').hidden = false;
  showWorkingCopy();
}
function invalidateReview() {
  staged = null;
  workingCopies = [];
  $('assets4').hidden = true;
  $('copy4').replaceChildren();
  $('changePath').replaceChildren();
  $('consent4').checked = false;
  for (const id of [
    'snippet',
    'repair4',
    'analysis4',
    'move4',
    'releaseChanges',
    'preflight',
    'largest',
    'rootHint',
    'weight',
  ])
    showText(id, '');
}
$('unwrap').onchange = invalidateReview;
$('files4').onchange = () => {
  invalidateReview();
  $('folder4').value = '';
};
$('folder4').onchange = () => {
  invalidateReview();
  $('files4').value = '';
};
$('lab4').ondragover = (e) => e.preventDefault();
$('lab4').ondrop = (e) => {
  e.preventDefault();
  if (busy) return;
  $('files4').files = e.dataTransfer.files;
  $('files4').onchange();
  $('rescue4').click();
};
const makeTextFile = (name, text) => ({ name, data: utf.encode(text) });
bindToolAction('sample4', (ok) =>
  inspectArchives(
    [1, 2].map(
      (i) =>
        new File(
          [
            pack([
              makeTextFile(
                'index.html',
                '<title>Harbour ' + i + '</title><h1>Welcome</h1><script src="app.js"><\/script>',
              ),
              makeTextFile('style.css', 'body{color:navy}'),
              ...(i === 2 ? [makeTextFile('app.js', 'console.log(2)')] : []),
            ]),
          ],
          'harbour-v' + i + '.zip',
        ),
    ),
    ok,
  ),
);
bindToolAction('rescue4', async (ok) => {
  const folder = [...$('folder4').files];
  if (!folder.length) return inspectArchives([...$('files4').files], ok);
  requireCondition(
    folder.length <= 600 && folder.reduce((s, x) => s + x.size, 0) <= 12000000,
    'Choose up to 600 files and 12 MB.',
  );
  const items = [];
  for (const f of folder) {
    items.push({
      name: f.webkitRelativePath.split('/').slice(1).join('/'),
      data: new Uint8Array(await f.arrayBuffer()),
    });
    ok();
  }
  return inspectArchives([new File([pack(items)], 'folder.zip')], ok);
});
const downloadText = (name, text) => downloadFile(name, new Blob([text], { type: 'text/plain' }));
function buildReadme(x) {
  const r = x.report;
  return [
    '# ' + x.name,
    '',
    'Generated by 4P3X PreFlight™ 4 · Review before sharing.',
    r.paths.length + ' files · ' + (r.version || 'unknown version'),
    'Content manifest SHA-256 ' + r.hash,
    '',
    '## Run and verify',
    r.eligible
      ? 'Serve the extracted root on a trusted local static server. Check index.html, navigation and offline reload before publishing.'
      : 'Inspect build settings, dependency scripts and output paths. No static deployment approved.',
    '',
    '## Dependencies',
    r.deps.join(', ') || 'None detected in root package.json.',
    '',
    '## Review',
    ...r.issues.map((x) => '- ' + x),
    '',
    'No hosting configuration, credentials or service migration is supplied by 4P3X PreFlight™.',
  ].join('\n');
}
bindToolAction('docs4', () => {
  requireCondition(!selectedArchive().blocked.size, 'Review private files first.');
  downloadText('README.md', buildReadme(selectedArchive()));
});
bindToolAction('plan4', () => {
  requireCondition(
    !selectedArchive().blocked.size,
    'Use the counts-only export for flagged projects.',
  );
  downloadText('repair.txt', $('repair4').textContent);
});
bindToolAction('handover4', () => {
  const x = selectedArchive();
  requireCondition(
    $('consent4').checked &&
      !x.blocked.size &&
      !x.files.some((f) => /(^|\/)(\.git|\.env|node_modules)(\/|$)/i.test(f.name)),
    'Review sharing rights and remove sensitive or excluded files.',
  );
  downloadFile(
    'handover.zip',
    pack([
      makeTextFile('README.md', buildReadme(x)),
      makeTextFile('manifest.json', JSON.stringify(x.report.paths)),
      ...x.files.map((f) => ({ ...f, name: 'project/' + f.name })),
    ]),
  );
  $('consent4').checked = false;
});
bindToolAction('seal4', async (ok) => {
  const pass = $('password4').value;
  $('password4').value = '';
  const b = await cryptRecoveryFile(pack(selectedArchive().files), pass);
  ok();
  downloadFile('project.rc4', b);
});
bindToolAction('recover4', async (ok) => {
  const f = $('recovery4').files[0],
    pass = $('recoverpass4').value;
  $('recoverpass4').value = '';
  requireCondition(f, 'Choose an encrypted backup.');
  const zip = await cryptRecoveryFile(f, pass, true);
  await unpack(zip);
  ok();
  downloadFile('restored.zip', zip);
  return 'Verified and exported. No deployment sent.';
});
bindToolAction('stage4', () => {
  staged = null;
  const x = selectedArchive(),
    dest = $('dest4').value;
  requireCondition(x.report.eligible, 'Static upload filter blocked this archive.');
  if (dest === 'Other static host') {
    downloadFile('static-site.zip', pack(x.files));
    return 'Ready for manual provider upload.';
  }
  const target = rows.find(
    (r) => selected.has(r.key) && r.provider === dest && ['Site', 'Project'].includes(r.type),
  );
  if (!target || mode !== 'Vault' || !manage || selected.size !== 1) {
    showText(
      'move4',
      'Open Vault → Manage ' +
        dest +
        ' and select one destination in Inventory. Return here to prepare it.',
    );
    return;
  }
  staged = { data: x.files, hash: x.report.hash };
  closeTool();
  openHub();
  $('ship3').closest('details').open = true;
  showText(
    'archiveResult',
    x.name + ' · ' + x.report.hash + ' · ' + dest + ' / ' + target.name + ' · Ready for review.',
  );
  $('ship3').scrollIntoView();
});

// Cost comparison and waste review
function renderCosts() {
  const current = costPlans.filter((x) => !x.alt),
    alts = costPlans.filter((x) => x.alt),
    cost = (x, u = x.used) => x.base + Math.max(0, u - x.quota) * x.rate;
  const lines = ['Monthly estimates · £' + current.reduce((s, x) => s + cost(x), 0).toFixed(2)];
  for (const x of current) {
    lines.push(
      x.name +
        ' · £' +
        cost(x).toFixed(2) +
        ' · ' +
        x.used +
        '/' +
        x.quota +
        ' ' +
        x.unit +
        (x.used > x.quota
          ? ' · OVER LIMIT'
          : x.used && x.used >= x.quota * 0.8
            ? ' · NEAR LIMIT'
            : ''),
    );
    if (x.last !== null && x.bill !== null)
      lines.push('Entered bill change · £' + (x.bill - x.last).toFixed(2) + ' (unverified)');
    for (const alt of alts.filter((a) => a.unit === x.unit))
      lines.push(
        alt.name +
          ' at same usage · £' +
          cost(alt, x.used).toFixed(2) +
          ' · possible savings £' +
          Math.max(0, cost(x) - cost(alt, x.used)).toFixed(2),
      );
  }
  lines.push('Alternative plans · ' + alts.map((x) => x.name + ' / ' + x.unit).join(', '));
  const seen = new Set(),
    waste = [];
  for (const r of rows.filter((x) => x.type === 'Deployment')) {
    const k = [r.provider, r.account, r.parent || r.name, r.commit, r.target].join('|');
    if (r.state === 'Failed' || (r.commit && seen.has(k)))
      waste.push(r.name + ' · ' + (r.state === 'Failed' ? 'failed build' : 'repeated revision'));
    seen.add(k);
  }
  lines.push(
    'Review for waste · ' + waste.length + ' candidates. Repeat builds may be intentional.',
    ...waste.slice(0, 50),
  );
  showText('money4', lines);
  renderBriefing();
}
for (const id of ['cost4', 'compare4'])
  bindToolAction(id, () => {
    const name = $('service4').value.trim(),
      unit = $('unit4').value.trim().toLowerCase();
    const nums = ['used4', 'included4', 'base4', 'rate4', 'last4', 'bill4'].map((x, i) =>
      i > 3 && !$(x).value ? null : $(x).valueAsNumber,
    );
    requireCondition(
      name && unit && nums.every((v) => v === null || (Number.isFinite(v) && v >= 0 && v <= 1e10)),
      'Enter service, unit, usage, allowance and rates.',
    );
    const [used, quota, base, rate, last, bill] = nums;
    costPlans.push({ name, unit, used, quota, base, rate, last, bill, alt: id === 'compare4' });
    renderCosts();
  });
$('wipe4').onclick = () => {
  costPlans = [];
  renderCosts();
};
$('savings4').onclick = () =>
  downloadText(
    'monthly-costs.txt',
    new Date().toISOString() + ' · ' + mode + '\n' + $('money4').textContent,
  );

// Portfolio and evidence exports
function renderShareChoices() {
  const box = $('choices4');
  box.replaceChildren();
  showText('report4', '');
  rows.forEach((r, i) => {
    const label = node('label', ''),
      c = node('input', '');
    c.type = 'checkbox';
    c.value = i;
    label.append(
      c,
      node(
        'span',
        [r.provider, r.name, r.state, r.target, r.id, r.private ? 'Private' : '']
          .filter(Boolean)
          .join(' · '),
      ),
    );
    box.append(label);
  });
}
const escapeHtml = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
for (const id of ['portfolio4', 'evidence4'])
  bindToolAction(id, async (ok) => {
    const items = [...$('choices4').querySelectorAll(':checked')].map((c) => rows[c.value]);
    requireCondition(items.length, 'Choose records to share.');
    const title = $('author4').value.trim() || 'My projects';
    requireCondition(
      !sensitive(title) && items.every((r) => !sensitive(r.name)),
      'Remove potential credentials before sharing.',
    );
    const data = {
      title,
      mode,
      created: new Date().toISOString(),
      statement:
        'Selected records only. No independent verification of authorship, uptime or adoption.',
      counts: {
        records: items.length,
        repositories: items.filter((x) => x.type === 'Repository').length,
        readyDeployments: items.filter((x) => x.type === 'Deployment' && x.state === 'Ready')
          .length,
      },
      items: items.map(({ provider, name, type, state, target, activity }) => ({
        provider,
        name,
        type,
        state,
        target,
        activity,
      })),
    };
    const payload = JSON.stringify(data),
      hash = await digest(utf.encode(payload));
    ok();
    if (id === 'portfolio4') {
      const html =
        '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>' +
        escapeHtml(title) +
        '</title><style>body{max-width:740px;margin:8vh auto;padding:20px;background:#101923;color:white;font:17px system-ui}section{padding:20px;border:1px solid #345;border-radius:16px;margin:12px 0}small{color:#92ecc1}h2{overflow-wrap:anywhere}</style><small>4P3X PreFlight™ · ' +
        escapeHtml(mode) +
        '</small><h1>' +
        escapeHtml(title) +
        '</h1>' +
        items
          .map(
            (r) =>
              '<section><small>' +
              escapeHtml(r.provider) +
              '</small><h2>' +
              escapeHtml(r.name) +
              '</h2>' +
              escapeHtml([r.type, r.state, r.target, r.activity].filter(Boolean).join(' · ')) +
              '</section>',
          )
          .join('') +
        '<p>' +
        data.statement +
        '</p></html>';
      downloadFile('portfolio.html', new Blob([html], { type: 'text/html' }));
    } else
      downloadFile(
        'evidence.zip',
        pack([
          makeTextFile('records.json', payload),
          makeTextFile('SHA256.txt', hash + '  records.json'),
          makeTextFile(
            'summary.txt',
            [title, mode, data.statement, JSON.stringify(data.counts)].join('\n'),
          ),
        ]),
      );
    showText('report4', [data.statement, hash]);
  });
$('journal4').onclick = () => downloadFile('activity.json', jsonBlob(events));

// Encrypted workspaces and read-only imports
bindToolAction('save4', async (ok) => {
  const name = $('space4').value.trim(),
    pass = $('pass4').value;
  $('pass4').value = '';
  requireCondition(
    name && rows.length && rows.length <= 5000,
    'Name a workspace with 1–5,000 records.',
  );
  const blob = jsonBlob({
    schema: 4,
    name,
    mode,
    inventory: rows,
    bills: costPlans,
    at: new Date().toISOString(),
  });
  requireCondition(blob.size < 15999000, 'Workspace too large.');
  const encrypted = await cryptRecoveryFile(blob, pass);
  ok();
  downloadFile('workspace-' + name.replace(/[^a-z0-9_-]/gi, '_') + '.rc4', encrypted);
});
for (const id of ['open4', 'import4'])
  bindToolAction(id, async (ok) => {
    const open = id === 'open4',
      f = $(open ? 'load4' : 'json4').files[0],
      pass = $('pass4').value,
      provider = $('provider4').value;
    $('pass4').value = '';
    requireCondition(f && f.size <= 16000000, 'Choose a file under 16 MB.');
    const blob = open ? await cryptRecoveryFile(f, pass, true) : f;
    let data;
    try {
      data = JSON.parse(await blob.text());
    } catch {
      throw Error('Invalid inventory.');
    }
    if (open)
      requireCondition(
        data.schema === 4 &&
          Array.isArray(data.bills) &&
          data.bills.length < 1000 &&
          data.bills.every(
            (x) =>
              typeof x.name === 'string' &&
              typeof x.unit === 'string' &&
              [x.base, x.used, x.rate, x.quota].every(Number.isFinite) &&
              [x.bill, x.last].every((n) => n === null || Number.isFinite(n)),
          ),
        'Invalid workspace.',
      );
    const items = readOfflineInventory(data, open ? '' : provider);
    ok();
    if (!confirm('Replace this session and lock the vault? Unsaved local work will be cleared.'))
      return;
    lockVault();
    clearHub();
    events = [];
    accounts = [];
    costPlans = open ? data.bills : [];
    reset(
      'Imported',
      items,
      'Read-only · ' +
        (open
          ? String(data.name) + ' · ' + data.mode + ' · ' + data.at
          : provider || 'Imported records'),
    );
  });
bindToolAction('scope4', async (ok) => {
  const c = profiles.find((p) => p.label === activeProfile && p.provider === 'GitHub');
  requireCondition(key && mode === 'Vault' && c, 'Open a saved GitHub profile first.');
  const res = await fetch(roots.GitHub + '/user', {
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(15000),
    headers: { Authorization: 'Bearer ' + c.token },
  });
  ok();
  requireCondition(res.ok, 'GitHub permission check unavailable.');
  const list = res.headers.get('x-oauth-scopes');
  showText(
    'perm4',
    list
      ? [
          'Reported scopes · ' + list,
          /delete_repo|admin:|(^|, )repo(,|$)/.test(list)
            ? 'Review broad or destructive permissions.'
            : 'Check each grant against the intended workflow.',
        ]
      : 'No readable scopes returned. Review permissions at GitHub.',
  );
});
$('demo').click();
