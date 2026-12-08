/** Web addresses in a message, so they can be shown as links. */
const URL_RE = /\bhttps?:\/\/[^\s<>"]+/gi;
// Punctuation that usually ends the sentence, not the address.
const TRAIL = /[.,;:!?'"]+$|\)+$/;

export type TextPart = { text: string; href?: string };

export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    let url = m[0];
    // Keep a closing bracket only when the address opened one, e.g. a Wikipedia link.
    while (TRAIL.test(url)) {
      const cut = url.match(TRAIL)![0];
      if (cut.startsWith(")") && (url.match(/\(/g)?.length ?? 0) >= (url.match(/\)/g)?.length ?? 0)) break;
      url = url.slice(0, -cut.length);
    }
    const start = m.index!;
    if (start > last) parts.push({ text: text.slice(last, start) });
    parts.push({ text: url, href: url });
    last = start + url.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
