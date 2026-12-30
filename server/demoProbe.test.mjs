import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeDemoProbe } from './demoProbe.mjs';
import { createPortfolioServer } from './index.mjs';
import { once } from 'node:events';
import { mkdtemp, writeFile, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('rejects unknown targets without contacting an arbitrary URL', async () => {
  let calls = 0;
  const probe = makeDemoProbe({ fetcher: async () => { calls++; return new Response('ok'); } });
  assert.equal(await probe('https://localhost'), null);
  assert.equal(calls, 0);
});

test('a cold 502 is not ready; a later 200 is ready; result is cached', async () => {
  let time = 0, calls = 0;
  const probe = makeDemoProbe({ now: () => time, fetcher: async () => new Response('response', { status: ++calls === 1 ? 502 : 200 }) });
  assert.equal(await probe('routing'), false);
  assert.equal(await probe('routing'), false);
  time = 3000;
  assert.equal(await probe('routing'), true);
  assert.equal(calls, 2);
});

test('only follows same-origin redirects, capped at three calls', async () => {
  let calls = 0;
  const probe = makeDemoProbe({ fetcher: async url => {
    calls++;
    return url.pathname === '/mainscreen' ? new Response(null, { status: 302, headers: { location: '/login' } }) : new Response('OK');
  } });
  assert.equal(await probe('java-frameworks'), true);
  assert.equal(calls, 2);
  const hostile = makeDemoProbe({ fetcher: async () => new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/' } }) });
  assert.equal(await hostile('routing'), false);
});

test('coalesces simultaneous visitors and avoids retry spam', async () => {
  let calls = 0;
  const probe = makeDemoProbe({ fetcher: async () => { calls++; return new Response('OK'); } });
  assert.deepEqual(await Promise.all([probe('routing'), probe('routing'), probe('routing')]), [true,true,true]);
  assert.equal(calls, 1);
});

test('the existing SPA routes and assets still work; readiness requires a valid ID', async t => {
  const root = await mkdtemp(join(tmpdir(), 'portfolio-test-'));
  await writeFile(join(root, 'index.html'), '<html>Portfolio</html>');
  await writeFile(join(root, 'Resume.pdf'), 'pdf');
  const server = createPortfolioServer({ root, probe: async id => id === 'routing' ? true : null });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { server.closeAllConnections(); await new Promise(done => server.close(done)); await unlink(join(root, 'index.html')); await unlink(join(root, 'Resume.pdf')); await rmdir(root); });
  const base = 'http://127.0.0.1:' + server.address().port;
  for (const page of ['/', '/projects', '/resume', '/launch-demo/routing']) assert.equal(await (await fetch(base + page)).text(), '<html>Portfolio</html>');
  const head = await fetch(base + '/Resume.pdf', { method: 'HEAD' });
  assert.equal(head.headers.get('content-type'), 'application/pdf');
  const response = await fetch(base + '/api/demo-ready/routing');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { id: 'routing', ready: true });
  assert.equal((await fetch(base + '/api/demo-ready/unlisted')).status, 404);
  assert.equal((await fetch(base + '/api/demo-ready/routing?url=http://localhost')).status, 404);
  assert.equal((await fetch(base + '/api/demo-ready/routing', { method: 'POST' })).status, 405);
  assert.equal((await fetch(base + '/missing.js')).status, 404);
});
