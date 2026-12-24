// Draws made-up log ends. Good for finding mistakes in the code, never for saying how well it works on real wood.
export const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const grain = (seed) => { const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; }; };

/** A log end, as a function of place: (x, y) with the edge about 1 from the middle, gives brightness 0 to 1. */
export function log(seed, { cracks = 1, dirt = 0, dirtSeed = 1 } = {}) {
  const R = dice(seed), n1 = grain(seed), n2 = grain(seed + 1), n3 = grain(dirtSeed + 9000), rings = 14 + R() * 30, px = (R() - 0.5) * 0.3, py = (R() - 0.5) * 0.3, saw = R() * 3.14, sawN = 25 + R() * 30, wave = [2, 3, 5].map((k) => [k, R() * 0.08, R() * 6.28]);
  const lines = Array.from({ length: 3 + (R() * 7 | 0) }, () => ({ t: R() * 6.28, from: R() * 0.3, to: 0.4 + R() * 0.55, bend: (R() - 0.5) * 0.5, wide: 0.004 + R() * 0.01 })), knots = Array.from({ length: R() * 3 | 0 }, () => { const t = R() * 6.28, d = 0.3 + R() * 0.5; return { x: d * Math.cos(t), y: d * Math.sin(t), r: 0.04 + R() * 0.07 }; });
  const spots = Array.from({ length: 25 + (R() * 40 | 0) }, () => { const t = R() * 6.28, d = Math.sqrt(R()) * 0.9; return { x: d * Math.cos(t), y: d * Math.sin(t), r: 0.008 + R() * 0.025, v: -0.25 + R() * 0.35 }; });
  return (x, y) => {
    const t = Math.atan2(y, x); let edge = 1; for (const [k, a, q] of wave) edge += a * Math.sin(k * t + q); if (Math.hypot(x, y) > edge) return null;
    const dx = x - px, dy = y - py; let d = Math.hypot(dx, dy) / edge; for (const k of knots) d += 0.05 * Math.exp(-((x - k.x) ** 2 + (y - k.y) ** 2) / (k.r * k.r * 3));
    let v = 0.62 + 0.09 * Math.sin((d + 0.05 * n1(x * 4, y * 4)) * rings * 6.28) + 0.18 * (n1(x * 7 + 50, y * 7) - 0.5) + 0.14 * (n2(x * 30, y * 30) - 0.5) + 0.05 * Math.sin((x * Math.cos(saw) + y * Math.sin(saw)) * sawN + 2 * n2(x * 3, y * 3));
    for (const k of knots) if (Math.hypot(x - k.x, y - k.y) < k.r) v -= 0.22;
    for (const s of spots) if (Math.hypot(x - s.x, y - s.y) < s.r) v += s.v;
    const a = Math.atan2(dy, dx), far = Math.hypot(dx, dy); for (const l of lines) { if (far < l.from || far > l.from + (l.to - l.from) * cracks) continue; let g = a - l.t - l.bend * far; g = Math.atan2(Math.sin(g), Math.cos(g)); if (Math.abs(g) * far < l.wide * Math.max(0.5, cracks)) v -= 0.4; }
    if (dirt) { const m = n3(x * 2.5 + 20, y * 2.5 + 20); if (m < dirt) v = 0.2 + 0.1 * n3(x * 20, y * 20); }
    return Math.max(0, Math.min(1, v));
  };
}
/** Photographs a log end: { data, width, height, channels, ring }. */
export function photo(face, seed, { turn = 0, tilt = 0, size = 640, noise = 0.02, light = 0.3 } = {}) {
  const R = dice(seed), out = new Uint8Array(size * size), bg = grain(seed + 77), big = size * 0.4, c = Math.cos(turn), s = Math.sin(turn), way = R() * 6.28, q = R() * 6.28, cq = Math.cos(q), sq = Math.sin(q), cx = size / 2 + (R() - 0.5) * 20, cy = size / 2 + (R() - 0.5) * 20;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let u = (x - cx) / big, v = (y - cy) / big; const e = u * cq + v * sq, f = (-u * sq + v * cq) / Math.cos(tilt), w = 1 + 0.15 * Math.sin(tilt) * f; u = (e * cq - f * sq) / w; v = (e * sq + f * cq) / w;
    let g = face(c * u + s * v, -s * u + c * v) ?? 0.15 + 0.5 * bg(x / 9, y / 9); g *= 1 + light * (u * Math.cos(way) + v * Math.sin(way)) * 0.7; g += (R() + R() + R() - 1.5) * noise * 2; out[y * size + x] = Math.max(0, Math.min(255, g * 255));
  }
  return { data: out, width: size, height: size, channels: 1, ring: { x: cx + (R() - 0.5) * 12, y: cy + (R() - 0.5) * 12, r: big * 0.86 * (1 + (R() - 0.5) * 0.08) } };
}
