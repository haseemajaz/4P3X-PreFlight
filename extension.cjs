// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
const fs = require('node:fs/promises');
const { constants } = require('node:fs');
const { reviewCopy, unpack, assessRelease, formatDiagnostic } = require('./engine.cjs');
async function inspectZip(uri, strict) {
  if (uri.scheme !== 'file' || !uri.fsPath.toLowerCase().endsWith('.zip')) throw Error();
  const file = await fs.open(
    uri.fsPath,
    constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW,
  );
  try {
    const info = await file.stat();
    if (!info.isFile() || info.size > 13000000 || info.size < 22) throw Error();
    const bytes = Buffer.alloc(info.size);
    let n = 0;
    while (n < bytes.length) {
      const { bytesRead } = await file.read(bytes, n, bytes.length - n, n);
      if (!bytesRead) throw Error();
      n += bytesRead;
    }
    const after = await file.stat();
    if (after.size !== info.size || after.mtimeMs !== info.mtimeMs) throw Error();
    return assessRelease(await reviewCopy(await unpack(new Blob([bytes]))), null, {
      budget: 5000,
      growth: null,
      strict,
    });
  } finally {
    await file.close();
  }
}
function activate(context) {
  const vscode = require('vscode');
  const output = vscode.window.createOutputChannel('4P3X PreFlight™');
  context.subscriptions.push(output);
  for (const [command, strict] of [
    ['4p3x-preflight.review', false],
    ['4p3x-preflight.strict', true],
  ]) {
    context.subscriptions.push(
      vscode.commands.registerCommand(command, async () => {
        const files = await vscode.window.showOpenDialog({
          canSelectMany: false,
          filters: { 'Local ZIP': ['zip'] },
          openLabel: 'Review ZIP locally',
        });
        if (!files?.length) return;
        output.clear();
        try {
          const report = await inspectZip(files[0], strict);
          output.appendLine(formatDiagnostic(report));
          output.show(true);
        } catch {
          output.appendLine(
            'Unable to review this archive. Select a supported local ZIP of at most 13 MB.',
          );
          output.show(true);
        }
      }),
    );
  }
}
module.exports = { activate, inspectZip };
