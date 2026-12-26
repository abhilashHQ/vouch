import { APP_NAME } from '@/lib/brand';
import { connectGitHubAction, disconnectGitHubAction } from '@/app/actions';
import { listRepos } from '@/lib/api';
import { noticeOf } from '@/lib/github-connect';
import type { GitHubAccount } from '@/lib/types';
import { button, panel } from '@/lib/ui';
import { BrandLogo } from './brand-logo';

const STATUS: Record<GitHubAccount['status'], string> = {
  active: 'Connected',
  suspended: 'Suspended on GitHub',
  removed: 'App removed on GitHub',
};

const row = 'flex items-center gap-2 border-t border-line px-4 first:border-t-0';

export async function GitHubSettings({
  searchParams,
}: {
  searchParams: Promise<{ github?: string | string[] }>;
}) {
  const [res, { github }] = await Promise.all([listRepos(), searchParams]);
  const notice = noticeOf(github);
  if (!res.ok) {
    return (
      <p role="alert" className="text-bad">
        {res.body.message ?? `Can't reach GitHub (${res.status}).`}
      </p>
    );
  }
  const { accounts, repos, canConnect } = res.data;
  const connected = accounts.length > 0;
  return (
    <>
      <p className="-mt-3 text-muted">
        {connected
          ? `${APP_NAME} works on the repos these accounts let it see.`
          : `Connect your account so ${APP_NAME} can read private repos and open pull requests.`}
      </p>
      {notice && (
        <p role="status" className={notice.bad ? 'text-bad' : 'text-muted'}>
          {notice.text}
        </p>
      )}
      {connected && (
        <ul aria-label="Connected accounts" className={panel}>
          {accounts.map((a) => (
            <li key={a.id} className={`${row} min-h-12 flex-wrap py-2`}>
              <BrandLogo name="github" size={16} />
              <span className="min-w-0 truncate font-medium">
                {a.login ?? `Installation ${a.id}`}
              </span>
              <span
                className={`mr-auto text-xs ${a.status === 'active' ? 'text-muted' : 'text-bad'}`}
              >
                {STATUS[a.status]}
              </span>
              {a.manageUrl && (
                <a
                  href={a.manageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={button('secondary', 'sm')}
                >
                  Choose repos
                </a>
              )}
              <form action={disconnectGitHubAction.bind(null, a.id)}>
                <button
                  aria-label={`Disconnect ${a.login ?? a.id}`}
                  className={button('secondary', 'sm')}
                >
                  Disconnect
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      {canConnect ? (
        <form action={connectGitHubAction.bind(null, connected)}>
          <button className={button(connected ? 'secondary' : 'brand')}>
            {connected ? 'Connect another account' : 'Connect GitHub'}
          </button>
        </form>
      ) : (
        <p className="text-muted">
          Connecting is off until{' '}
          <code className="font-mono text-xs">GITHUB_APP_CLIENT_SECRET</code> is set on the API.
        </p>
      )}
      {repos.length > 0 && (
        <>
          <h3 className="mt-2 font-medium">
            {repos.length} {repos.length === 1 ? 'repo' : 'repos'}
          </h3>
          <ul aria-label="Repos" className={panel}>
            {repos.map((r) => (
              <li key={r.fullName} className={`${row} h-9`}>
                <span className="min-w-0 flex-1 truncate font-mono text-xs">{r.fullName}</span>
                <span className="text-xs text-muted">{r.private ? 'Private' : 'Public'}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
