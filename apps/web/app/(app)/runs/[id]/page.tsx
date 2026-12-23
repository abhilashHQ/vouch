import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageBar } from '@/components/page-bar';
import { RunDetail } from '@/components/run-detail';
import { RunSkeleton } from '@/components/skeletons';

export const metadata: Metadata = { title: 'Run details' };

export default function RunPage({ params }: PageProps<'/runs/[id]'>) {
  return (
    <>
      <PageBar title="Run details" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[808px] px-4 pt-6 pb-14 sm:px-6">
          <Suspense fallback={<RunSkeleton />}>
            <RunDetail params={params} />
          </Suspense>
        </div>
      </div>
    </>
  );
}
