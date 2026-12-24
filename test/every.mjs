// Compares every photo with every other one, on several cores. Used by papers.mjs and photos.mjs.
import { parentPort, workerData, isMainThread } from 'node:worker_threads'; import { fileURLToPath } from 'node:url';
import sharp from 'sharp'; import { share } from './pool.mjs'; import { readLog } from '../app/points.js'; import { compare } from '../app/match.js';

const opened = new Map();
/** Opens a photo the way the page does: upright, and at most 2400 pixels wide or high. `was` is its size before that. */
async function open(file) {
  if (!opened.has(file)) { if (opened.size > 2) opened.clear(); const { data, info } = await sharp(file).rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); opened.set(file, { data, width: info.width, height: info.height }); }
  return opened.get(file);
}
if (!isMainThread && workerData?.pool) parentPort.on('message', async ({ i, job }) => {
  if (job.file) { const p = await open(job.file), r = job.ring, k = r.x <= 1 ? { x: r.x * p.width, y: r.y * p.height, r: r.r * p.width } : r, d = readLog(p, k); const s = new Float32Array(new SharedArrayBuffer(d.words.byteLength)); s.set(d.words); return parentPort.postMessage({ i, result: { ...d, words: s } }); }
  const all = workerData.shared; parentPort.postMessage({ i, result: all.slice(0, job.row).map((o) => { const r = compare(o, all[job.row]); return [r.answer, r.score, r.why, r.pairs.length]; }) });
});

/** photos: [{ log, set, name, file, ring }]. A ring in fractions of the picture width and height also works. */
export async function every(photos) {
  const me = fileURLToPath(import.meta.url), read = await share(me, photos.map(({ file, ring }) => ({ file, ring }))), rows = await share(me, photos.map((_, i) => ({ row: photos.length - 1 - i })), read), pairs = [];
  rows.reverse().forEach((r, j) => r.forEach(([answer, score, why, fit], i) => pairs.push({ a: photos[i], b: photos[j], same: photos[i].log === photos[j].log, answer, score, why, fit })));
  return { pairs, read };
}
/** One line of the table. */
export function line(name, pairs) {
  const c = (a) => pairs.filter((p) => p.answer === a).length, s = pairs.map((p) => p.score).sort((a, b) => a - b), logs = new Set(pairs.flatMap((p) => [p.a.log, p.b.log])).size;
  return `${name.padEnd(34)} ${String(logs).padStart(3)} logs ${String(pairs.length).padStart(5)} pairs | same ${String(c('same')).padStart(4)} | can't tell ${String(c('unsure')).padStart(4)} | different ${String(c('different')).padStart(4)} | score ${s[0].toFixed(1)} to ${s.at(-1).toFixed(1)}, middle ${s[s.length >> 1].toFixed(1)}`;
}
