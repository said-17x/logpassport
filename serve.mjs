// Serves the page. Photos are never sent to it: they stay in the browser. No packages needed.
//   node serve.mjs            only this computer          node serve.mjs --phone    also phones on the same Wi-Fi          PORT    where to listen (5392)
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { networkInterfaces } from 'node:os'; import { join, normalize, extname, sep } from 'node:path'; import { fileURLToPath } from 'node:url';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' }, root = fileURLToPath(new URL('./app/', import.meta.url)), port = Number(process.env.PORT ?? 5392), phone = process.argv.includes('--phone');
createServer(async (q, r) => {
  try {
    if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405); return r.end(); }
    const file = join(root, normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^([\\/]|\.\.)+/, '') || 'index.html'); if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) throw new Error('outside');
    const b = await readFile(file); r.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' blob:; form-action 'none'" }); r.end(b);
  } catch { r.writeHead(404); r.end(); }
}).listen(port, phone ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`On this computer: http://localhost:${port}`);
  if (phone) for (const list of Object.values(networkInterfaces())) for (const n of list) if (n.family === 'IPv4' && !n.internal && !n.address.startsWith('169.254.')) console.log(`On a phone on the same Wi-Fi: http://${n.address}:${port}`);
});
