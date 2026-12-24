// Finds small details on the wood (crack ends, knots, dark spots) and describes the pattern around each one.
// This is SIFT (Lowe 2004), written out here so that nothing has to be downloaded. No packages.

export const SIZE = 512; // every log end is drawn to this many pixels across
const EDGE = 0.94, PER = 3, START = 1.6, MOST = 1600;

/** Cuts the ringed part out of a picture and draws it at a fixed size. ring = { x, y, r } in picture pixels. */
export function cut({ data, width, height, channels = 4 }, ring) {
  let w = width, h = height, g = new Float32Array(w * h), { x, y, r } = ring;
  if (channels === 1) for (let i = 0; i < g.length; i++) g[i] = data[i] / 255;
  else for (let i = 0, j = 0; i < g.length; i++, j += channels) g[i] = (0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2]) / 255;
  const detail = 2 * r; // how many real pixels there are across the ring
  while (2 * r > SIZE * 1.5) { // halve large pictures first, so that no detail is skipped over
    const W = w >> 1, H = h >> 1, n = new Float32Array(W * H);
    for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { const i = 2 * b * w + 2 * a; n[b * W + a] = (g[i] + g[i + 1] + g[i + w] + g[i + w + 1]) / 4; }
    g = n; w = W; h = H; x = x / 2 - 0.25; y = y / 2 - 0.25; r /= 2;
  }
  const out = new Float32Array(SIZE * SIZE), step = (2 * r) / SIZE;
  for (let b = 0; b < SIZE; b++) for (let a = 0; a < SIZE; a++) {
    const X = Math.min(w - 1.001, Math.max(0, x - r + (a + 0.5) * step - 0.5)), Y = Math.min(h - 1.001, Math.max(0, y - r + (b + 0.5) * step - 0.5)), i = X | 0, j = Y | 0, u = X - i, v = Y - j, p = j * w + i;
    out[b * SIZE + a] = (g[p] * (1 - u) + g[p + 1] * u) * (1 - v) + (g[p + w] * (1 - u) + g[p + w + 1] * u) * v;
  }
  return { grey: out, detail };
}

function blur(src, w, h, sigma) {
  const n = Math.ceil(sigma * 3), k = new Float32Array(2 * n + 1); let sum = 0;
  for (let i = -n; i <= n; i++) sum += k[i + n] = Math.exp(-(i * i) / (2 * sigma * sigma));
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const mid = new Float32Array(w * h), out = new Float32Array(w * h), line = new Float32Array(Math.max(w, h) + 2 * n);
  for (let y = 0; y < h; y++) {
    for (let i = 0; i < w + 2 * n; i++) line[i] = src[y * w + Math.min(w - 1, Math.max(0, i - n))];
    for (let x = 0; x < w; x++) { let s = 0; for (let i = 0; i < k.length; i++) s += k[i] * line[x + i]; mid[y * w + x] = s; }
  }
  for (let i = -n; i <= n; i++) { const f = k[i + n]; for (let y = 0; y < h; y++) { const p = Math.min(h - 1, Math.max(0, y + i)) * w, q = y * w; for (let x = 0; x < w; x++) out[q + x] += f * mid[p + x]; } }
  return out;
}

/** A wide blur, worked out on a picture a quarter the size because nothing fine is left in it anyway. */
function wide(src, sigma) {
  const S = SIZE / 4, small = new Float32Array(S * S), out = new Float32Array(src.length); for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) small[(y >> 2) * S + (x >> 2)] += src[y * SIZE + x] / 16;
  const b = blur(small, S, S, sigma / 4); for (let y = 0; y < SIZE; y++) { const Y = Math.min(S - 1.001, Math.max(0, (y + 0.5) / 4 - 0.5)), j = Y | 0, v = Y - j; for (let x = 0; x < SIZE; x++) { const X = Math.min(S - 1.001, Math.max(0, (x + 0.5) / 4 - 0.5)), i = X | 0, u = X - i, p = j * S + i; out[y * SIZE + x] = (b[p] * (1 - u) + b[p + 1] * u) * (1 - v) + (b[p + S] * (1 - u) + b[p + S + 1] * u) * v; } }
  return out;
}

