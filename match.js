// Compares two log ends. Details that look alike only count if they also sit in the same arrangement.
//
// The score answers: if these were two unrelated logs, how unlikely is it that this many details line up by luck?
// A score of 6 means one in a million. It is worked out from the number of details, not learned from photos.
// "different" only means that nothing lines up. A log whose end was sawn again looks different too.
export const SAME = 6;       // at least this: same log
export const DIFFERENT = 1;  // less than this, on two good photos: nothing lines up
export const ENOUGH = 150;   // details a photo needs before "nothing lines up" means anything
export const SHARP = 200;    // real pixels needed across the ring
const RATIO = 0.88, NEAR = 0.045, SPOT = 0.3, TURN = 0.45, GROW = Math.log(1.5), BIGGEST = Math.log(2);

const lgamma = (n) => { let s = 0; for (let i = 2; i <= n; i++) s += Math.log(i); return s; }, logs = [];
const choose = (n, k) => (logs[n] ??= lgamma(n)) - (logs[k] ??= lgamma(k)) - (logs[n - k] ??= lgamma(n - k));
/** log10 of the chance that k or more of n unrelated pairs fall into place. */
function luck(n, k, p) { let top = -Infinity; const all = []; for (let i = k; i <= n; i++) { const t = choose(n, i) + i * Math.log(p) + (n - i) * Math.log(1 - p); all.push(t); if (t > top) top = t; else if (t < top - 40) break; } return (top + Math.log(all.reduce((s, t) => s + Math.exp(t - top), 0))) / Math.LN10; }

// The slow part is multiplying long lists of numbers. This is that one loop for the processor's fast lane (WebAssembly SIMD),
// made from app/dots.wat. Devices without it use the plain loop below and get the same answers.
let fast; try { fast = new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob('AGFzbQEAAAABCAFgBH9/f38AAwIBAAUDAQABBxECBm1lbW9yeQIABGRvdHMAAAqMAQGJAQIBewF/AkADQCACRQ0B/QwAAAAAAAAAAAAAAAAAAAAAIQRBACEFA0AgBCAAIAVq/QAEACABIAVq/QAEAP3mAf3kASEEIAVBEGoiBUGABEkNAAsgAyAE/R8AIAT9HwGSIAT9HwIgBP0fA5KSOAIAIAFBgARqIQEgA0EEaiEDIAJBAWshAgwACwsL'), (c) => c.charCodeAt(0)))).exports; } catch { fast = null; }
/** For each detail of a in turn: how much it looks like every detail of b. */
function alike(a, b) {
  const A = a.words, B = b.words;
  if (!fast) { const out = new Float32Array(b.n); return (i) => { for (let j = 0, p = i * 128; j < b.n; j++) { let s = 0; for (let k = 0, q = j * 128; k < 128; k += 4) s += A[p + k] * B[q + k] + A[p + k + 1] * B[q + k + 1] + A[p + k + 2] * B[q + k + 2] + A[p + k + 3] * B[q + k + 3]; out[j] = s; } return out; }; }
  const atB = a.n * 512, atOut = atB + b.n * 512, need = atOut + b.n * 4 - fast.memory.buffer.byteLength; if (need > 0) fast.memory.grow(Math.ceil(need / 65536));
  const m = new Float32Array(fast.memory.buffer); m.set(A.subarray(0, a.n * 128), 0); m.set(B.subarray(0, b.n * 128), atB / 4); const out = m.subarray(atOut / 4, atOut / 4 + b.n); return (i) => { fast.dots(i * 512, atB, b.n, atOut); return out; };
}

/** Details that are each other's best partner, and clearly better than the runner-up. */
function partners(a, b) {
  const one = new Int32Array(a.n).fill(-1), d1 = new Float32Array(a.n).fill(-1), d2 = new Float32Array(a.n).fill(-1), back = new Int32Array(b.n).fill(-1), top = new Float32Array(b.n).fill(-1), look = alike(a, b);
  for (let i = 0; i < a.n; i++) { const all = look(i); for (let j = 0; j < b.n; j++) {
    const s = all[j];
    if (s > top[j]) { top[j] = s; back[j] = i; }
    if (s > d1[i]) { if (one[i] < 0 || Math.hypot(b.x[one[i]] - b.x[j], b.y[one[i]] - b.y[j]) > 0.02) d2[i] = d1[i]; d1[i] = s; one[i] = j; } else if (s > d2[i] && Math.hypot(b.x[one[i]] - b.x[j], b.y[one[i]] - b.y[j]) > 0.02) d2[i] = s;
  } }
  const out = []; for (let i = 0; i < a.n; i++) { const j = one[i]; if (j >= 0 && back[j] === i && Math.sqrt((2 - 2 * d1[i]) / Math.max(1e-9, 2 - 2 * d2[i])) < RATIO) out.push([i, j]); }
  return out;
}

