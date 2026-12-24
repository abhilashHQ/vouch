import { codeToHtml } from 'shiki';
import { codeTheme, languageOf } from '@/lib/highlight';
import { panel } from '@/lib/ui';
import { CopyButton } from './copy-button';

export async function CodeBlock({ code, lang }: { code: string; lang?: string | undefined }) {
  const html = await codeToHtml(code, { lang: languageOf(lang), theme: codeTheme });

  return (
    <div className={`${panel} my-4`}>
      <div className="flex h-9 items-center justify-between border-b border-line pr-1.5 pl-3">
        <span className="font-mono text-xs text-muted">{lang || 'text'}</span>
        <CopyButton text={code} />
      </div>
      <div
        className="overflow-x-auto px-3 py-2.5 font-mono text-xs leading-5 [&_pre]:!bg-transparent"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
