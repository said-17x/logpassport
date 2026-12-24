// Checks the code on made-up logs. A pass here says the code works as meant. It says nothing about real wood.
import { parentPort, workerData, isMainThread } from 'node:worker_threads'; import { fileURLToPath } from 'node:url';
import { log, photo } from './draw.mjs'; import { share } from './pool.mjs'; import { readLog } from '../app/points.js'; import { compare } from '../app/match.js';
const kinds = {
  'another angle and turn': { same: true, face: {}, view: { turn: 2.1, tilt: 0.45 } },
  'dirt on a third': { same: true, face: { dirt: 0.4 }, view: { turn: 4, tilt: 0.2 } },
  'cracks grown': { same: true, face: { cracks: 1.4 }, view: { turn: 1, tilt: 0.2 } },
  'grainy, side light': { same: true, face: {}, view: { turn: 5, tilt: 0.2, noise: 0.06, light: 0.8 } },
  'another log': { same: false, face: {}, view: { turn: 2.1, tilt: 0.2 } },
};
const see = (seed, face, view) => { const p = photo(log(seed, face), seed * 7 + (view.turn ? 3 : 1), view); return readLog(p, p.ring); };
if (!isMainThread && workerData?.pool) parentPort.on('message', ({ i, job: seed }) => { const a = see(seed, {}, {}), result = []; for (const [kind, k] of Object.entries(kinds)) { const b = see(k.same ? seed : seed + 5000, { ...k.face, dirtSeed: seed }, k.view), t = performance.now(), r = compare(a, b); result.push({ kind, answer: r.answer, score: r.score, n: a.n, ms: performance.now() - t }); } parentPort.postMessage({ i, result }); });
else {
  const each = 24, all = (await share(fileURLToPath(import.meta.url), Array.from({ length: each }, (_, i) => i + 1))).flat(); let bad = 0;
  console.log('Made-up logs, only to check the code:'); for (const kind in kinds) {
    const r = all.filter((x) => x.kind === kind), c = (a) => r.filter((x) => x.answer === a).length, s = r.map((x) => x.score).sort((a, b) => a - b), good = kinds[kind].same ? c('same') >= each * 0.9 && !c('different') : !c('same'); if (!good) bad++;
    console.log(`${good ? 'ok  ' : 'FAIL'} ${kind.padEnd(24)} same ${String(c('same')).padStart(2)}  can't tell ${String(c('unsure')).padStart(2)}  different ${String(c('different')).padStart(2)}   score ${s[0].toFixed(1)} to ${s.at(-1).toFixed(1)}, middle ${s[each >> 1].toFixed(1)}`);
  }
  console.log(`about ${Math.round(all.reduce((s, x) => s + x.n, 0) / all.length)} details a log, ${Math.round(all.reduce((s, x) => s + x.ms, 0) / all.length)} ms a comparison`); process.exitCode = bad ? 1 : 0;
}