const wrap = (t) => { t %= 2 * Math.PI; return t > Math.PI ? t - 2 * Math.PI : t < -Math.PI ? t + 2 * Math.PI : t; };
/** Least squares for x' = a x + b y + c. */
function plane(P, get) {
  let xx = 0, xy = 0, yy = 0, x = 0, y = 0, n = P.length, u = 0, v = 0, w = 0; for (const p of P) { const t = get(p); xx += p.x * p.x; xy += p.x * p.y; yy += p.y * p.y; x += p.x; y += p.y; u += p.x * t; v += p.y * t; w += t; }
  const A = yy * n - y * y, B = x * y - xy * n, C = xy * y - yy * x, D = xx * n - x * x, E = xy * x - xx * y, F = xx * yy - xy * xy, det = xx * A + xy * B + x * C; if (Math.abs(det) < 1e-9) return null;
  return [(A * u + B * v + C * w) / det, (B * u + D * v + E * w) / det, (C * u + E * v + F * w) / det];
}

/** Compares two logs from readLog(). Returns { answer: 'same' | 'different' | 'unsure', score, why, pairs }. */
export function compare(a, b) {
  const P = partners(a, b).map(([i, j]) => ({ i, j, x: a.x[i], y: a.y[i], X: b.x[j], Y: b.y[j], turn: wrap(b.turn[j] - a.turn[i]), grow: Math.log(b.size[j] / a.size[i]) })), n = P.length;
  let best = [], move = null, round = 0; const taken = new Int32Array(83 * 83), done = new Set();
  const fits = (M, turn, grow, near) => { const out = []; round++; for (const p of P) { const X = M[0] * p.x + M[1] * p.y + M[2], Y = M[3] * p.x + M[4] * p.y + M[5]; if ((X - p.X) ** 2 + (Y - p.Y) ** 2 > near * near || Math.abs(wrap(p.turn - turn)) > TURN || Math.abs(p.grow - grow) > GROW) continue;
    const at = (Math.round(p.y * 40) + 41) * 83 + Math.round(p.x * 40) + 41; if (taken[at] === round) continue; taken[at] = round; out.push(p); } return out; }; // several details on one spot count once
  for (const p of P) {
    if (Math.abs(p.grow) > BIGGEST || done.has(p)) continue; const c = Math.cos(p.turn) * Math.exp(p.grow), s = Math.sin(p.turn) * Math.exp(p.grow); let M = [c, -s, p.X - c * p.x + s * p.y, s, c, p.Y - s * p.x - c * p.y], turn = p.turn, grow = p.grow, F = fits(M, turn, grow, NEAR * 2);
    for (let t = 0; t < 4 && F.length >= 4; t++) { // settle, allowing for a photo taken from the side
      const u = plane(F, (q) => q.X), v = plane(F, (q) => q.Y); if (!u || !v) break; const N = [...u, ...v], det = N[0] * N[4] - N[1] * N[3], size = N[0] ** 2 + N[1] ** 2 + N[3] ** 2 + N[4] ** 2;
      if (det < 0.2 || det > 5 || size / det > 3.3) break; M = N; turn = Math.atan2(N[3] - N[1], N[0] + N[4]); grow = Math.log(det) / 2; F = fits(M, turn, grow, t < 2 ? NEAR * 1.5 : NEAR);
    }
    F = fits(M, turn, grow, NEAR); if (F.length > best.length) { best = F; move = M; if (F.length > 12) for (const q of F) done.add(q); } // starting again from these would lead to the same place
  }
  const k = best.length, area = Math.PI * NEAR * NEAR / Math.PI, p = area * (TURN / Math.PI) * 0.7;
  // Any three pairs can be made to fit, so three prove nothing, and every choice of three was a chance to be lucky.
  // The same sticker or stamp on two logs is no proof either: the match has to hold with any one spot covered up.
  const close = (q, c) => (q.x - c.x) ** 2 + (q.y - c.y) ** 2 < SPOT * SPOT, sure = (N, K) => (K > 4 ? Math.max(0, -(Math.log10(n) + choose(N, 3) / Math.LN10 + luck(N - 3, K - 3, p))) : 0), open = sure(n, k); let score = open;
  if (score) for (const c of best) { const K = best.filter((q) => !close(q, c)).length; let N = 0; for (const q of P) if (!close(q, c)) N++; score = Math.min(score, sure(N, K)); if (!score) break; }
  const poor = Math.min(a.detail, b.detail) < SHARP || Math.min(a.n, b.n) < ENOUGH;
  const answer = score >= SAME ? 'same' : !poor && open < DIFFERENT ? 'different' : 'unsure';
  return { answer, score, why: answer === 'unsure' ? (open >= SAME ? 'spot' : poor ? 'poor' : 'between') : null, partners: n, pairs: best.map(({ x, y, X, Y }) => [x, y, X, Y]), move };
}
