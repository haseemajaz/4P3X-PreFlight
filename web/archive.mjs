// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
// Constrained ZIP32 reader and canonical writer for local snapshots and static sites.
const zipEncoder = new TextEncoder(),
  zipDecoder = new TextDecoder('utf-8', { fatal: true });
const crcTable = Array.from({ length: 256 }, (_, i) => {
  for (let j = 0; j < 8; j++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1;
  return i;
});
function crc(data) {
  let n = -1;
  for (const b of data) n = crcTable[(n ^ b) & 255] ^ (n >>> 8);
  return (n ^ -1) >>> 0;
}
export async function digest(data, alg = 'SHA-256') {
  return [...new Uint8Array(await crypto.subtle.digest(alg, data))]
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('');
}
function validateZipPath(name) {
  if (
    !name ||
    name.length > 240 ||
    /[\\:\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(name) ||
    name.split('/').some((x) => !x || /^\.{1,2}$/.test(x) || /[. ]$/.test(x))
  )
    throw Error('Unsafe ZIP path.');
}
export function pack(files) {
  const localParts = [],
    central = [],
    end = new DataView(new ArrayBuffer(22));
  let offset = 0,
    size = 0;
  for (const { name, data } of files) {
    validateZipPath(name);
    const path = zipEncoder.encode(name),
      a = new DataView(new ArrayBuffer(30)),
      b = new DataView(new ArrayBuffer(46));
    a.setUint32(0, 0x04034b50, true);
    a.setUint16(4, 20, true);
    a.setUint16(6, 2048, true);
    a.setUint16(12, 33, true);
    a.setUint32(14, crc(data), true);
    for (const k of [18, 22]) a.setUint32(k, data.length, true);
    a.setUint16(26, path.length, true);
    b.setUint32(0, 0x02014b50, true);
    b.setUint16(4, 20, true);
    new Uint8Array(b.buffer).set(new Uint8Array(a.buffer, 4), 6);
    b.setUint32(42, offset, true);
    localParts.push(a, path, data);
    central.push(b, path);
    offset += 30 + path.length + data.length;
    size += 46 + path.length;
  }
  end.setUint32(0, 0x06054b50, true);
  for (const k of [8, 10]) end.setUint16(k, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...localParts, ...central, end], { type: 'application/zip' });
}
export async function unpack(blob) {
  if (blob.size > 13000000 || blob.size < 22) throw Error('Expected ZIP up to 13 MB.');
  const bytes = new Uint8Array(await blob.arrayBuffer()),
    v = new DataView(bytes.buffer),
    u = (k) => v.getUint16(k, true),
    w = (k) => v.getUint32(k, true);
  let end = bytes.length - 22;
  const files = [],
    seen = new Set(),
    directories = new Set(),
    ranges = [];
  while (
    end >= Math.max(0, bytes.length - 65557) &&
    (w(end) !== 0x06054b50 || end + 22 + u(end + 20) !== bytes.length)
  )
    end--;
  if (
    end < Math.max(0, bytes.length - 65557) ||
    w(end + 4) ||
    u(end + 8) !== u(end + 10) ||
    u(end + 10) > 600 ||
    w(end + 16) + w(end + 12) !== end
  )
    throw Error('Invalid ZIP directory or more than 600 entries.');
  let pos = w(end + 16),
    total = 0;
  for (let i = 0; i < u(end + 10); i++) {
    if (
      w(pos) !== 0x02014b50 ||
      u(pos + 8) & 1 ||
      ![0, 8].includes(u(pos + 10)) ||
      (u(pos + 40) & 61440) === 40960
    )
      throw Error('Encrypted, linked or unsupported ZIP entry.');
    const flags = u(pos + 8),
      offset = w(pos + 42),
      n = u(pos + 28),
      name = zipDecoder.decode(bytes.slice(pos + 46, pos + 46 + n)),
      size = w(pos + 24),
      compressed = w(pos + 20),
      method = u(pos + 10),
      expected = w(pos + 16);
    pos += 46 + n + u(pos + 30) + u(pos + 32);
    if (
      offset + 30 > w(end + 16) ||
      u(offset + 6) !== flags ||
      flags & ~0x80e ||
      (!(flags & 8) &&
        (w(offset + 14) !== expected || w(offset + 18) !== compressed || w(offset + 22) !== size))
    )
      throw Error('Inconsistent ZIP headers.');
    const limit = offset + 30 + u(offset + 26) + u(offset + 28) + compressed;
    if (limit > w(end + 16) || ranges.some(([a, b]) => offset < b && limit > a))
      throw Error('Overlapping ZIP entries.');
    ranges.push([offset, limit]);
    const directory = name.endsWith('/');
    const path = directory ? name.slice(0, -1) : name;
    validateZipPath(path);
    const alias = path.normalize('NFC').toLowerCase();
    const components = alias.split('/');
    for (let part = 1; part < components.length; part++) {
      const ancestor = components.slice(0, part).join('/');
      if (seen.has(ancestor)) throw Error('ZIP file conflicts with directory.');
      directories.add(ancestor);
    }
    if (
      seen.has(alias) ||
      (!directory && directories.has(alias)) ||
      w(offset) !== 0x04034b50 ||
      u(offset + 8) !== method ||
      zipDecoder.decode(bytes.slice(offset + 30, offset + 30 + u(offset + 26))) !== name
    )
      throw Error('Duplicate or inconsistent ZIP entry.');
    if (directory) {
      if (
        size ||
        expected ||
        (compressed &&
          !(method === 8 && compressed === 2 && bytes[limit - 2] === 3 && bytes[limit - 1] === 0))
      )
        throw Error('Invalid directory.');
      directories.add(alias);
      continue;
    }
    seen.add(alias);
    const start = offset + 30 + u(offset + 26) + u(offset + 28);
    total += size;
    if (total > 12000000 || start + compressed > w(end + 16) || (!method && compressed !== size))
      throw Error('Invalid ZIP or over 12 MB expanded.');
    let data = bytes.slice(start, start + compressed);
    if (method) {
      const reader = new Blob([data])
        .stream()
        .pipeThrough(new DecompressionStream('deflate-raw'))
        .getReader();
      data = new Uint8Array(size);
      let j = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (j + value.length > size) {
          await reader.cancel();
          throw Error('Expansion blocked.');
        }
        data.set(value, j);
        j += value.length;
      }
      if (j !== size) throw Error('Incomplete ZIP.');
    }
    if (crc(data) !== expected) throw Error('Damaged ZIP entry.');
    files.push({ name, data });
  }
  if (pos !== end || !files.length) throw Error('Invalid or empty ZIP.');
  return files;
}
export function sensitive(text) {
  return /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|(?:Bearer\s+|nfp_|vcp_|gh[pousr]_|github_pat_|sk-(?:live-|proj-)?|AKIA)[A-Za-z0-9_-]{15,}|(?:password|api[_-]?key|secret|access[_-]?token|authorization)["']?\s*[:=]\s*["']?[^\s"']{8,}/i.test(
    text,
  );
}
export async function analyseZip(files) {
  const paths = [],
    risks = [],
    blocked = [];
  for (const f of files) {
    paths.push([f.name, await digest(f.data)]);
    if (
      /(^|\/)(\.env.*|\.npmrc|\.git(?:\/|$)|id_rsa|credentials.*)|\.(pem|key|p12)$/i.test(f.name) ||
      sensitive(f.name) ||
      /(^|\/)\.ssh\/|\.(?:rc4|map|ndjson|log|sqlite|bak|pfx|kdbx|zip)$/i.test(f.name) ||
      sensitive(new TextDecoder().decode(f.data))
    )
      risks.push(f.name);
    if (
      (f.name !== 'LICENSE' &&
        !/^[a-z0-9_-][a-z0-9_. /-]*\.(html?|css|js|mjs|json|webmanifest|txt|xml|png|jpe?g|ico|svg|webp|gif|woff2?|ttf|mp[34]|webm|wasm|ogg|avif)$/i.test(
          f.name,
        )) ||
      /(^|\/)(api|functions|node_modules|netlify|\.[^/]+)(\/|$)|(^|\/)(package(-lock)?|vercel)\.json$/i.test(
        f.name,
      )
    )
      blocked.push(f.name);
  }
  return {
    hash: await digest(
      zipEncoder.encode(JSON.stringify(paths.sort((a, b) => (a[0] < b[0] ? -1 : 1)))),
    ),
    risks,
    blocked,
    paths,
  };
}
