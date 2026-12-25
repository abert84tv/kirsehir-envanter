// Basit statik sunucu: /yeni/* → yeni/ klasörü, SPA dönüşü
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const kok = process.argv[2]; const port = +process.argv[3] || 4173;
const tip = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]);
  let f = path.join(kok, u);
  if (!f.startsWith(kok)) { r.writeHead(403); return r.end(); }
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = u.startsWith('/yeni') ? path.join(kok, 'yeni/index.html') : path.join(kok, 'index.html');
  r.writeHead(200, { 'content-type': tip[path.extname(f)] || 'application/octet-stream', ...(f.endsWith('sw.js') ? { 'Service-Worker-Allowed': '/yeni' } : {}) }); fs.createReadStream(f).pipe(r);
}).listen(port, () => console.log('hazir ' + port));