/** Evens out light and shade: takes away the local brightness and divides by the local contrast. */
function even(g) {
  const s = SIZE / 22, m = wide(g, s), q = new Float32Array(g.length); for (let i = 0; i < g.length; i++) q[i] = (g[i] - m[i]) ** 2;
  const v = wide(q, s), out = new Float32Array(g.length); for (let i = 0; i < g.length; i++) out[i] = Math.max(-3, Math.min(3, (g[i] - m[i]) / (Math.sqrt(v[i]) + 0.012))) / 6;
  return out;
}

/** The details on one log end: { n, x, y, size, turn, words }. words holds 128 numbers for each detail. */
export function details(grey) {
  const mid = SIZE / 2, far = mid * EDGE, found = [], octaves = []; let base = blur(even(grey), SIZE, SIZE, Math.sqrt(START * START - 0.25)), w = SIZE;
  for (let o = 0; o < 5; o++) {
    const g = [base]; for (let s = 1; s < PER + 3; s++) { const a = START * 2 ** ((s - 1) / PER), b = START * 2 ** (s / PER); g.push(blur(g[s - 1], w, w, Math.sqrt(b * b - a * a))); }
    const d = g.slice(1).map((b, s) => { const a = g[s], n = new Float32Array(a.length); for (let i = 0; i < n.length; i++) n[i] = b[i] - a[i]; return n; }), f = 2 ** o;
    octaves.push({ g, w, f });
    for (let s = 1; s <= PER; s++) { const D = d[s], U = d[s + 1], L = d[s - 1];
      for (let y = 6; y < w - 6; y++) for (let x = 6; x < w - 6; x++) {
        const i = y * w + x, v = D[i]; if (Math.abs(v) < 0.006) continue;
        let top = true; for (let b = -w; b <= w && top; b += w) for (let a = -1; a <= 1; a++) { const j = i + b + a; if (v > 0 ? (j !== i && D[j] >= v) || U[j] >= v || L[j] >= v : (j !== i && D[j] <= v) || U[j] <= v || L[j] <= v) { top = false; break; } } if (!top) continue;
        const dx = (D[i + 1] - D[i - 1]) / 2, dy = (D[i + w] - D[i - w]) / 2, xx = D[i + 1] + D[i - 1] - 2 * v, yy = D[i + w] + D[i - w] - 2 * v, xy = (D[i + w + 1] - D[i + w - 1] - D[i - w + 1] + D[i - w - 1]) / 4, det = xx * yy - xy * xy;
        if (det <= 0 || (xx + yy) ** 2 / det > 12.1) continue; // lies along a line, so its place is unsure
        const ax = -(yy * dx - xy * dy) / det, ay = -(xx * dy - xy * dx) / det; if (Math.abs(ax) > 1 || Math.abs(ay) > 1) continue;
        const ds = (U[i] - L[i]) / 2, ss = U[i] + L[i] - 2 * v, as = ss ? Math.max(-0.5, Math.min(0.5, -ds / ss)) : 0, X = (x + ax + 0.5) * f, Y = (y + ay + 0.5) * f, scale = START * 2 ** ((s + as) / PER);
        if (Math.hypot(X - mid, Y - mid) + scale * f * 3 > far) continue;
        found.push({ o, s, x: x + ax, y: y + ay, X, Y, scale, v: Math.abs(v) });
      } }
    const p = g[PER], W = w >> 1; base = new Float32Array(W * W); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const i = 2 * y * w + 2 * x; base[y * W + x] = (p[i] + p[i + 1] + p[i + w] + p[i + w + 1]) / 4; } w = W;
  }
  // The strongest ones, but no more than a fair share from any one spot, so that a sticker or stain cannot take over.
  found.sort((a, b) => b.v - a.v); const share = new Uint16Array(64), kept = [];
  for (const k of found) { const c = (k.Y >> 6) * 8 + (k.X >> 6); if (share[c] >= 40) continue; share[c]++; kept.push(k); if (kept.length >= MOST) break; }
  const list = []; for (const k of kept) for (const turn of turns(octaves[k.o], k)) list.push({ ...k, turn });
  const n = list.length, r = { n, x: new Float32Array(n), y: new Float32Array(n), size: new Float32Array(n), turn: new Float32Array(n), words: new Float32Array(n * 128) };
  list.forEach((k, i) => { r.x[i] = (k.X - mid) / mid; r.y[i] = (k.Y - mid) / mid; r.size[i] = (k.scale * octaves[k.o].f) / mid; r.turn[i] = k.turn; describe(octaves[k.o], k, r.words.subarray(i * 128, i * 128 + 128)); });
  return r;
}

