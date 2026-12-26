import type { Metadata } from 'next';
import { Suspense } from 'react';
import { GitHubSettings } from '@/components/github-settings';
import { PageBar } from '@/components/page-bar';
import { Section } from '@/components/section';
import { SettingsForm } from '@/components/settings-form';
import { getSettings } from '@/lib/api';

export const metadata: Metadata = { title: 'Settings' };

async function Model() {
  const res = await getSettings();
  if (!res.ok) {
    return (
      <p role="alert" className="text-bad">
        {res.body.message ?? `Can't load settings (${res.status}).`}
      </p>
    );
  }
  return <SettingsForm settings={res.data.settings} />;
}

const Loading = () => <div aria-busy className="skeleton h-40 rounded-xl" />;

export default function SettingsPage({ searchParams }: PageProps<'/settings'>) {
  return (
    <>
      <PageBar title="Settings" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[808px] px-4 pt-6 pb-14 sm:px-6 sm:pt-10">
          <h1 className="text-[32px] leading-10 font-medium tracking-[-0.028em]">Settings</h1>
          <Section title="Model">
            <p className="-mt-3 text-muted">
              New chats use this. A chat keeps the model it started with.
            </p>
            <Suspense fallback={<Loading />}>
              <Model />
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
