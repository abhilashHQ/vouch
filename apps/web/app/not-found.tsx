import Link from 'next/link';
import { button } from '@/lib/ui';

export const metadata = { title: 'Not found' };

export default function NotFound() {
  return (
    <main className="app grid min-h-0 flex-1 place-items-center bg-surface px-6">
      <div className="grid justify-items-center gap-2 text-center">
        <p className="rounded-xl bg-[#0b0f24] px-8 py-4 font-mono text-[64px] leading-none tracking-[0.04em] text-[#a9baff] shadow-[inset_0_2px_6px_#000]">
          404
        </p>
        <h1 className="mt-4 text-[32px] leading-10 font-medium tracking-[-0.028em]">
          Nothing on the scale
        </h1>
        <p className="text-muted">This page doesn&apos;t exist, or it moved.</p>
        <Link href="/chat" className={`${button('brand', 'xl')} mt-4`}>
          Back to your chats
        </Link>
      </div>
    </main>
  );
}
