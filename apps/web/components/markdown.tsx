import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

export const baseComponents: Components = {
  p: ({ children }) => <p className="my-3 first:mt-0 last:mb-0">{children}</p>,
  h1: ({ children }) => <h3 className="mt-6 mb-2 text-base leading-6 font-medium">{children}</h3>,
  h2: ({ children }) => <h3 className="mt-6 mb-2 text-[15px] leading-6 font-medium">{children}</h3>,
  h3: ({ children }) => <h4 className="mt-5 mb-2 font-medium">{children}</h4>,
  ul: ({ children }) => (
    <ul className="my-3 list-disc space-y-1 pl-5 marker:text-muted">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-3 list-decimal space-y-1 pl-5 marker:text-muted">{children}</ol>
  ),
  li: ({ children }) => <li className="pl-1">{children}</li>,
  strong: ({ children }) => <strong className="font-medium text-fg">{children}</strong>,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="text-fg underline decoration-line-strong underline-offset-2 transition-colors hover:decoration-fg"
    >
      {children}
    </a>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-3 border-l-2 border-line-strong pl-4 text-muted">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-6 border-line" />,
  table: ({ children }) => (
    <div className="my-4 overflow-x-auto rounded-lg border border-line">
      <table className="w-full text-left text-[13px]">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="bg-chrome px-3 py-2 font-medium">{children}</th>,
  td: ({ children }) => <td className="border-t border-line px-3 py-2">{children}</td>,
  code: ({ children }) => (
    <code className="rounded-sm bg-surface-2 px-1 py-px font-mono text-[0.86em] text-fg">
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className="my-3 overflow-x-auto rounded-lg border border-line bg-code px-3 py-2.5 font-mono text-xs leading-5 [&_code]:bg-transparent [&_code]:p-0">
      {children}
    </pre>
  ),
};

export function MarkdownText({
  children,
  size = 'base',
  components = baseComponents,
}: {
  children: string;
  size?: 'base' | 'sm';
  components?: Components;
}) {
  return (
    <div
      className={`min-w-0 break-words ${size === 'sm' ? 'text-[13px] leading-5 text-muted' : 'text-sm leading-[22px]'}`}
    >
      <Markdown remarkPlugins={[remarkGfm]} skipHtml components={components}>
        {children}
      </Markdown>
    </div>
  );
}
