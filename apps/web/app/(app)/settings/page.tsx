import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BrandLogo } from '@/components/brand-logo';
import { PageBar } from '@/components/page-bar';
import { Section } from '@/components/section';
import { SettingsForm } from '@/components/settings-form';
import { getSettings, listRepos } from '@/lib/api';
import { APP_NAME } from '@/lib/brand';
import { button, panel } from '@/lib/ui';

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

/** The App's name on GitHub, which is whatever its owner registered it as. */
const appSlug = (installUrl: string) => /\/apps\/([^/]+)/.exec(installUrl)?.[1];

async function GitHub() {
  const res = await listRepos();
  if (!res.ok) {
    return (
      <p className="text-muted">{res.body.message ?? `Can't reach GitHub (${res.status}).`}</p>
    );
  }
  const { repos, installUrl } = res.data;
  const slug = appSlug(installUrl);
  return (
    <>
      <p className="-mt-3 text-muted">
        {APP_NAME}&apos;s GitHub App{slug && ` (${slug})`} can see{' '}
        {repos.length === 0
          ? 'no repos yet'
          : `${repos.length} ${repos.length === 1 ? 'repo' : 'repos'}`}
        .
      </p>
      {repos.length > 0 && (
        <ul className={panel}>
          {repos.map((r) => (
            <li
              key={r.fullName}
              className="flex h-9 items-center gap-2 border-t border-line px-4 first:border-t-0"
            >
              <BrandLogo name="github" size={16} />
              <span className="min-w-0 flex-1 truncate font-mono text-xs">{r.fullName}</span>
              <span className="text-xs text-muted">{r.private ? 'Private' : 'Public'}</span>
            </li>
          ))}
        </ul>
      )}
      <a
        href={installUrl}
        target="_blank"
        rel="noreferrer"
        className={`${button('secondary')} justify-self-start`}
      >
        Add or remove repos on GitHub
      </a>
    </>
  );
}

const Loading = () => <div aria-busy className="skeleton h-40 rounded-xl" />;

export default function SettingsPage() {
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
              <GitHub />
            </Suspense>
          </Section>
        </div>
      </div>
    </>
  );
}
