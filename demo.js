// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
// Public demo uses built-in fixtures only. There is no vault, provider client or file picker.
const byId = (id) => document.getElementById(id);
const labels = ['Missing script', 'Private sidecar', 'Broken manifest', 'Repaired'];
const samples = ['broken', 'private', 'manifest', 'fixed'];
let current = null,
  request = 0;
function saveLocal(name, blob) {
  const anchor = document.createElement('a');
  anchor.download = name;
  anchor.href = URL.createObjectURL(blob);
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
}
async function choose(index) {
  const seq = ++request;
  current = null;
  for (const [i, button] of [...byId('choices').children].entries())
    button.setAttribute('aria-pressed', String(index === i));
  byId('result').textContent = 'Checking…';
  byId('download').disabled = byId('report').disabled = true;
  try {
    const bytes = Uint8Array.from(atob(fixtures[index]), (c) => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: 'application/zip' });
    const copy = await reviewCopy(await unpack(blob));
    const report = assessRelease(copy, null, { budget: 5000, growth: null, strict: true });
    if (seq !== request) return;
    const name = 'sample-' + samples[index] + '.zip';
    current = { name, blob, report };
    byId('sample').textContent = name;
    byId('result').textContent = report.verdict;
    byId('result').className = report.verdict === 'PASS' ? '' : 'warn';
    byId('stats').replaceChildren();
    for (const [value, label] of [
      [report.files, 'Files'],
      [report.privacyFlags, 'Privacy flags'],
      [report.manifestHints + report.repairHints, 'Hints'],
    ]) {
      const el = document.createElement('div'),
        n = document.createElement('strong');
      n.textContent = value;
      el.append(n, label);
      byId('stats').append(el);
    }
    const notes = [
      ...copy.report.issues,
      ...copy.manifest,
      ...copy.report.risks.map(
        (x) => 'Exclude ' + x + ' before sharing. This example contains dummy data.',
      ),
    ];
    if (!notes.length)
      notes.push('The sample passed all selected checks. Verify real device behaviour separately.');
    byId('reasons').replaceChildren(
      ...notes.map((note) => {
        const li = document.createElement('li');
        li.textContent = note;
        return li;
      }),
    );
    byId('command').textContent = 'node 4p3x-preflight.mjs ' + name + ' --strict --text';
    byId('download').disabled = byId('report').disabled = false;
  } catch {
    if (seq === request) byId('result').textContent = 'Use an up-to-date browser with Web Crypto.';
  }
}
labels.forEach((label, i) => {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = () => choose(i);
  byId('choices').append(b);
});
byId('download').onclick = () => {
  if (current) saveLocal(current.name, current.blob);
};
byId('report').onclick = () => {
  if (current)
    saveLocal(
      'sample-review.md',
      new Blob([formatDiagnostic(current.report)], { type: 'text/plain' }),
    );
};
choose(0);
