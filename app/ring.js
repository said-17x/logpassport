// Asks the person to put a circle on the wood. Drag to move it, pinch or use the slider to size it.
const $ = (id) => document.getElementById(id);
document.body.insertAdjacentHTML('beforeend', `<dialog id="ring" aria-labelledby="ring-title"><h2 id="ring-title">Put the circle on the wood</h2><p>Just inside the bark, with nothing from behind the log in it.</p><canvas id="ring-photo" tabindex="0" role="img" aria-label="Your photo with a circle on it. Arrow keys move the circle."></canvas><label for="ring-size">Circle size</label><input id="ring-size" type="range" min="0" max="1000"><div class="two"><button id="ring-no" type="button">Cancel</button><button id="ring-yes" type="button" class="go">Use this circle</button></div></dialog>`);

/** Shows a photo (a canvas) and gives back { x, y, r } in its pixels, or null if the person stops. */
export function askRing(photo, start) {
  const box = $('ring'), c = $('ring-photo'), size = $('ring-size'), W = photo.width, H = photo.height, small = Math.min(W, H) * 0.08, large = Math.min(W, H) * 0.62;
  const ring = start ? { ...start } : { x: W / 2, y: H / 2, r: Math.min(W, H) * 0.36 }, fingers = new Map(); let k = 1, g;
  const draw = () => {
    ring.r = Math.max(small, Math.min(large, ring.r)); ring.x = Math.max(0, Math.min(W, ring.x)); ring.y = Math.max(0, Math.min(H, ring.y)); size.value = Math.round((1000 * Math.log(ring.r / small)) / Math.log(large / small));
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(photo, 0, 0, c.width, c.height); const x = ring.x * k, y = ring.y * k, r = ring.r * k, line = c.width / c.clientWidth || 1;
    g.fillStyle = '#0e1512a0'; g.beginPath(); g.rect(0, 0, c.width, c.height); g.moveTo(x + r, y); g.arc(x, y, r, 0, 7, true); g.fill('evenodd'); for (const [color, w] of [['#0e1512', 7], ['#ff5a1f', 4]]) { g.strokeStyle = color; g.lineWidth = w * line; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
  };
  const fit = () => { const room = Math.max(180, innerHeight - 330), wide = box.clientWidth - 36, s = Math.min(wide / W, room / H), d = Math.min(3, devicePixelRatio || 1); c.style.width = `${W * s}px`; c.style.height = `${H * s}px`; c.width = Math.round(W * s * d); c.height = Math.round(H * s * d); k = c.width / W; g = c.getContext('2d'); draw(); };
  const at = (e) => { const b = c.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * W, y: ((e.clientY - b.top) / b.height) * H }; };
  c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); fingers.set(e.pointerId, at(e)); };
  c.onpointermove = (e) => {
    const old = fingers.get(e.pointerId); if (!old) return; const now = at(e), other = [...fingers].find(([id]) => id !== e.pointerId)?.[1]; fingers.set(e.pointerId, now); const part = other ? 0.5 : 1;
    ring.x += (now.x - old.x) * part; ring.y += (now.y - old.y) * part; if (other) ring.r *= Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(old.x - other.x, old.y - other.y)); draw();
  };
  c.onpointerup = c.onpointercancel = (e) => fingers.delete(e.pointerId);
  c.onwheel = (e) => { e.preventDefault(); ring.r *= Math.exp(-e.deltaY / 900); draw(); };
  c.onkeydown = (e) => { const step = Math.min(W, H) / 60, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); ring.x += d[0] * step; ring.y += d[1] * step; draw(); };
  size.oninput = () => { ring.r = small * (large / small) ** (size.value / 1000); draw(); };
  box.showModal(); fit(); addEventListener('resize', fit);
  return new Promise((ok) => { let answer = null; $('ring-yes').onclick = () => { answer = ring; box.close(); }; $('ring-no').onclick = () => box.close(); box.onclose = () => { removeEventListener('resize', fit); ok(answer); }; });
}
