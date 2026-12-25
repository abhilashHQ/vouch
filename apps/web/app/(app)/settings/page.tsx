import type { Metadata } from 'next';
import { Suspense } from 'react';
import { GitHubSettings } from '@/components/github-settings';
import { PageBar } from '@/components/page-bar';
import { ProviderKeys } from '@/components/provider-keys';
import { Section } from '@/components/section';

export const metadata: Metadata = { title: 'Settings' };

const Loading = () => <div aria-busy className="skeleton h-40 rounded-xl" />;

export default function SettingsPage({ searchParams }: PageProps<'/settings'>) {
  return (
    <>
      <PageBar title="Settings" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[808px] px-4 pt-6 pb-14 sm:px-6 sm:pt-10">
          <h1 className="text-[32px] leading-10 font-medium tracking-[-0.028em]">Settings</h1>
          <Section title="API keys">
            <Suspense fallback={<Loading />}>
              <ProviderKeys />
            </Suspense>
          </Section>
          <Section title="GitHub">
            <Suspense fallback={<Loading />}>
              <GitHubSettings searchParams={searchParams} />
            </Suspense>
          </Section>
        </div>
      </div>
    </>
  );
}
