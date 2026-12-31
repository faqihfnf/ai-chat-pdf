"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, Loader, MessageSquareQuote, Minus, Plus, ScanText, Search, TextQuote, X } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import { citationMarks, citationPreview, itemSegments, type CitationMarks } from "@/lib/cite-highlight";
import { wordBoxes, type PageWord, type WordBox } from "@/lib/page-words";
import { MIN_SEARCH_CHARS, usePdfSearch } from "./usePdfSearch";

// Must be set in the module that renders react-pdf components.
pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

/**
 * A page to scroll to, the passages on it to highlight, and the answer sentence that cited them
 * (its closest passage sentence gets the strong highlight). nonce makes a repeat click jump again.
 */
export type ViewerTarget = { page: number; passages: string[]; claim?: string; nonce: number };

/** Text the reader selected in the document, and the page it starts on. */
export type ViewerQuote = { text: string; page: number };

export type PdfViewerProps = {
  url: string;
  target: ViewerTarget | null;
  /** When set, selecting text shows a "Tanyakan ini" button that hands the selection over. */
  onAsk?: (quote: ViewerQuote) => void;
  onPageCount?: (count: number) => void;
  /**
   * Where each word sits on a page, from the OCR at upload. Used for pages with no text layer
   * (scans), whose citations are highlighted with boxes drawn over the page image instead.
   */
  loadWords?: (page: number) => Promise<PageWord[]>;
  /** Rendered at the start and end of the toolbar (sidebar toggle, file name, delete). */
  toolbarStart?: ReactNode;
  toolbarEnd?: ReactNode;
};

const ZOOMS = [50, 75, 100, 125, 150, 200];
const MAX_FIT_WIDTH = 820;
// R2 answers range requests but its CORS rules do not allow the preflight pdf.js would need,
// so the whole file (at most 10 MB) is fetched in one request.
const DOCUMENT_OPTIONS = { disableRange: true };

// A text-layer piece needs this many words to be marked when the passage was not located.
const MIN_FALLBACK_WORDS = 4;

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();
const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Wraps each case-insensitive occurrence of needle in a text-layer piece. Matches that span two
// pieces are found by the search but not marked.
function markMatches(str: string, needle: string) {
  const lower = str.toLowerCase();
  let html = "";
  let from = 0;
  for (let at = lower.indexOf(needle); at !== -1; at = lower.indexOf(needle, at + needle.length)) {
    html += `${escapeHtml(str.slice(from, at))}<mark class="pdf-search-mark">${escapeHtml(str.slice(at, at + needle.length))}</mark>`;
    from = at + needle.length;
  }
  return html + escapeHtml(str.slice(from));
}

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Height / width of every page as displayed (rotation included), read once so each page box has
// its final size before its canvas exists. react-pdf mounts the canvas unsized and sizes it in an
// effect, which would otherwise collapse the page for a frame and shift every page below it.
async function readPageRatios(pdf: PDFDocumentProxy) {
  return Promise.all(
    Array.from({ length: pdf.numPages }, async (_, index) => {
      const viewport = (await pdf.getPage(index + 1)).getViewport({ scale: 1 });
      return viewport.height / viewport.width;
    })
  );
}

