// Collects test photos: several logs, about five photos of each, saved as one zip file.
import { openPhoto, tidy, keep, drop, dropAll, everything, zip } from './files.js'; import { askRing } from './ring.js';
const $ = (id) => document.getElementById(id), GOAL = 5, NEXT = ['Straight on, in daylight.', 'Turn the phone sideways.', 'From the side, not straight on.', 'In other light: shade, or a lamp.', 'Wet the wood, or rub some soil on it.'];
let photos = [], log = 1, logs = 1, busy = false; const plural = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`, of = (l) => photos.filter((p) => p.log === l), fail = (t) => { $('error').textContent = t; $('error').hidden = !t; };
const make = (tag, set = {}, ...inside) => { const e = Object.assign(document.createElement(tag), set); e.append(...inside); return e; };
function show() {
  $('logs').replaceChildren(...Array.from({ length: logs }, (_, i) => { const b = make('button', { type: 'button', onclick: () => { log = i + 1; $('sawn').checked = false; show(); } }, `Log ${i + 1}`, make('small', { textContent: `${of(i + 1).length} of ${GOAL}` })); b.setAttribute('aria-pressed', i + 1 === log); return b; }), make('button', { type: 'button', id: 'new', textContent: 'New log', onclick: () => { log = ++logs; $('sawn').checked = false; show(); $('new').scrollIntoView({ block: 'nearest', inline: 'end' }); } }));
  const mine = of(log), whole = mine.filter((p) => !p.sawn).length; $('next').textContent = $('sawn').checked ? 'Any angle. Two photos are enough.' : whole < GOAL ? `Photo ${whole + 1}: ${NEXT[whole]}` : 'This log is done. Go to the next one, or saw 1 to 2 cm off and tick the box.';
  $('photos').replaceChildren(...mine.map((p, i) => { const c = make('canvas', { width: 300, height: 300 }), del = make('button', { type: 'button', textContent: 'Delete', onclick: () => remove(p) }); del.setAttribute('aria-label', `Delete photo ${i + 1} of log ${log}`); createImageBitmap(p.small).then((im) => c.getContext('2d').drawImage(im, 0, 0, 300, 300)); return make('li', {}, c, make('div', { className: 'under' }, make('span', { textContent: p.sawn ? `Photo ${i + 1}, sawn` : `Photo ${i + 1}` }), del)); }));
  $('count').textContent = photos.length ? `${plural(photos.length, 'photo')} of ${plural(new Set(photos.map((p) => p.log)).size, 'log')} so far.` : 'No photos yet.'; $('export').disabled = $('wipe').disabled = busy || !photos.length;
}
for (const id of ['take', 'choose']) $(id).onchange = async (e) => {
  const files = [...e.target.files], mine = log, sawn = $('sawn').checked; e.target.value = ''; fail(''); let ring = null;
  for (const f of files) {
    let c, blob; try { blob = await tidy(f); c = await openPhoto(blob); } catch { fail('A photo could not be opened. Try a JPEG or PNG.'); continue; }
    ring = await askRing(c, ring); if (!ring) continue; const s = make('canvas', { width: 300, height: 300 }), r = ring.r * 1.1; s.getContext('2d').drawImage(c, ring.x - r, ring.y - r, 2 * r, 2 * r, 0, 0, 300, 300);
    const photo = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, log: mine, sawn, added: Date.now(), blob, small: await new Promise((ok) => s.toBlob(ok, 'image/jpeg', 0.8)), ring: { x: ring.x / c.width, y: ring.y / c.height, r: ring.r / c.width } }; try { await keep(photo); } catch { fail('This browser could not store the last photo. Save the photo set before you close the page.'); }
    photos.push(photo); show(); // only counted once it is safely stored
  }
};
$('sawn').onchange = show;
function sure(title, text) { $('sure-title').textContent = title; $('sure-text').textContent = text; $('sure').showModal(); return new Promise((ok) => { let yes = false; $('yes').onclick = () => { yes = true; $('sure').close(); }; $('no').onclick = () => $('sure').close(); $('sure').onclose = () => ok(yes); }); }
async function remove(p) { if (!(await sure('Delete this photo?', 'This can’t be undone.'))) return; await drop(p.id); photos = photos.filter((q) => q !== p); show(); }
$('wipe').onclick = async () => { if (!(await sure(`Delete all ${plural(photos.length, 'photo')}?`, 'Save the photo set first if you still need it. This can’t be undone.'))) return; await dropAll(); photos = []; log = logs = 1; show(); };
$('export').onclick = async () => {
  busy = true; show(); $('export').textContent = 'Packing…';
  try {
    const files = [], list = []; for (const p of photos) { const file = `log-${String(p.log).padStart(2, '0')}/photo-${of(p.log).indexOf(p) + 1}.jpg`; files.push({ name: file, blob: p.blob }); list.push({ file, log: p.log, set: p.sawn ? 'cut' : '1', ring: p.ring }); }
    files.push({ name: 'set.json', blob: new Blob([JSON.stringify({ made: 'logpassport', version: 1, photos: list }, null, 1)]) }); const a = make('a', { href: URL.createObjectURL(await zip(files)), download: 'logpassport-photos.zip' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  } catch { fail('The photo set could not be packed.'); }
  busy = false; $('export').textContent = 'Save photo set'; show();
};
try { photos = (await everything()).sort((a, b) => a.added - b.added); logs = log = Math.max(1, ...photos.map((p) => p.log)); } catch { fail('This browser does not let the page keep photos. Leave private browsing, or use another browser.'); }
show(); navigator.storage?.persist?.().catch(() => {}); navigator.serviceWorker?.register('sw.js').catch(() => {});
