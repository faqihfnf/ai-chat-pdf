// Decides what a citation highlights in the PDF: the sentences of the cited passage that are
// closest to the claim the answer made, and where those sentences and the passage sit among the
// page's text items. Pure functions, so they run the same in the browser and in tests.

/** A text item of a pdf.js page, in getTextContent() order. */
export type PageTextItem = { str: string; hasEOL?: boolean };
/** A position in the page text: a text item, and a character offset in its str. */
export type TextPoint = { item: number; char: number };
/** A located stretch of page text; `to` is exclusive. It can start or end inside an item, since pdf.js often puts a whole line in one. */
export type TextSpan = { from: TextPoint; to: TextPoint };
export type CitationMarks = { strong: TextSpan[]; context: TextSpan[] };
export type MarkKind = "strong" | "context";

// Citation chips as they read inside an answer ("hlm. 4", "dok. 2 hlm. 7").
const CHIP = /(?:dok\.?\s*\d+\s*,?\s*)?hlm\.?\s*\d+/gi;
// A sentence ends at . ! ? followed by a space or the end; "3.5" and "hlm.4" do not end one.
const SENTENCE_END = /[.!?](?=\s|$)/g;
const MARKDOWN = /[*_`#>|~]+|\[|\]|\(\s*\)/g;

// Words that appear in almost every sentence and say nothing about which one was cited.
const STOPWORDS = new Set(
  (
    "yang dan di ke dari untuk dengan dalam ini itu atau pada adalah sebagai juga oleh akan tidak ada " +
    "karena agar bahwa saat secara serta para bagi hal tersebut dapat bisa sudah telah lebih per " +
    "the and for with that this from are was were has have been not but its"
  ).split(" ")
);

export function tokens(text: string) {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

const contentWords = (text: string) => tokens(text).filter((word) => /\d/.test(word) || (word.length >= 3 && !STOPWORDS.has(word)));

/** The answer sentence a citation chip belongs to, from the text before and after the chip. */
export function claimAround(before: string, after: string) {
  const clean = (text: string) => text.replace(CHIP, " ").replace(/\s+/g, " ");
  const head = clean(before);
  const tail = clean(after);
  const ends = [...head.matchAll(SENTENCE_END)];
  const start = ends.length ? ends[ends.length - 1].index + 1 : 0;
  const stop = tail.search(SENTENCE_END);
  return `${head.slice(start)} ${stop === -1 ? tail : tail.slice(0, stop)}`.replace(/\s+/g, " ").trim();
}

export function splitSentences(passage: string) {
  return passage
    .replace(MARKDOWN, " ")
    .split(/\n+|(?<=[.!?])\s+/)
    .map((sentence) => sentence.replace(/\s+/g, " ").trim())
    .filter((sentence) => tokens(sentence).length >= 2);
}

/**
 * The one or two passage sentences that share the most content words with the claim. Empty when
 * nothing matches well enough, so a weak guess never gets the strong highlight.
 */
export function bestSentences(passages: string[], claim: string) {
  const wanted = new Set(contentWords(claim));
  if (wanted.size === 0) return [];
  const required = wanted.size < 2 ? 1 : Math.min(Math.max(2, Math.ceil(wanted.size * 0.3)), 4);
  const seen = new Set<string>();
  const scored: { sentence: string; score: number }[] = [];
  for (const sentence of passages.flatMap(splitSentences)) {
    const key = tokens(sentence).join(" ");
    if (seen.has(key)) continue; // chunks overlap, so a sentence can arrive twice
    seen.add(key);
    const words = new Set(contentWords(sentence));
    let hits = 0;
    for (const word of words) if (wanted.has(word)) hits++;
    // Dividing by the square root keeps a long sentence from winning on length alone.
    if (hits >= required) scored.push({ sentence, score: hits / Math.sqrt(Math.max(words.size, 4)) });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.filter((entry, index) => index === 0 || (index === 1 && entry.score >= scored[0].score * 0.85)).map((entry) => entry.sentence);
}

const PREVIEW_LENGTH = 260;

/** Shortens text to the preview length at a word boundary. */
export function clipQuote(text: string) {
  if (text.length <= PREVIEW_LENGTH) return text;
  const cut = text.slice(0, PREVIEW_LENGTH);
  const space = cut.lastIndexOf(" ");
  return `${(space > PREVIEW_LENGTH * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:]+$/, "")}…`;
}

/**
 * What a citation chip shows on hover: the source sentences that best match the answer around
 * the chip (the same pick the viewer highlights), or the start of the first passage when none
 * match. Null when the answer kept no passages for that page.
 */
export function citationPreview(passages: string[], claim: string | undefined): { text: string; matched: boolean } | null {
  if (passages.length === 0) return null;
  const best = claim ? bestSentences(passages, claim) : [];
  if (best.length > 0) return { text: clipQuote(best.join(" ")), matched: true };
  const opening = splitSentences(passages[0]).join(" ") || passages[0].replace(/\s+/g, " ").trim();
  return opening ? { text: clipQuote(opening), matched: false } : null;
}

type PageWord = { word: string; from: TextPoint; to: TextPoint };
/** A page's text items, and its words in reading order with where each starts and ends. */
export type PageText = { items: PageTextItem[]; words: PageWord[] };

// A hyphen (or soft hyphen) and then a line break, between the two halves of a word.
const HYPHEN_BREAK = /^[-\u00ad\u2010\u2011]\s*\n\s*$/;

export function pageText(items: PageTextItem[]): PageText {
  let text = "";
  // For every character of the normalized text: the item and original character range it came from.
  // Normalized one character at a time, since NFKD and lowercasing can change the length.
  const owner: { item: number; char: number; end: number }[] = [];
  items.forEach((item, index) => {
    let char = 0;
    for (const original of item.str) {
      const normalized = original.toLowerCase().normalize("NFKD");
      text += normalized;
      for (let i = 0; i < normalized.length; i++) owner.push({ item: index, char, end: char + original.length });
      char += original.length;
    }
    if (item.hasEOL) {
      text += "\n";
      owner.push({ item: index, char, end: char });
    }
  });
  const words: PageWord[] = [];
  let previousEnd = -1;
  for (const match of text.matchAll(/[\p{L}\p{N}\p{M}]+/gu)) {
    const word = match[0].replace(/\p{M}/gu, "");
    const first = owner[match.index];
    const last = owner[match.index + match[0].length - 1];
    if (!word) continue;
    const to = { item: last.item, char: last.end };
    const previous = words[words.length - 1];
    // A word hyphenated at the end of a line ("learn-" then "ing") is one word in the parsed text.
    if (previous && HYPHEN_BREAK.test(text.slice(previousEnd, match.index))) {
      previous.word += word;
      previous.to = to;
    } else words.push({ word, from: { item: first.item, char: first.char }, to });
    previousEnd = match.index + match[0].length;
  }
  return { items, words };
}

// Punctuation that belongs to the words next to it, so a marked sentence keeps its full stop.
const OPENING = /[(["'\u201c\u2018\u00ab]/;
const CLOSING = /[.,;:!?)\]"'%\u201d\u2019\u00bb]/;
/**
 * Where target text sits on the page: the window of page words that contains the most of the
 * target's words, trimmed to words the target has. Null when under minShare of them are found.
 */
export function locate({ items, words: page }: PageText, target: string, minShare = 0.6): TextSpan | null {
  const want = tokens(target.replace(MARKDOWN, " "));
  if (want.length < 2 || page.length === 0) return null;
  const need = new Map<string, number>();
  for (const word of want) need.set(word, (need.get(word) ?? 0) + 1);
  const size = Math.min(want.length, page.length);
  const have = new Map<string, number>();
  let score = 0;
  let best = -1;
  let bestEdges = -1;
  let bestStart = 0;
  // On a tie, the window that starts and ends with the target's own first and last words wins:
  // in "Rp 1.100.000 | Tinta ... Rp 540.000" the window shifted one word left scores the same,
  // because its stray "000" stands in for the last one.
  const edges = (start: number) => Number(page[start].word === want[0]) + Number(page[start + size - 1].word === want[want.length - 1]);
  for (let i = 0; i < page.length; i++) {
    const added = page[i].word;
    const count = (have.get(added) ?? 0) + 1;
    have.set(added, count);
    if (count <= (need.get(added) ?? 0)) score++;
    if (i >= size) {
      const dropped = page[i - size].word;
      const left = have.get(dropped)!;
      have.set(dropped, left - 1);
      if (left <= (need.get(dropped) ?? 0)) score--;
    }
    if (i >= size - 1 && score >= best) {
      const start = i - size + 1;
      const startEdges = edges(start);
      if (score > best || startEdges > bestEdges) {
        best = score;
        bestEdges = startEdges;
        bestStart = start;
      }
    }
  }
  if (best < size * minShare) return null;
  let start = bestStart;
  let end = bestStart + size - 1;
  // Trim edge words the target does not need, or has fewer of than the window: a page heading
  // can share a word with the passage without belonging to it.
  const inWindow = new Map<string, number>();
  for (let i = start; i <= end; i++) inWindow.set(page[i].word, (inWindow.get(page[i].word) ?? 0) + 1);
  const dropIfSurplus = (index: number) => {
    const word = page[index].word;
    const count = inWindow.get(word)!;
    if (count <= (need.get(word) ?? 0)) return false;
    inWindow.set(word, count - 1);
    return true;
  };
  while (start < end && dropIfSurplus(start)) start++;
  while (end > start && dropIfSurplus(end)) end--;
  const from = { ...page[start].from };
  const to = { ...page[end].to };
  while (from.char > 0 && OPENING.test(items[from.item].str[from.char - 1])) from.char--;
  while (to.char < items[to.item].str.length && CLOSING.test(items[to.item].str[to.char])) to.char++;
  return { from, to };
}

/** Where to highlight on a cited page: the best-matching sentences, and the whole passages. */
export function citationMarks(items: PageTextItem[], passages: string[], claim: string | undefined): CitationMarks {
  const page = pageText(items);
  const found = (span: TextSpan | null): span is TextSpan => span !== null;
  const context = passages.map((passage) => locate(page, passage, 0.5)).filter(found);
  const strong = claim ? bestSentences(passages, claim).map((sentence) => locate(page, sentence)).filter(found) : [];
  return { strong, context };
}

/** One text item split into runs to mark; strong wins where it overlaps context. */
export function itemSegments(str: string, item: number, marks: CitationMarks) {
  const kinds: (MarkKind | null)[] = Array(str.length).fill(null);
  const paint = (spans: TextSpan[], kind: MarkKind) => {
    for (const { from, to } of spans) {
      if (item < from.item || item > to.item) continue;
      const end = item === to.item ? to.char : str.length;
      for (let i = item === from.item ? from.char : 0; i < end; i++) kinds[i] = kind;
    }
  };
  paint(marks.context, "context");
  paint(marks.strong, "strong");
  const segments: { text: string; kind: MarkKind | null }[] = [];
  for (let i = 0; i < str.length; i++) {
    const last = segments[segments.length - 1];
    if (last && last.kind === kinds[i]) last.text += str[i];
    else segments.push({ text: str[i], kind: kinds[i] });
  }
  return segments;
}