export default function PdfViewerImpl({ url, target, onAsk, onPageCount, loadWords, toolbarStart, toolbarEnd }: PdfViewerProps) {
  const [ratios, setRatios] = useState<number[]>([]);
  const numPages = ratios.length;
  const [zoom, setZoom] = useState(100);
  const [boxWidth, setBoxWidth] = useState(0);
  // Only pages near the viewport keep a canvas; a 50-page PDF at full width would use
  // hundreds of MB otherwise.
  const [mounted, setMounted] = useState<Set<number>>(() => new Set([1]));
  const [current, setCurrent] = useState(1);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeHit, setActiveHit] = useState({ needle: "", index: 0 });
  const searchToggle = useRef<HTMLButtonElement>(null);
  const search = usePdfSearch(pdf, query);
  const [selection, setSelection] = useState<(ViewerQuote & { top: number; left: number }) | null>(null);
  const scroller = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef(new Map<number, HTMLDivElement>());

  const measure = useCallback((element: HTMLDivElement | null) => {
    scroller.current = element;
    if (!element) return;
    // A hidden pane (the other tab on phones) reports 0; keep the last width so the document stays loaded.
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.floor(entry.contentRect.width);
      if (width > 0) setBoxWidth(width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const pageWidth = Math.max(160, Math.floor((Math.min(boxWidth - 32, MAX_FIT_WIDTH) * zoom) / 100));

  useEffect(() => {
    const root = scroller.current;
    if (!root || numPages === 0) return;
    const elements = [...pageRefs.current.values()];

    const nearby = new IntersectionObserver(
      (entries) =>
        setMounted((previous) => {
          const next = new Set(previous);
          for (const entry of entries) {
            const page = Number((entry.target as HTMLElement).dataset.page);
            if (entry.isIntersecting) next.add(page);
            else next.delete(page);
          }
          return next;
        }),
      { root, rootMargin: "800px 0px" }
    );
    // The page crossing the middle of the pane is the current one.
    const middle = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((entry) => entry.isIntersecting);
        if (hit) setCurrent(Number((hit.target as HTMLElement).dataset.page));
      },
      { root, rootMargin: "-50% 0px -50% 0px" }
    );
    elements.forEach((element) => {
      nearby.observe(element);
      middle.observe(element);
    });
    return () => {
      nearby.disconnect();
      middle.disconnect();
    };
  }, [numPages]);

  // A smooth scroll across many pages would mount and draw every page it passes, so long jumps are instant.
  const scrollToPage = useCallback((page: number) => {
    const element = pageRefs.current.get(page);
    const root = scroller.current;
    if (!element || !root) return;
    const top = element.offsetTop - 12;
    const far = Math.abs(top - root.scrollTop) > root.clientHeight * 2;
    root.scrollTo({ top, behavior: far || prefersReducedMotion() ? "auto" : "smooth" });
  }, []);

  useEffect(() => {
    if (target && numPages) scrollToPage(Math.min(target.page, numPages));
  }, [target, numPages, scrollToPage]);

  const highlight = target?.passages.length ? target : null;
  const passageText = highlight ? normalize(highlight.passages.join(" ")) : "";

  // Reads the cited page's text once per click and works out which text items to mark.
  // hasText is false for a scanned page: an image with no text layer to mark. Its citation is
  // found among the OCR words instead, and boxes holds the rectangles to draw over the image.
  type Marks = CitationMarks & { nonce: number; hasText: boolean; boxes?: { strong: WordBox[]; context: WordBox[] } };
  const [marks, setMarks] = useState<Marks | null>(null);
  useEffect(() => {
    if (!pdf || !highlight) return;
    let live = true;
    const page = Math.min(highlight.page, pdf.numPages);
    const none = { nonce: highlight.nonce, strong: [], context: [], hasText: true };
    pdf
      .getPage(page)
      .then((pdfPage) => pdfPage.getTextContent())
      .then(async (content): Promise<Marks> => {
        // Same item order as react-pdf's text layer, so indexes line up with itemIndex below.
        const items = content.items.map((item) => ("str" in item ? { str: item.str, hasEOL: item.hasEOL } : { str: "" }));
        if (items.some((item) => item.str.trim()) || !loadWords) return { nonce: highlight.nonce, hasText: true, ...citationMarks(items, highlight.passages, highlight.claim) };
        const words = await loadWords(page).catch(() => []);
        // Every word ends its own item, so neighbouring words never run together.
        const found = citationMarks(
          words.map(([str]) => ({ str, hasEOL: true })),
          highlight.passages,
          highlight.claim
        );
        return { nonce: highlight.nonce, hasText: false, ...found, boxes: { strong: wordBoxes(words, found.strong), context: wordBoxes(words, found.context) } };
      })
      .then((next) => live && setMarks(next))
      .catch(() => live && setMarks(none));
    return () => {
      live = false;
    };
  }, [pdf, highlight, loadWords]);
  const ready = highlight && marks?.nonce === highlight.nonce ? marks : null;
  const located = !!ready && (ready.strong.length > 0 || ready.context.length > 0);

  // When nothing could be marked, the cited sentence is shown above the pages instead, so the
  // reader still sees what the answer relied on. Closing it hides it until the next citation.
  const [dismissed, setDismissed] = useState<number | null>(null);
  const showNotice = !!ready && !located && dismissed !== highlight?.nonce;
  const noticeQuote = showNotice && highlight ? citationPreview(highlight.passages, highlight.claim) : null;

  // Returned as HTML, so the PDF's own text is escaped first.
  const renderHighlighted = useCallback(
    ({ str, itemIndex }: { str: string; itemIndex: number }) => {
      const text = escapeHtml(str);
      if (!ready) return text;
      if (located) {
        return itemSegments(str, itemIndex, ready)
          .map(({ text: part, kind }) => (kind ? `<mark class="pdf-cite-mark${kind === "context" ? " pdf-cite-context" : ""}">${escapeHtml(part)}</mark>` : escapeHtml(part)))
          .join("");
      }
      // Nothing located (the page text differs from the parsed passage): mark text pieces the
      // passage contains, but only pieces of a few words. Many PDFs put every word in its own piece,
      // and common words like "sampah" would otherwise light up all over the page.
      const piece = normalize(str);
      return piece.split(" ").length >= MIN_FALLBACK_WORDS && passageText.includes(piece) ? `<mark class="pdf-cite-mark">${text}</mark>` : text;
    },
    [ready, located, passageText]
  );

  // Reads the selection once the pointer or key is released, so the button does not chase a
  // selection still being dragged. Collapsing the selection hides it again.
  useEffect(() => {
    const root = scroller.current;
    if (!onAsk || !root) return;
    const read = () => {
      const picked = document.getSelection();
      if (!picked || picked.isCollapsed || picked.rangeCount === 0) return setSelection(null);
      const range = picked.getRangeAt(0);
      if (!root.contains(range.commonAncestorContainer)) return setSelection(null);
      const text = picked.toString().replace(/\s+/g, " ").trim();
      const start = range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement;
      const page = Number(start?.closest<HTMLElement>("[data-page]")?.dataset.page);
      if (text.length < 3 || !page) return setSelection(null);
      const rect = range.getBoundingClientRect();
      const box = root.getBoundingClientRect();
      setSelection({
        text,
        page,
        top: rect.bottom - box.top + root.scrollTop + 6,
        left: Math.max(8, Math.min(rect.left - box.left + root.scrollLeft, root.scrollWidth - 160)),
      });
    };
    const clearIfCollapsed = () => {
      if (document.getSelection()?.isCollapsed) setSelection(null);
    };
    root.addEventListener("pointerup", read);
    root.addEventListener("keyup", read);
    document.addEventListener("selectionchange", clearIfCollapsed);
    return () => {
      root.removeEventListener("pointerup", read);
      root.removeEventListener("keyup", read);
      document.removeEventListener("selectionchange", clearIfCollapsed);
    };
  }, [onAsk, numPages]);

  function askAboutSelection() {
    if (!selection || !onAsk) return;
    onAsk({ text: selection.text, page: selection.page });
    document.getSelection()?.removeAllRanges();
    setSelection(null);
  }

  const renderSearch = useCallback(({ str }: { str: string }) => markMatches(str, search.needle), [search.needle]);
  const hitPages = new Set(search.hits.map((hit) => hit.page));
  const hitIndex = activeHit.needle === search.needle ? Math.min(activeHit.index, Math.max(search.hits.length - 1, 0)) : 0;
  const totalMatches = search.hits.reduce((sum, hit) => sum + hit.count, 0);

  // New results: go to the first page that has the query.
  const firstHitPage = search.hits[0]?.page;
  useEffect(() => {
    if (firstHitPage) scrollToPage(firstHitPage);
  }, [firstHitPage, search.needle, scrollToPage]);

  function goToHit(step: number) {
    if (!search.hits.length) return;
    const index = (hitIndex + step + search.hits.length) % search.hits.length;
    setActiveHit({ needle: search.needle, index });
    scrollToPage(search.hits[index].page);
  }

  function closeSearch() {
    setSearchOpen(false);
    setQuery("");
    searchToggle.current?.focus();
  }

  const searchStatus =
    query.trim().length < MIN_SEARCH_CHARS
      ? `Ketik minimal ${MIN_SEARCH_CHARS} huruf.`
      : search.searching
        ? `Mencari… ${search.scanned ? `(hal. ${search.scanned} dari ${numPages})` : ""}`
        : search.hits.length === 0
          ? "Tidak ditemukan. PDF hasil scan bisa saja tidak punya teks yang bisa dicari."
          : `Hal. ${search.hits[hitIndex].page}, ${hitIndex + 1} dari ${search.hits.length} halaman (${totalMatches} kali)`;

  const zoomIndex = ZOOMS.indexOf(zoom);
  const zoomButton = "flex size-11 items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-subtle hover:text-ink disabled:opacity-35 sm:size-8";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-2 py-1.5 sm:px-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">{toolbarStart}</div>
        <div className="flex items-center gap-1 text-xs">
          <button
            ref={searchToggle}
            type="button"
            onClick={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
            disabled={!numPages}
            aria-expanded={searchOpen}
            aria-controls="pdf-search"
            aria-label="Cari teks di dokumen"
            className={zoomButton}
          >
            <Search className="size-3.5" aria-hidden="true" />
          </button>
          <label htmlFor="pdf-page" className="sr-only">
            Lompat ke halaman
          </label>
          <select
            id="pdf-page"
            value={current}
            disabled={!numPages}
            onChange={(event) => scrollToPage(Number(event.target.value))}
            className="h-11 rounded-md border border-line bg-canvas px-2 font-mono text-xs text-ink sm:h-8"
          >
            {Array.from({ length: numPages }, (_, index) => (
              <option key={index} value={index + 1}>
                Hal. {index + 1}
              </option>
            ))}
          </select>
          <span className="hidden font-mono text-ink-3 sm:inline">/ {numPages || "-"}</span>
          <span aria-hidden="true" className="mx-1 h-5 w-px bg-line" />
          <button type="button" onClick={() => setZoom(ZOOMS[zoomIndex - 1])} disabled={zoomIndex <= 0} aria-label="Perkecil" className={zoomButton}>
            <Minus className="size-3.5" aria-hidden="true" />
          </button>
          <span className="w-10 text-center font-mono text-ink">{zoom}%</span>
          <button type="button" onClick={() => setZoom(ZOOMS[zoomIndex + 1])} disabled={zoomIndex >= ZOOMS.length - 1} aria-label="Perbesar" className={zoomButton}>
            <Plus className="size-3.5" aria-hidden="true" />
          </button>
        </div>
        {toolbarEnd && <div className="flex items-center gap-1">{toolbarEnd}</div>}
      </div>

      {searchOpen && (
        <div id="pdf-search" role="search" className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-line bg-surface px-2 py-1.5 sm:px-3">
          <label htmlFor="pdf-search-input" className="sr-only">
            Cari di dokumen
          </label>
          <input
            id="pdf-search-input"
            type="search"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                goToHit(event.shiftKey ? -1 : 1);
              } else if (event.key === "Escape") {
                event.preventDefault();
                closeSearch();
              }
            }}
            placeholder="Cari di dokumen…"
            className="h-11 min-w-0 flex-1 rounded-md border border-line bg-canvas px-2.5 text-sm text-ink placeholder:text-ink-3 focus:border-brand-ink sm:h-8 sm:text-xs"
          />
          <div className="flex items-center">
            <button type="button" onClick={() => goToHit(-1)} disabled={search.hits.length === 0} aria-label="Halaman hasil sebelumnya" className={zoomButton}>
              <ChevronUp className="size-4" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => goToHit(1)} disabled={search.hits.length === 0} aria-label="Halaman hasil berikutnya" className={zoomButton}>
              <ChevronDown className="size-4" aria-hidden="true" />
            </button>
            <button type="button" onClick={closeSearch} aria-label="Tutup pencarian" className={zoomButton}>
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <p role="status" className="w-full text-[11px] text-ink-2">
            {searchStatus}
          </p>
        </div>
      )}

      {showNotice && highlight && ready && (
        <div role="status" className="flex items-start gap-2.5 border-b border-brand-line bg-brand-soft py-2 pr-1 pl-3 text-xs sm:pl-4">
          {ready.hasText ? <TextQuote className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden="true" /> : <ScanText className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden="true" />}
          <div className="min-w-0 flex-1 py-0.5">
            <p className="font-semibold text-ink">
              {ready.hasText
                ? `Kalimat yang dirujuk tidak ditemukan persis di hal. ${Math.min(highlight.page, numPages || highlight.page)}.`
                : `Hal. ${Math.min(highlight.page, numPages || highlight.page)} berupa gambar hasil scan, jadi kalimatnya tidak bisa disorot.`}
            </p>
            {noticeQuote && (
              <p className="mt-1 leading-relaxed text-ink-2">
                {noticeQuote.matched ? "Kalimat sumber: " : "Awal potongan sumber: "}
                <q className="text-ink">{noticeQuote.text}</q>
              </p>
            )}
          </div>
          <button type="button" onClick={() => setDismissed(highlight.nonce)} aria-label="Tutup catatan rujukan" className={zoomButton}>
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* The gutter keeps the width fixed when the scrollbar appears; a width change redraws every page. */}
      <div ref={measure} tabIndex={0} aria-label="Isi dokumen" className="relative min-h-0 flex-1 overflow-auto bg-subtle [scrollbar-gutter:stable]">
        {boxWidth > 0 && (
          <Document
            file={url}
            options={DOCUMENT_OPTIONS}
            // react-pdf 11 suspends by default, which hides the whole viewer (and resets its scroll)
            // every time a page mounts. Without Suspense the loading and error props below apply.
            suspense={false}
            onLoadSuccess={async (loaded) => {
              setPdf(loaded);
              const read = await readPageRatios(loaded).catch(() => Array<number>(loaded.numPages).fill(Math.SQRT2));
              setRatios(read);
              onPageCount?.(loaded.numPages);
            }}
            loading={
              <p role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-ink-2">
                <Loader className="size-4 animate-spin" aria-hidden="true" /> Memuat dokumen…
              </p>
            }
            error={
              <p role="alert" className="mx-4 my-10 rounded-lg border border-danger-line bg-danger-soft px-4 py-3 text-center text-sm text-danger">
                Dokumen tidak bisa ditampilkan. Muat ulang halaman ini untuk mencoba lagi.
              </p>
            }
            className="flex flex-col items-center gap-4 px-4 py-4"
          >
            {numPages === 0 && (
              <p role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-ink-2">
                <Loader className="size-4 animate-spin" aria-hidden="true" /> Memuat dokumen…
              </p>
            )}
            {ratios.map((ratio, index) => {
              const page = index + 1;
              // Same rounding as react-pdf's canvas, so the box never changes size when the page draws.
              const size = { width: pageWidth, height: Math.floor(pageWidth * ratio) };
              return (
                <div
                  key={page}
                  data-page={page}
                  ref={(element) => {
                    if (element) pageRefs.current.set(page, element);
                    else pageRefs.current.delete(page);
                  }}
                  className="relative shrink-0 overflow-hidden bg-white shadow-sm ring-1 ring-line"
                  style={size}
                >
                  {ready?.boxes && highlight?.page === page && <ScanHighlight boxes={ready.boxes} />}
                  {mounted.has(page) && (
                    <Page
                      pageNumber={page}
                      width={pageWidth}
                      renderAnnotationLayer={false}
                      customTextRenderer={highlight?.page === page ? renderHighlighted : hitPages.has(page) ? renderSearch : undefined}
                      loading={null}
                    />
                  )}
                </div>
              );
            })}
          </Document>
        )}
        {selection && onAsk && (
          <button
            type="button"
            // Keep the selection alive while the button is pressed.
            onMouseDown={(event) => event.preventDefault()}
            onClick={askAboutSelection}
            style={{ top: selection.top, left: selection.left }}
            className="absolute z-10 inline-flex h-11 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-md transition-colors hover:bg-primary-hover sm:h-9"
          >
            <MessageSquareQuote className="size-4" aria-hidden="true" />
            Tanyakan ini
          </button>
        )}
      </div>
    </div>
  );
}

const boxStyle = ({ x, y, w, h }: WordBox) => ({ left: `${x / 10}%`, top: `${y / 10}%`, width: `${w / 10}%`, height: `${h / 10}%` });

// Citation highlight over a scanned page, from OCR word positions: the passage faintly, the
// matching sentence strongly. Drawn above the page image and ignored by the pointer.
function ScanHighlight({ boxes }: { boxes: { strong: WordBox[]; context: WordBox[] } }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1]">
      {boxes.context.map((box, index) => (
        <span key={`c${index}`} className="pdf-cite-box pdf-cite-box-context" style={boxStyle(box)} />
      ))}
      {boxes.strong.map((box, index) => (
        <span key={`s${index}`} className="pdf-cite-box" style={boxStyle(box)} />
      ))}
    </div>
  );
}
