"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

export const MIN_SEARCH_CHARS = 2;
const DEBOUNCE_MS = 250;

export type SearchHit = { page: number; count: number };

export const normalizeSearch = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();

function countIn(haystack: string, needle: string) {
  let count = 0;
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, at + needle.length)) count++;
  return count;
}

// Finds the pages that contain the query. Each page's text is read once per document and kept,
// so refining a search does not ask pdf.js again. Results are per page: next and previous move
// between pages, which is what a reader scanning a long document needs.
export function usePdfSearch(pdf: PDFDocumentProxy | null, query: string) {
  const needle = normalizeSearch(query);
  const cache = useRef<{ pdf: PDFDocumentProxy | null; texts: Map<number, string> }>({ pdf: null, texts: new Map() });
  const [result, setResult] = useState<{ needle: string; hits: SearchHit[] } | null>(null);
  const [scanned, setScanned] = useState(0);

  useEffect(() => {
    if (!pdf || needle.length < MIN_SEARCH_CHARS) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setScanned(0);
      if (cache.current.pdf !== pdf) cache.current = { pdf, texts: new Map() };
      const texts = cache.current.texts;
      const hits: SearchHit[] = [];
      for (let page = 1; page <= pdf.numPages; page++) {
        let text = texts.get(page);
        if (text === undefined) {
          try {
            const content = await (await pdf.getPage(page)).getTextContent();
            text = normalizeSearch(content.items.map((item) => ("str" in item ? item.str + (item.hasEOL ? " " : "") : "")).join(""));
          } catch {
            text = "";
          }
          texts.set(page, text);
        }
        if (cancelled) return;
        const count = countIn(text, needle);
        if (count) hits.push({ page, count });
        if (page % 10 === 0) setScanned(page);
      }
      setResult({ needle, hits });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pdf, needle]);

  const active = needle.length >= MIN_SEARCH_CHARS;
  const current = active && result?.needle === needle ? result.hits : null;
  return { needle: active ? needle : "", hits: current ?? [], searching: active && !current, scanned };
}
