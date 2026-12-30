import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeDemoProbe } from './demoProbe.mjs';

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.pdf': 'application/pdf',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8',
};

export function createPortfolioServer({ root = fileURLToPath(new URL('../dist', import.meta.url)), probe = makeDemoProbe() } = {}) {
  const base = resolve(root);
  return createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const reply = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : JSON.stringify(data));
    };
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') return reply(405, { error: 'Method not allowed' });
      const url = new URL(req.url ?? '/', 'http://portfolio.local');
      const path = decodeURIComponent(url.pathname);
      if (path.startsWith('/api/')) {
        const match = /^\/api\/demo-ready\/([a-z0-9-]+)$/.exec(path);
        if (req.method !== 'GET' || !match || url.search) return reply(404, { error: 'Unknown endpoint' });
        const ready = await probe(match[1]);
        if (ready === null) return reply(404, { error: 'Unknown demo' });
        return reply(200, { id: match[1], ready });
      }

      // No directory listings or filesystem access outside the compiled portfolio.
      if (path.includes('\\') || path.includes('\0')) return reply(400, { error: 'Invalid path' });
      const normalized = path === '/' ? '/index.html' : path;
      let file = resolve(base, `.${normalized}`);
      if (!file.startsWith(`${base}${sep}`)) return reply(404, { error: 'Not found' });
      let info = await stat(file).catch(() => null);
      if (!info?.isFile()) {
        if (!/^\/(?:projects|skills|contact|resume|launch-demo\/[a-z0-9-]+)\/?$/.test(path)) return reply(404, { error: 'Not found' });
        file = resolve(base, 'index.html');
        info = await stat(file).catch(() => null);
      }
      if (!info?.isFile()) return reply(503, { error: 'Portfolio build missing' });
      const cache = file.endsWith(`${sep}index.html`) ? 'no-cache' : path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600';
      res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Content-Length': info.size, 'Cache-Control': cache });
      if (req.method === 'HEAD') return res.end();
      const stream = createReadStream(file);
      stream.on('error', () => res.destroy());
      res.on('close', () => stream.destroy());
      stream.pipe(res);
    } catch {
      if (!res.headersSent) reply(500, { error: 'Unable to complete request' });
      else res.destroy();
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number(process.env.PORT ?? 8080);
  createPortfolioServer().listen(port, '0.0.0.0', () => console.log(`Portfolio listening on port ${port}`));
}
