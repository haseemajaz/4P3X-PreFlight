// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
// All input is untrusted. Only counts and fixed labels enter the shareable report.
import { inspectProject } from './workbench.mjs';

const releaseText = new TextDecoder();
export function projectRoot(files) {
  const prefix = files[0]?.name.split('/')[0];
  if (
    !prefix ||
    !/^[a-z0-9_-][a-z0-9_. -]*$/i.test(prefix) ||
    /^(credentials|id_rsa|api$|functions$|node_modules$|netlify$)/i.test(prefix) ||
    !files.every((f) => f.name.startsWith(prefix + '/'))
  )
    return '';
  const root = prefix + '/';
  return files.some((f) => ['index.html', 'package.json'].includes(f.name.slice(root.length)))
    ? root
    : '';
}
function packageDetails(files) {
  const pkg = files.find((f) => f.name === 'package.json');
  const versions = new Map();
  if (!pkg) return { versions, invalid: false };
  try {
    const data = JSON.parse(releaseText.decode(pkg.data));
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error();
    for (const kind of [
      'dependencies',
      'devDependencies',
      'optionalDependencies',
      'peerDependencies',
    ]) {
      const section = data[kind];
      if (section === undefined) continue;
      if (!section || typeof section !== 'object' || Array.isArray(section)) throw Error();
      for (const [key, value] of Object.entries(section)) {
        if (typeof value !== 'string' || versions.size >= 2000) throw Error();
        versions.set(kind + ' / ' + key, value);
      }
    }
    return { versions, invalid: false };
  } catch {
    return { versions: new Map(), invalid: true };
  }
}
function manifestChecks(files) {
  const pages = new Map(files.map((f) => [f.name, f.data]));
  const html = releaseText.decode(pages.get('index.html') || new Uint8Array());
  const tag = [...html.matchAll(/<link\b[^>]{0,1500}>/gi)].find((m) =>
    /\brel\s*=\s*["']?manifest\b/i.test(m[0]),
  );
  const href = tag?.[0].match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
  if (!href) return ['No quoted manifest link found in root index.html'];
  const path = href.replace(/^(\.\/|\/)/, '').split(/[?#]/)[0];
  if (!pages.has(path)) return ['Manifest missing or external'];
  try {
    const spec = JSON.parse(releaseText.decode(pages.get(path))),
      issues = [];
    if (!spec.name && !spec.short_name) issues.push('Missing app name');
    if (!spec.start_url) issues.push('Missing start URL');
    else {
      const route = new URL(spec.start_url, new URL(path, 'https://local.invalid/'));
      if (
        route.origin !== 'https://local.invalid' ||
        !pages.has(route.pathname.slice(1).replace(/(^|\/)$/, '$1index.html'))
      )
        issues.push('Start URL not confirmed locally');
    }
    for (const size of ['192x192', '512x512']) {
      if (
        !Array.isArray(spec.icons) ||
        !spec.icons.some((icon) => {
          if (typeof icon?.src !== 'string' || !String(icon.sizes).split(/\s+/).includes(size))
            return false;
          const url = new URL(icon.src, new URL(path, 'https://local.invalid/'));
          return (
            url.origin === 'https://local.invalid' && pages.get(url.pathname.slice(1))?.length > 0
          );
        })
      )
        issues.push('Check local ' + size + ' icon');
    }
    return issues;
  } catch {
    return ['Invalid manifest or URL'];
  }
}
export async function reviewCopy(original, unwrap = false) {
  const root = projectRoot(original);
  const files =
    unwrap && root ? original.map((f) => ({ ...f, name: f.name.slice(root.length) })) : original;
  const report = await inspectProject(files);
  const sizes = new Map(files.map((f) => [f.name, f.data.length]));
  const seen = new Set();
  let duplicateBytes = 0;
  for (const [name, hash] of report.paths) {
    if (seen.has(hash)) duplicateBytes += sizes.get(name);
    seen.add(hash);
  }
  const blocked = new Set(report.risks);
  if (blocked.size) report.eligible = false;
  return {
    files,
    report,
    root,
    unwrapped: !!root && unwrap,
    blocked,
    manifest: manifestChecks(files),
    packages: packageDetails(files),
    duplicateBytes,
    bytes: files.reduce((n, f) => n + f.data.length, 0),
    largest: [...sizes].sort((a, b) => b[1] - a[1]).slice(0, 5),
  };
}
export function compareReleases(a, b) {
  const before = new Map(a.report.paths),
    after = new Map(b.report.paths);
  const missing = [...before].filter(([p]) => !after.has(p));
  const added = [...after].filter(([p]) => !before.has(p));
  const changed = [...after]
    .filter(([p, h]) => before.has(p) && before.get(p) !== h)
    .map(([p]) => p);
  const moves = [];
  for (const [old, h] of missing) {
    const hits = added.filter(([, hash]) => h === hash);
    if (hits.length === 1 && missing.filter(([, hash]) => hash === h).length === 1)
      moves.push(old + ' → ' + hits[0][0]);
  }
  const dependencies = [];
  if (!a.packages.invalid && !b.packages.invalid) {
    const left = a.packages.versions,
      right = b.packages.versions;
    for (const k of new Set([...left.keys(), ...right.keys()])) {
      if (!left.has(k)) dependencies.push('+ ' + k);
      else if (!right.has(k)) dependencies.push('− ' + k);
      else if (left.get(k) !== right.get(k)) dependencies.push('~ ' + k);
    }
  }
  return {
    moves,
    changed,
    dependencies,
    added: added.length,
    removed: missing.length,
    delta: b.bytes - a.bytes,
    invalid: a.packages.invalid || b.packages.invalid,
  };
}
export function firstChange(a, b, path) {
  if (a.blocked.has(path) || b.blocked.has(path)) return 'Content hidden by privacy checks.';
  const files = [a, b].map((x) => x.files.find((f) => f.name === path));
  if (files.some((f) => !f || f.data.length > 120000 || f.data.includes(0)))
    return 'Binary, missing or above 120 KB. Compare locally.';
  const lines = files.map((f) => releaseText.decode(f.data).split(/\r?\n/));
  let i = 0;
  while (i < lines[0].length && lines[0][i] === lines[1][i]) i++;
  if (i === lines[0].length && i === lines[1].length)
    return 'Only encoding or line endings differ.';
  return [
    'First difference · line ' + (i + 1),
    ...lines.map((l, k) => (k ? '+ ' : '− ') + (l[i] ?? '[end of file]').slice(0, 300)),
  ].join('\n');
}
export function releaseSummary(copy, budgetKB, comparison) {
  if (!Number.isInteger(budgetKB) || budgetKB < 1 || budgetKB > 12000)
    throw Error('Choose a budget of 1–12,000 KB.');
  return {
    format: '4P3X PreFlight™ 4.3',
    files: copy.files.length,
    expandedBytes: copy.bytes,
    budgetKB,
    overBudget: copy.bytes > budgetKB * 1000,
    duplicateBytes: copy.duplicateBytes,
    privacyFlags: copy.blocked.size,
    manifestHints: copy.manifest.length,
    repairHints: copy.report.issues.length,
    invalidPackage: copy.packages.invalid,
    staticFilter: copy.report.eligible ? 'passed' : 'blocked',
    ...(comparison
      ? {
          change: {
            added: comparison.added,
            removed: comparison.removed,
            modified: comparison.changed.length,
            possibleMoves: comparison.moves.length,
            dependencies: comparison.invalid ? null : comparison.dependencies.length,
            byteDelta: comparison.delta,
          },
        }
      : {}),
  };
}

// Shared by the browser and CLI. Only fixed labels are returned for automation logs.
export function assessRelease(current, previous, options) {
  const diff = previous ? compareReleases(previous, current) : null;
  const report = releaseSummary(current, options.budget, diff);
  const findings = [];
  if (report.privacyFlags) findings.push('possible private material');
  if (report.overBudget) findings.push('expanded size over budget');
  if (report.invalidPackage) findings.push('invalid package metadata');
  if (options.strict) {
    if (report.staticFilter !== 'passed') findings.push('static content filter');
    if (report.manifestHints) findings.push('manifest checks');
    if (report.repairHints) findings.push('project repair hints');
  }
  if (options.growth !== null && diff.delta > options.growth * 1000)
    findings.push('growth over budget');
  if (options.freeze && (diff.invalid || diff.dependencies.length))
    findings.push('dependency change or unreadable declarations');
  return {
    ...report,
    version: '4.3.0',
    verdict: findings.length ? 'REVIEW' : 'PASS',
    findings,
    policy: {
      strict: !!options.strict,
      freezeDependencies: !!options.freeze,
      maxGrowthKB: options.growth,
      unwrapped: current.unwrapped,
      baselineUnwrapped: previous?.unwrapped ?? false,
    },
  };
}

// The allowlist below intentionally excludes paths, hashes, exact byte totals and user text.
export function formatDiagnostic(report) {
  const count = (n) => (Number.isSafeInteger(n) && n >= 0 ? String(n) : 'unknown');
  return [
    '## 4P3X PreFlight™ 4.3.0 · Local review',
    'Result: ' + (report.verdict === 'PASS' ? 'PASS' : 'REVIEW'),
    'Profile: ' + (report.policy.strict ? 'Strict PWA' : 'Standard'),
    'Files: ' + count(report.files),
    'Privacy flags: ' + count(report.privacyFlags),
    'Manifest hints: ' + count(report.manifestHints),
    'Repair hints: ' + count(report.repairHints),
    'Over size budget: ' + (report.overBudget ? 'yes' : 'no'),
    'Package metadata invalid: ' + (report.invalidPackage ? 'yes' : 'no'),
    'Static filter: ' + (report.staticFilter === 'passed' ? 'passed' : 'blocked'),
    ...(report.change
      ? [
          'Changed files: ' + count(report.change.modified),
          'Dependency differences: ' + count(report.change.dependencies),
          'Growth exceeded: ' + (report.findings.includes('growth over budget') ? 'yes' : 'no'),
        ]
      : []),
    '',
    'Review before posting. Counts can identify unusual builds. No project files are attached.',
  ].join('\n');
}
