import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

type MessageMarkdownProps = {
  children: string;
  className?: string;
};

// Defined once: inline component functions are new types on every render,
// which makes React remount every paragraph whenever the chat re-renders.
const MARKDOWN_COMPONENTS: Components = {
  p: ({ children: paragraph }) => <p className="my-2 first:mt-0 last:mb-0">{paragraph}</p>,
  h1: ({ children: heading }) => <h1 className="mb-2 mt-4 text-lg font-semibold first:mt-0">{heading}</h1>,
  h2: ({ children: heading }) => <h2 className="mb-2 mt-4 text-base font-semibold first:mt-0">{heading}</h2>,
  h3: ({ children: heading }) => <h3 className="mb-1.5 mt-3 font-semibold first:mt-0">{heading}</h3>,
  ul: ({ children: list }) => <ul className="my-2 list-disc space-y-1 pl-5">{list}</ul>,
  ol: ({ children: list }) => <ol className="my-2 list-decimal space-y-1 pl-5">{list}</ol>,
  li: ({ children: item }) => <li className="pl-0.5">{item}</li>,
  strong: ({ children: strong }) => <strong className="font-semibold">{strong}</strong>,
  blockquote: ({ children: quote }) => (
    <blockquote className="my-2 border-l-2 border-current/25 pl-3 text-current/80">{quote}</blockquote>
  ),
  a: ({ children: link, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="font-medium underline decoration-current/40 underline-offset-2 hover:decoration-current"
    >
      {link}
    </a>
  ),
  code: ({ children: code }) => (
    <code className="rounded bg-foreground/10 px-1 py-0.5 font-mono text-[0.9em]">{code}</code>
  ),
  pre: ({ children: code }) => (
    <pre className="my-2 overflow-x-auto rounded-lg bg-foreground/8 p-3 text-[0.85em] leading-relaxed [&_code]:bg-transparent [&_code]:p-0">
      {code}
    </pre>
  ),
  hr: () => <hr className="my-3 border-current/15" />,
  table: ({ children: table }) => (
    <table className="my-3 block max-w-full overflow-x-auto border-collapse text-left text-[0.9em]">{table}</table>
  ),
  th: ({ children: cell }) => <th className="border border-current/15 bg-foreground/5 px-2 py-1 font-semibold">{cell}</th>,
  td: ({ children: cell }) => <td className="border border-current/15 px-2 py-1 align-top">{cell}</td>,
  img: ({ alt }) => <span className="italic text-current/70">{alt ? `[Image: ${alt}]` : "[Image]"}</span>,
};

const REMARK_PLUGINS = [remarkGfm];

export const MessageMarkdown = memo(function MessageMarkdown({ children, className }: MessageMarkdownProps) {
  return (
    <div className={cn("min-w-0 break-words", className)}>
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        skipHtml
        components={MARKDOWN_COMPONENTS}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
});
