import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import demoTargets from '../demoTargets.json';

const MAX_WAIT_MS = 120_000;

function DemoLaunchSession({ target }: { target: typeof demoTargets[number] }) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<'starting' | 'ready' | 'timeout'>('starting');
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const startedAt = Date.now();
    let nextCheck: ReturnType<typeof setTimeout> | undefined;
    let redirect: ReturnType<typeof setTimeout> | undefined;
    const ticker = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);

    async function check() {
      if (controller.signal.aborted) return;
      if (Date.now() - startedAt >= MAX_WAIT_MS) {
        setState('timeout');
        clearInterval(ticker);
        return;
      }
      try {
        const response = await fetch(`/api/demo-ready/${target.id}`, {
          cache: 'no-store',
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        const result = response.ok ? await response.json() : null;
        if (controller.signal.aborted) return;
        if (result?.ready === true && result.id === target.id) {
          setState('ready');
          clearInterval(ticker);
          redirect = setTimeout(() => window.location.replace(target.url), 400);
          return;
        }
      } catch {
        if (controller.signal.aborted) return;
      }
      nextCheck = setTimeout(check, 4000);
    }

    void check();
    return () => {
      controller.abort();
      clearInterval(ticker);
      clearTimeout(nextCheck);
      clearTimeout(redirect);
    };
  }, [attempt, target.id, target.url]);

  const retry = () => {
    setState('starting');
    setElapsed(0);
    setAttempt(value => value + 1);
  };

  return (
    <main className="mx-auto flex min-h-[76vh] max-w-xl items-center px-5 py-12">
      <section className="w-full rounded-2xl border border-gray-200 bg-white p-7 text-gray-900 shadow-lg dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 sm:p-10">
        <div className="mb-7 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold text-white" aria-hidden="true">EC</div>
          <div><p className="text-xs font-semibold uppercase tracking-widest text-blue-600 dark:text-blue-300">Ernie Crews III</p><p className="text-sm text-gray-500 dark:text-gray-400">Developer portfolio / Live project</p></div>
        </div>
        <div aria-live="polite" role="status">
          <p className="mb-2 text-sm font-semibold text-blue-600 dark:text-blue-300">{target.name}</p>
          <h1 className="mb-4 text-3xl font-bold leading-tight sm:text-4xl">{state === 'ready' ? 'Ready to explore.' : state === 'timeout' ? 'Taking a little longer.' : 'Starting your live demo…'}</h1>
          <p className="mb-6 leading-relaxed text-gray-600 dark:text-gray-300">{state === 'ready' ? 'The project is responding. Opening it now.' : state === 'timeout' ? 'The project has not responded yet. You can try again or open it directly.' : 'This project sleeps when idle to conserve resources. I’m bringing it online and will open it as soon as it responds.'}</p>
        </div>
        {state === 'starting' && <div className="mb-8 flex items-center justify-between gap-4 text-sm text-gray-500 dark:text-gray-400"><span className="flex items-center gap-3"><span className="h-5 w-5 rounded-full border-2 border-blue-200 border-t-blue-600 motion-safe:animate-spin" aria-hidden="true" /> Waiting for the application</span><span aria-hidden="true">{elapsed}s</span></div>}
        <div className="flex flex-wrap items-center gap-3 border-t border-gray-200 pt-5 dark:border-gray-700">
          {state === 'timeout' && <button type="button" className="rounded-lg bg-blue-600 px-4 py-2 text-white" onClick={retry}>Try again</button>}
          <a className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700" href={target.url}>Open directly</a>
          <Link className="text-sm text-blue-600 dark:text-blue-300" to="/projects">Back to projects</Link>
        </div>
      </section>
    </main>
  );
}

export default function DemoLaunch() {
  const { id } = useParams();
  const target = demoTargets.find(demo => demo.id === id);
  if (!target) return <main className="mx-auto max-w-xl px-5 py-20"><h1 className="text-3xl font-bold">Project not found</h1><Link to="/projects">Back to projects</Link></main>;
  return <DemoLaunchSession key={id} target={target} />;
}
