import type { Metadata } from 'next';
import { NewChatForm, type Models, type RepoList } from '@/components/new-chat-form';
import { PageBar } from '@/components/page-bar';
import { Weight } from '@/components/weight';
import { getSettings, listModels, listRepos } from '@/lib/api';

export const metadata: Metadata = { title: 'New chat' };

const models = async (): Promise<Models> => {
  const [last, all] = await Promise.all([getSettings(), listModels()]);
  return { last: last.ok ? last.data.settings : {}, catalog: all.ok ? all.data.models : {} };
};

const repoList = (): Promise<RepoList> =>
  listRepos().then((res) =>
    res.ok ? res.data : { error: res.body.message ?? `Can't list repos (${res.status}).` },
  );

export default function NewChat() {
  return (
    <>
      <PageBar title="New chat" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[808px] px-4 pt-[max(24px,8vh)] pb-14 sm:px-6">
          <div className="flex h-36 items-end justify-between gap-6 sm:h-44">
            <h1 className="pb-8 text-[28px] leading-9 font-medium tracking-[-0.028em] sm:text-[32px] sm:leading-10">
              What should I work on?
            </h1>
            <Weight className="z-10 -mb-2 h-[116px] w-34 sm:-mb-[13px] sm:h-46 sm:w-54" />
          </div>
          <NewChatForm repos={repoList()} models={models()} />
        </div>
      </div>
    </>
  );
}
