#!/usr/bin/env node
// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { unpack } from './web/archive.mjs';
import { reviewCopy, assessRelease, formatDiagnostic } from './web/release.mjs';

const version = '4.3.0';
const usage = 'node review.mjs candidate.zip [baseline.zip] [options]';
const help =
  '4P3X PreFlight™ ' +
  version +
  ' · offline ZIP review\n\n' +
  usage +
  '\n' +
  [
    '  --markdown             Shareable diagnostic with reduced metadata',
    '  --text                 Human-readable summary (default JSON)',
    '  --budget-kb N          Expanded KB, 1–12000 (default RC_BUDGET_KB or 5000)',
    '  --max-growth-kb N      Limit growth over baseline, 0–12000 KB',
    '  --freeze-deps          Flag changed root package declarations or invalid baseline',
    '  --unwrap               Inspect one outer project directory in each input',
    '  --strict               Also require static eligibility and zero manifest or repair hints',
    '  --help, -h             Print this guide',
    '  --version, -v          Print the version',
    '',
    'Exit 0 = selected checks passed, 1 = findings, 2 = input or usage error.',
    'No extraction, network access or execution of project code.',
    'Example: node review.mjs 4P3X-PreFlight-v4.3.0-PWA.zip --strict --text',
  ].join('\n');

function integer(value, min) {
  if (!/^(0|[1-9][0-9]{0,4})$/.test(value) || Number(value) < min || Number(value) > 12000)
    throw Error();
  return Number(value);
}
async function readArchive(path, unwrap) {
  // Reject special files and final-component symlinks where the platform supports it.
  const handle = await open(path, constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW);
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > 13000000 || stat.size < 22) throw Error();
    const data = Buffer.alloc(stat.size);
    let pos = 0;
    while (pos < data.length) {
      const { bytesRead } = await handle.read(data, pos, data.length - pos, pos);
      if (!bytesRead) throw Error();
      pos += bytesRead;
    }
    const after = await handle.stat();
    if (after.size !== stat.size || after.mtimeMs !== stat.mtimeMs) throw Error();
    return reviewCopy(await unpack(new Blob([data])), unwrap);
  } finally {
    await handle.close();
  }
}
function printText(summary) {
  const x = summary;
  const lines = [
    '4P3X PreFlight™ ' + version + ' · ' + x.verdict,
    x.files + ' files · ' + x.expandedBytes + ' bytes expanded · ' + x.budgetKB + ' KB limit',
    x.duplicateBytes + ' repeated bytes · ' + x.privacyFlags + ' privacy flags',
    'Static filter ' +
      x.staticFilter +
      ' · ' +
      x.manifestHints +
      ' manifest hints · ' +
      x.repairHints +
      ' repair hints',
  ];
  if (x.change)
    lines.push(
      'Baseline → candidate: ' +
        x.change.byteDelta +
        ' bytes · ' +
        x.change.added +
        ' added · ' +
        x.change.removed +
        ' removed · ' +
        x.change.modified +
        ' modified · ' +
        x.change.possibleMoves +
        ' possible moves · ' +
        (x.change.dependencies ?? 'unknown') +
        ' dependency changes',
    );
  for (const item of x.findings) lines.push('Review · ' + item);
  return lines.join('\n');
}
async function main() {
  const { values, positionals, tokens } = parseArgs({
    tokens: true,
    strict: true,
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
      text: { type: 'boolean' },
      markdown: { type: 'boolean' },
      unwrap: { type: 'boolean' },
      strict: { type: 'boolean' },
      'freeze-deps': { type: 'boolean' },
      'budget-kb': { type: 'string' },
      'max-growth-kb': { type: 'string' },
    },
  });
  const flags = tokens.filter((t) => t.kind === 'option').map((t) => t.name);
  if (new Set(flags).size !== flags.length) throw Error();
  if (values.help || values.version) {
    if (positionals.length || flags.length !== 1) throw Error();
    console.log(values.help ? help : version);
    return;
  }
  if (values.text && values.markdown) throw Error();
  if (positionals.length < 1 || positionals.length > 2) throw Error();
  const [candidate, baseline] = positionals;
  const budget = integer(values['budget-kb'] ?? process.env.RC_BUDGET_KB ?? '5000', 1);
  const growth = values['max-growth-kb'] === undefined ? null : integer(values['max-growth-kb'], 0);
  if ((growth !== null || values['freeze-deps']) && !baseline) throw Error();
  const current = await readArchive(candidate, values.unwrap);
  const previous = baseline ? await readArchive(baseline, values.unwrap) : null;
  const output = assessRelease(current, previous, {
    budget,
    growth,
    strict: values.strict,
    freeze: values['freeze-deps'],
  });
  console.log(
    values.markdown
      ? formatDiagnostic(output)
      : values.text
        ? printText(output)
        : JSON.stringify(output, null, 2),
  );
  process.exitCode = output.findings.length ? 1 : 0;
}
main().catch(() => {
  // Avoid disclosing input paths, credentials or archive content in shared build logs.
  console.error('Cannot review input. Check ZIPs and limits. Usage: ' + usage + ' (see --help)');
  process.exitCode = 2;
});
