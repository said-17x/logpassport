// Compares every collected photo with every other one and says go or no-go.
//   npm run test:photos -- path/to/logpassport-photos.zip      the file saved by the page "Collect test photos"
// The rule was fixed before any of these photos was taken:
//   GO      no two different logs are called the same, and at least 9 in 10 pairs of the same uncut log are,
//           with at least 8 logs and 4 good photos of each.
//   NO-GO   anything else. Pairs from before and after sawing are only reported.
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'; import { join } from 'node:path'; import { tmpdir } from 'node:os'; import { inflateRawSync } from 'node:zlib'; import { pathToFileURL } from 'node:url';
import { every, line } from './every.mjs'; import { SHARP, ENOUGH } from '../app/match.js';

/** The files in a zip, by name. */
export function unzip(z) {
  const all = new Map(); let e = z.length - 22; while (e >= 0 && z.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) throw new Error('This is not a zip file.');
  for (let i = 0, at = z.readUInt32LE(e + 16); i < z.readUInt16LE(e + 10); i++) { const how = z.readUInt16LE(at + 10), size = z.readUInt32LE(at + 20), n = z.readUInt16LE(at + 28), start = z.readUInt32LE(at + 42), name = z.toString('utf8', at + 46, at + 46 + n), from = start + 30 + z.readUInt16LE(start + 26) + z.readUInt16LE(start + 28), b = z.subarray(from, from + size); all.set(name, how === 8 ? inflateRawSync(b) : b); at += 46 + n + z.readUInt16LE(at + 30) + z.readUInt16LE(at + 32); }
  return all;
}
/** Go or no-go. good: how many good photos there are of each log that has any. */
export function decide(pairs, good) {
  const wrong = pairs.filter((p) => !p.same && p.answer === 'same').length, same = pairs.filter((p) => p.same), hit = same.filter((p) => p.answer === 'same').length, enough = Object.values(good).filter((n) => n >= 4).length;
  if (wrong) return `NO-GO: ${wrong} pairs of different logs were called the same.`; if (enough < 8) return `NO-GO: only ${enough} logs have 4 good photos. The test needs 8.`;
  return hit >= same.length * 0.9 ? `GO: ${hit} of ${same.length} pairs of the same log matched, and no different logs did.` : `NO-GO: only ${hit} of ${same.length} pairs of the same log matched.`;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) { console.log('Say which file: npm run test:photos -- path/to/logpassport-photos.zip'); process.exit(1); }
  const files = unzip(readFileSync(process.argv[2])), set = JSON.parse(files.get('set.json')), dir = mkdtempSync(join(tmpdir(), 'logpassport-'));
  try {
    const photos = set.photos.map((p, i) => { const file = join(dir, `${i}.jpg`); writeFileSync(file, files.get(p.file)); return { log: p.log, set: p.set, name: p.file, file, ring: p.ring }; }), { pairs, read } = await every(photos), poor = new Set(photos.filter((_, i) => read[i].detail < SHARP || read[i].n < ENOUGH));
    if (poor.size) console.log(`Left out, too small or too little detail: ${[...poor].map((p) => p.name).join(', ')}\n`); const fine = pairs.filter((p) => !poor.has(p.a) && !poor.has(p.b)), whole = fine.filter((p) => p.a.set !== 'cut' && p.b.set !== 'cut'), good = {}; for (const p of photos) if (!poor.has(p) && p.set !== 'cut') good[p.log] = (good[p.log] ?? 0) + 1;
    for (const [name, some] of [['SAME LOG', whole.filter((p) => p.same)], ['SAME LOG, before and after sawing', fine.filter((p) => p.same && p.a.set !== p.b.set)], ['DIFFERENT LOGS', fine.filter((p) => !p.same)]]) if (some.length) console.log(line(name, some));
    const odd = whole.filter((p) => p.same && p.answer !== 'same'); if (odd.length) { console.log('\nSame log, not matched:'); for (const p of odd) console.log(`  ${p.a.name} and ${p.b.name}: ${p.answer === 'unsure' ? 'can’t tell' : p.answer}, score ${p.score.toFixed(1)}`); }
    console.log(`\n${decide(fine.filter((p) => !p.same || whole.includes(p)), good)}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
