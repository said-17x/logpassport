// Photos in and out: opening them, taking out hidden details, keeping them on the device, and packing them for the test.

/** Opens a photo upright, at most `most` points wide or high. */
export async function openPhoto(blob, most = 2400) {
  const url = URL.createObjectURL(blob);
  try { const im = new Image(); im.src = url; await im.decode(); const k = Math.min(1, most / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); return c; } finally { URL.revokeObjectURL(url); }
}

/** A JPEG without the place, time and phone it was taken with. The picture itself is not touched. Null if it isn't a proper JPEG. */
export function clean(bytes) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null; const keep = [], word = (i) => (bytes[i] << 8) | bytes[i + 1], text = (i, n) => String.fromCharCode(...bytes.subarray(i, i + n)); let i = 2, turn = 1;
  while (i < bytes.length - 3) {
    if (bytes[i] !== 0xff) return null; const mark = bytes[i + 1]; if (mark === 0xff) { i++; continue; } const end = i + 2 + word(i + 2); if (end > bytes.length) return null;
    if (mark === 0xe1 && text(i + 4, 4) === 'Exif') turn = upright(bytes.subarray(i + 10, end)) || turn;
    const extra = (mark >= 0xe1 && mark <= 0xef && mark !== 0xee && !(mark === 0xe2 && text(i + 4, 11) === 'ICC_PROFILE')) || mark === 0xfe; // colour profile and colour coding stay
    if (!extra) keep.push(bytes.subarray(i, end));
    if (mark === 0xda) { // the picture, up to its end; phones sometimes hang more behind it
      let from = end, j = end;
      for (; j < bytes.length - 1; j++) {
        const next = bytes[j + 1]; if (bytes[j] !== 0xff || next === 0 || next === 0xff || (next >= 0xd0 && next <= 0xd7)) continue; if (next === 0xd9) break;
        const n = j + 2 + word(j + 2); keep.push(bytes.subarray(from, j)); if (next !== 0xfe) keep.push(bytes.subarray(j, n)); from = n; j = n - 1; // tables between the passes of a progressive JPEG
      }
      keep.push(bytes.subarray(from, j), Uint8Array.of(0xff, 0xd9));
      const which = turn > 1 ? [Uint8Array.of(0xff, 0xe1, 0, 34, 69, 120, 105, 102, 0, 0, 77, 77, 0, 42, 0, 0, 0, 8, 0, 1, 1, 18, 0, 3, 0, 0, 0, 1, 0, turn, 0, 0, 0, 0, 0, 0)] : []; return new Blob([bytes.subarray(0, 2), ...which, ...keep], { type: 'image/jpeg' }); // only which way up it goes is put back
    }
    i = end;
  }
  return null;
}
function upright(t) { const small = t[0] === 73, n = (i, k) => { let v = 0; for (let j = 0; j < k; j++) v = v * 256 + t[small ? i + k - 1 - j : i + j]; return v; }, at = n(4, 4); for (let k = 0; k < n(at, 2); k++) if (n(at + 2 + k * 12, 2) === 0x112) { const v = n(at + 10 + k * 12, 2); return v >= 1 && v <= 8 ? v : 0; } return 0; }

/** A photo as it will be kept. Anything but a JPEG is saved again as one. */
export async function tidy(file) { const clear = clean(new Uint8Array(await file.arrayBuffer())); if (clear) return clear; const c = await openPhoto(file, 4000); return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('unreadable'))), 'image/jpeg', 0.95)); }

/* ---------- kept on this device ---------- */
let base = null;
const db = () => (base ??= new Promise((ok, no) => { const q = indexedDB.open('logpassport', 1); q.onupgradeneeded = () => q.result.createObjectStore('photos', { keyPath: 'id' }); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }));
const run = async (mode, what) => { const t = (await db()).transaction('photos', mode), q = what(t.objectStore('photos')); return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
// Safari does not always store files, but it does store plain bytes.
const jpeg = (bytes) => new Blob([bytes], { type: 'image/jpeg' });
export async function keep(photo) { const bytes = await photo.blob.arrayBuffer(), few = await photo.small.arrayBuffer(); await run('readwrite', (s) => s.put({ ...photo, blob: bytes, small: few })); }
export const everything = async () => (await run('readonly', (s) => s.getAll())).map((p) => ({ ...p, blob: jpeg(p.blob), small: jpeg(p.small) }));
export const drop = (id) => run('readwrite', (s) => s.delete(id)), dropAll = () => run('readwrite', (s) => s.clear());

/* ---------- the photo set, as a zip file ---------- */
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
/** files: [{ name, blob }]. JPEGs don't get smaller, so they go in as they are. */
export async function zip(files) {
  const parts = [], list = []; let at = 0;
  for (const { name, blob } of files) {
    const b = new Uint8Array(await blob.arrayBuffer()), title = new TextEncoder().encode(name); let c = -1; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); c = ~c >>> 0;
    const head = (central) => { const h = new DataView(new ArrayBuffer(central ? 46 : 30)), o = central ? 2 : 0; h.setUint32(0, central ? 0x02014b50 : 0x04034b50, true); if (central) h.setUint16(4, 20, true); h.setUint16(4 + o, 20, true); h.setUint16(6 + o, 0x800, true); h.setUint16(12 + o, 0x21, true); h.setUint32(14 + o, c, true); h.setUint32(18 + o, b.length, true); h.setUint32(22 + o, b.length, true); h.setUint16(26 + o, title.length, true); if (central) h.setUint32(42, at, true); return h.buffer; };
    parts.push(head(false), title, blob); list.push(head(true), title); at += 30 + title.length + b.length;
  }
  const size = list.reduce((s, p) => s + p.byteLength, 0), end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true); return new Blob([...parts, ...list, end.buffer], { type: 'application/zip' });
}
