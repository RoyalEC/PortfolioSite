import type { ReactNode } from 'react';
import demoTargets from '../demoTargets.json';

export default function LiveDemoLink({ url, children, className }: { url: string; children: ReactNode; className: string }) {
  const target = demoTargets.find(demo => demo.url === url);
  return (
    <a href={target ? `/launch-demo/${target.id}` : url} target="_blank" rel="noopener noreferrer" className={`inline-block text-center ${className}`}>
      {children}
    </a>
  );
}
