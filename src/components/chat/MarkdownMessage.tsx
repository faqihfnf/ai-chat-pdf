"use client";
import type { ComponentProps, ElementType } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { claimAround } from "@/lib/cite-highlight";
import { linkCitations, readCitationHref } from "@/lib/citations";

// Renders Tag with fixed classes, dropping the hast `node` prop react-markdown passes in.
function styled<T extends ElementType>(Tag: T, className: string) {
  const Element = Tag as ElementType;
  function Styled({ node, ...props }: ComponentProps<T> & { node?: unknown }) {
    void node;
    return <Element className={className} {...props} />;
  }
  return Styled;
}

const components: Components = {
  p: styled("p", "mb-2 last:mb-0"),
  ul: styled("ul", "mb-2 list-disc space-y-1 pl-5 last:mb-0"),
  ol: styled("ol", "mb-2 list-decimal space-y-1 pl-5 last:mb-0"),
  h1: styled("h3", "mb-2 mt-3 text-base font-semibold first:mt-0"),
  h2: styled("h3", "mb-2 mt-3 text-base font-semibold first:mt-0"),
  h3: styled("h4", "mb-1 mt-3 font-semibold first:mt-0"),
  blockquote: styled("blockquote", "mb-2 border-l-2 border-line-strong pl-3 text-ink-2"),
  code: styled("code", "rounded bg-subtle px-1 py-0.5 font-mono text-[0.85em]"),
  pre: styled("pre", "mb-2 overflow-x-auto rounded-lg border border-line bg-subtle p-3 [&_code]:bg-transparent [&_code]:p-0"),
  table: ({ node, ...props }) => {
    void node;
    return (
      <div className="mb-2 overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs" {...props} />
      </div>
    );
  },
  th: styled("th", "border border-line bg-subtle px-2 py-1 font-semibold"),
  td: styled("td", "border border-line px-2 py-1 align-top"),
};

// The answer sentence a citation chip sits in, read from the rendered block around it.
function claimOf(chip: HTMLElement) {
  const block = chip.closest("p, li, td, th, blockquote, h3, h4") ?? chip.parentElement;
  if (!block) return undefined;
  const before = document.createRange();
  before.setStart(block, 0);
  before.setEndBefore(chip);
  const after = document.createRange();
  after.setStartAfter(chip);
  after.setEnd(block, block.childNodes.length);
  return claimAround(before.toString(), after.toString()) || undefined;
}

// Model output is untrusted: a PDF can carry instructions that steer the answer. Raw HTML is
// dropped, URLs go through react-markdown's safe default (no javascript:), and images are not
// rendered at all, since ![](https://attacker/?q=<document text>) would leak data on load.
export default function MarkdownMessage({ content, onCite }: { content: string; onCite?: (page: number, document: number, claim?: string) => void }) {
  const withCitations: Components = {
    ...components,
    a: ({ node, href, children, ...props }) => {
      void node;
      const citation = readCitationHref(href);
      if (citation && onCite) {
        const { page, document } = citation;
        return (
          <button
            type="button"
            onClick={(event) => onCite(page, document, claimOf(event.currentTarget))}
            aria-label={document > 1 ? `Buka dokumen ${document} halaman ${page}` : `Buka halaman ${page} di dokumen`}
            className="mx-0.5 inline-flex items-center rounded border border-brand-line bg-brand-soft px-1.5 align-baseline font-mono text-[11px] font-semibold text-brand-ink transition-colors hover:bg-brand-tint"
          >
            {children}
          </button>
        );
      }
      if (citation) return <span className="font-mono text-[11px] font-semibold text-brand-ink">{children}</span>;
      return (
        <a className="text-brand-ink underline underline-offset-2" target="_blank" rel="noopener noreferrer nofollow" href={href} {...props}>
          {children}
        </a>
      );
    },
  };

  return (
    <div className="text-sm leading-relaxed break-words">
      <Markdown remarkPlugins={[remarkGfm]} components={withCitations} skipHtml disallowedElements={["img"]}>
        {linkCitations(content)}
      </Markdown>
    </div>
  );
}
