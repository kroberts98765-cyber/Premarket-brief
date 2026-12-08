/**
 * The short "preview" text shown when a headline is tapped. It comes from the summary the news
 * provider (Finnhub) sends with each headline: usually the article's first sentence or two.
 */
const MAX = 360;

export function previewText(summary: unknown, headline: string): string | undefined {
  if (typeof summary !== "string") return undefined;
  const text = summary
    .replace(/<[^>]*>/g, " ") // stray HTML tags
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length < 25) return undefined;
  // Some sources just repeat the headline: that's no preview.
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (norm(text) === norm(headline)) return undefined;
  if (text.length <= MAX) return text;
  const cut = text.slice(0, MAX);
  const lastStop = cut.lastIndexOf(". ");
  if (lastStop > MAX * 0.6) return cut.slice(0, lastStop + 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:\-–—]$/, "")}…`;
}
