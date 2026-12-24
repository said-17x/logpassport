// Does the heavy work beside the page, so that the page stays quick.
import { readLog } from './points.js'; import { compare } from './match.js';
const read = new Map();
onmessage = ({ data: m }) => {
  try {
    if (m.picture) { const { width, height, data } = m.picture; read.set(m.slot, readLog({ width, height, data: new Uint8ClampedArray(data) }, m.ring)); return postMessage({ n: m.n }); }
    const a = read.get(0), b = read.get(1), { answer, score, why, pairs, move } = compare(a, b); postMessage({ n: m.n, answer, score, why, pairs, move, details: [a.n, b.n], across: [a.detail, b.detail] });
  } catch (e) { postMessage({ n: m.n, error: String(e) }); }
};
