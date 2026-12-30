import { readFileSync } from 'node:fs';

const targets = JSON.parse(readFileSync(new URL('../src/demoTargets.json', import.meta.url), 'utf8'));
const catalog = new Map(targets.map(target => [target.id, new URL(target.url)]));

/** Only known outbound HTTPS endpoints, and no cross-origin redirect following. */
export function makeDemoProbe({ fetcher = fetch, now = Date.now, timeoutMs = 8000, cooldownMs = 2500 } = {}) {
  const inFlight = new Map();
  const cached = new Map();

  async function check(target) {
    let url = target;
    const signal = AbortSignal.timeout(timeoutMs);
    try {
      for (let hop = 0; hop < 3; hop++) {
        const response = await fetcher(url, { method: 'GET', redirect: 'manual', signal, headers: { Accept: 'text/html,application/json;q=0.9,*/*;q=0.5' } });
        const location = response.headers.get('location');
        if (response.body) await response.body.cancel().catch(() => {});
        if (response.ok) return true;
        if (response.status < 300 || response.status >= 400 || !location) return false;
        const next = new URL(location, url);
        if (next.origin !== target.origin || next.username || next.password) return false;
        url = next;
      }
    } catch {
      return false;
    }
    return false;
  }

  return async function probe(id) {
    if (!catalog.has(id)) return null;
    const last = cached.get(id);
    if (last && now() - last.time < cooldownMs) return last.ready;
    if (inFlight.has(id)) return inFlight.get(id);
    const pending = check(catalog.get(id)).then(ready => {
      cached.set(id, { time: now(), ready });
      return ready;
    }).finally(() => inFlight.delete(id));
    inFlight.set(id, pending);
    return pending;
  };
}
