// Tiny static server for QA: serves ../web/out under /attest and /_next etc stripped.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', 'web', 'out');
const prefix = '/attest';
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
};

createServer(async (req, res) => {
  try {
    let url = decodeURIComponent((req.url || '/').split('?')[0]);
    if (url === '/attest') { res.writeHead(301, { location: '/attest/' }); return res.end(); }
    if (!url.startsWith(prefix + '/') && url !== prefix) { res.writeHead(404); return res.end('not under /attest: ' + url); }
    let rel = url.slice(prefix.length) || '/';
    let file = normalize(join(root, rel));
    if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
    let s;
    try { s = await stat(file); } catch { s = null; }
    if (s && s.isDirectory()) file = join(file, 'index.html');
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  } catch (e) {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found: ' + req.url);
  }
}).listen(4173, () => console.log('serving http://localhost:4173/attest/ from', root));
