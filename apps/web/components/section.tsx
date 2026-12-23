import type { ReactNode } from 'react';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 grid grid-cols-1 gap-4 border-t border-line pt-6 text-[13px] leading-5">
      <h2 className="text-base leading-6 font-medium">{title}</h2>
      {children}
    </section>
  );
}
