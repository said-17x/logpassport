// The page: two photos, a circle on each, one answer.
import { openPhoto } from './files.js'; import { askRing } from './ring.js'; import { ENOUGH, SHARP } from './match.js';
const $ = (id) => document.getElementById(id), slots = [null, null], NAME = ['the first photo', 'the second photo']; let busy = false;

const worker = new Worker('worker.js', { type: 'module' }), waiting = new Map(); let n = 0;
worker.onmessage = ({ data }) => { const w = waiting.get(data.n); waiting.delete(data.n); data.error ? w.no(new Error(data.error)) : w.ok(data); };
worker.onerror = () => { for (const w of waiting.values()) w.no(new Error('worker')); waiting.clear(); };
const ask = (m, move = []) => new Promise((ok, no) => { waiting.set(++n, { ok, no }); worker.postMessage({ ...m, n }, move); });

const fail = (text) => { $('error').textContent = text; $('error').hidden = !text; };
function show() {
  slots.forEach((s, i) => { $(`slot${i}`).classList.toggle('full', !!s); $(`again${i}`).hidden = !s; if (s) face($(`face${i}`), s); });
  $('compare').disabled = busy || !slots[0] || !slots[1]; $('compare').textContent = busy ? 'Comparing…' : 'Compare'; $('hint').hidden = !!(slots[0] && slots[1]);
}
/** Draws the ringed part of a photo, round. With a map, it is turned and stretched to lie like the first one. */
function face(c, { photo, ring }, map) {
  const S = (c.width = c.height = 640), h = S / 2, g = c.getContext('2d'); g.save(); g.beginPath(); g.arc(h, h, h - 2, 0, 7); g.clip();
  if (map) { const [a, b, x, d, e, y] = map, t = a * e - b * d, A = e / t, B = -b / t, D = -d / t, E = a / t; g.transform(A, D, B, E, h - (A * x + B * y) * h - A * h - B * h, h - (D * x + E * y) * h - D * h - E * h); }
  g.drawImage(photo, ring.x - ring.r * 1.5, ring.y - ring.r * 1.5, ring.r * 3, ring.r * 3, -h * 0.5, -h * 0.5, S * 1.5, S * 1.5); g.restore(); return g;
}
async function pick(i, input) {
  const file = input.files[0]; input.value = ''; if (!file) return; fail(''); let photo; try { photo = await openPhoto(file); } catch { return fail('This photo could not be opened. Try a JPEG or PNG.'); }
  await place(i, photo);
}
async function place(i, photo, start) { const ring = await askRing(photo, start); if (!ring) return; slots[i] = { photo, ring }; $('result').hidden = true; show(); }
for (const i of [0, 1]) { $(`file${i}`).onchange = (e) => pick(i, e.target); $(`again${i}`).onclick = () => place(i, slots[i].photo, slots[i].ring); }

const FAR = 'Go closer, so that the log fills the photo.', SOFT = 'Tap the wood to focus, hold still, and use more light.';
function say(r) {
  if (r.answer === 'same') return ['Same log', `${r.pairs.length} details line up in the same places on both ends.`];
  if (r.answer === 'different') return ['No match', 'Probably a different log: nothing on these two ends lines up. But the same log also gives this answer if its end was sawn again, has dried and cracked, or is covered in mud.'];
  if (r.why === 'spot') return ['Can’t tell', 'Only one spot matches. That can be the same sticker or paint mark on two logs.'];
  if (r.why === 'poor') { const i = Math.min(r.across[0], r.across[1]) < SHARP ? (r.across[0] < r.across[1] ? 0 : 1) : r.details[0] < r.details[1] ? 0 : 1; return ['Can’t tell', `Take ${NAME[i]} again. ${r.across[i] < SHARP ? FAR : SOFT}`]; }
  return ['Can’t tell', 'A few details line up, but not enough to be sure. Take another photo, straight on and in similar light.'];
}
/** Some of the matches, well apart, because hundreds of dots would hide the wood. */
const few = (pairs) => { const out = []; for (const p of pairs) if (out.length < 24 && out.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.24)) out.push(p); return out; };
$('compare').onclick = async () => {
  busy = true; fail(''); show();
  try {
    for (const [slot, { photo, ring }] of slots.entries()) {
      const x = Math.floor(ring.x - ring.r) - 2, y = Math.floor(ring.y - ring.r) - 2, size = Math.ceil(2 * ring.r) + 4, { data } = photo.getContext('2d').getImageData(x, y, size, size); await ask({ slot, picture: { width: size, height: size, data: data.buffer }, ring: { x: ring.x - x, y: ring.y - y, r: ring.r } }, [data.buffer]);
    }
    const r = await ask({ compare: true }), [title, story] = say(r), seen = r.answer === 'same'; $('result').className = r.answer; $('answer').textContent = title; $('story').textContent = story; $('views').hidden = $('proof').hidden = !seen;
    if (seen) for (const i of [0, 1]) { // the same dots go on both, because the second log is turned to lie like the first
      const g = face($(`view${i}`), slots[i], i ? r.move : null); for (const [x, y] of few(r.pairs)) { g.beginPath(); g.arc(320 + x * 320, 320 + y * 320, 15, 0, 7); g.lineWidth = 10; g.strokeStyle = '#0e1512'; g.stroke(); g.lineWidth = 5; g.strokeStyle = '#ffd400'; g.stroke(); }
    }
    $('result').hidden = false; busy = false; show(); $('answer').focus({ preventScroll: true }); $('result').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  } catch { busy = false; show(); fail('The comparison failed. Reload the page and try again.'); }
};
show(); navigator.serviceWorker?.register('sw.js').catch(() => {});