/** Which way the pattern around a detail points. Two answers if two directions are about as strong. */
function turns({ g, w }, k) {
  const G = g[k.s], sigma = 1.5 * k.scale, n = Math.round(3 * sigma), h = new Float32Array(36), x0 = Math.round(k.x), y0 = Math.round(k.y);
  for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) { const x = x0 + a, y = y0 + b; if (x < 1 || y < 1 || x >= w - 1 || y >= w - 1) continue; const i = y * w + x, dx = G[i + 1] - G[i - 1], dy = G[i + w] - G[i - w]; h[(Math.floor((Math.atan2(dy, dx) / (2 * Math.PI)) * 36 + 36.5)) % 36] += Math.hypot(dx, dy) * Math.exp(-(a * a + b * b) / (2 * sigma * sigma)); }
  for (let t = 0; t < 2; t++) { const c = h.slice(); for (let i = 0; i < 36; i++) h[i] = (c[(i + 35) % 36] + c[i] * 2 + c[(i + 1) % 36]) / 4; }
  const top = Math.max(...h), out = []; for (let i = 0; i < 36; i++) { const l = h[(i + 35) % 36], r = h[(i + 1) % 36]; if (h[i] >= 0.8 * top && h[i] > l && h[i] >= r) out.push([h[i], ((i + (0.5 * (l - r)) / (l - 2 * h[i] + r)) / 36) * 2 * Math.PI]); }
  return out.sort((a, b) => b[0] - a[0]).slice(0, 2).map((x) => x[1]);
}

function describe({ g, w }, k, out) {
  const G = g[k.s], cell = 3 * k.scale, n = Math.round(cell * Math.SQRT2 * 2.5), c = Math.cos(k.turn), s = Math.sin(k.turn), x0 = Math.round(k.x), y0 = Math.round(k.y);
  for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) {
    const x = x0 + a, y = y0 + b; if (x < 1 || y < 1 || x >= w - 1 || y >= w - 1) continue;
    const u = (c * a + s * b) / cell, v = (-s * a + c * b) / cell, U = u + 1.5, V = v + 1.5; if (U <= -1 || U >= 4 || V <= -1 || V >= 4) continue;
    const i = y * w + x, dx = G[i + 1] - G[i - 1], dy = G[i + w] - G[i - w], m = Math.hypot(dx, dy) * Math.exp(-(u * u + v * v) / 8); let t = ((Math.atan2(dy, dx) - k.turn) / (2 * Math.PI)) * 8; t = ((t % 8) + 8) % 8;
    const ui = Math.floor(U), vi = Math.floor(V), ti = Math.floor(t), fu = U - ui, fv = V - vi, ft = t - ti;
    for (let q = 0; q < 2; q++) { const vv = vi + q; if (vv < 0 || vv > 3) continue; const mv = m * (q ? fv : 1 - fv); for (let p = 0; p < 2; p++) { const uu = ui + p; if (uu < 0 || uu > 3) continue; const mu = mv * (p ? fu : 1 - fu), j = (vv * 4 + uu) * 8; out[j + (ti % 8)] += mu * (1 - ft); out[j + ((ti + 1) % 8)] += mu * ft; } }
  }
  let z = 0; for (let i = 0; i < 128; i++) z += out[i] * out[i]; z = Math.sqrt(z) || 1; let sum = 0; for (let i = 0; i < 128; i++) sum += out[i] = Math.min(0.2, out[i] / z);
  for (let i = 0; i < 128; i++) out[i] = Math.sqrt(out[i] / (sum || 1)); // square roots compare better (RootSIFT)
}

/** Everything the comparison needs to know about one photo of a log end. */
export function readLog(picture, ring) { const { grey, detail } = cut(picture, ring); return { ...details(grey), detail }; }
