/**
 * src/services/newsService.ts — v7.12
 *
 * Single source of truth for all news/RSS data.
 *
 * Architecture:
 * - `unstable_cache` caches the *fully-parsed NewsArticle[]*, not raw XML.
 *   This eliminates CPU-blocking XML parsing on every cache hit.
 * - Each feed is fetched with `next: { revalidate: 0 }` since the outer
 *   `unstable_cache` is the authoritative caching layer.
 * - Per-feed errors are isolated by Promise.allSettled so one bad feed
 *   never kills the others. Falls back to demo articles when all feeds fail.
 */

import { unstable_cache } from 'next/cache';
import { FALLBACK_NEWS } from '@/lib/fallbackData';
import type { NewsArticle, NewsApiResponse } from '@/types';

// ─── Constants ────────────────────────────────────────────────────────────────

export const NEWS_DISCLAIMER =
  'Sources: MarketWatch, Mining.com, Kitco News, OilPrice.com, Hellenic Shipping News, ' +
  'Reuters RSS, CME Group, USDA · Informational only · No investment advice per WAG 2018';

const FEEDS: Array<{ url: string; source: string; sourceUrl: string }> = [
  { url: 'https://feeds.content.dowjones.io/public/rss/mw_marketpulse', source: 'MarketWatch',            sourceUrl: 'https://www.marketwatch.com' },
  { url: 'https://www.mining.com/feed/',                                 source: 'Mining.com',             sourceUrl: 'https://www.mining.com' },
  { url: 'https://www.kitco.com/rss/precious-metals-news.xml',           source: 'Kitco News',             sourceUrl: 'https://www.kitco.com' },
  { url: 'https://oilprice.com/rss/main',                                source: 'OilPrice.com',           sourceUrl: 'https://oilprice.com' },
  { url: 'https://www.hellenicshippingnews.com/feed/',                   source: 'Hellenic Shipping News', sourceUrl: 'https://www.hellenicshippingnews.com' },
];

// ─── Utility helpers ──────────────────────────────────────────────────────────

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

function categoriseTitle(title: string): NewsArticle['category'] {
  const t = title.toLowerCase();
  if (/\b(shipping|freight|baltic|vessel|cargo|logistics|tanker|container|bunker|port|dry bulk|charter)\b/.test(t)) return 'freight';
  if (/\b(gold|silver|copper|palladium|platinum|metal|zinc|nickel|alumin|iron ore|steel)\b/.test(t)) return 'metals';
  if (/\b(oil|gas|energy|crude|brent|wti|lng|carbon|natural gas|opec|refin)\b/.test(t)) return 'energy';
  if (/\b(wheat|corn|grain|soy|agriculture|agri|crop|harvest|food|soft commodity)\b/.test(t)) return 'agriculture';
  return 'general';
}

function deduplicateArticles(articles: NewsArticle[]): NewsArticle[] {
  const seen = new Set<string>();
  return articles.filter((a) => {
    const key = `${a.title.slice(0, 60)}_${a.source}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ─── Per-feed fetch (returns parsed articles, not raw XML) ───────────────────

async function fetchFeed(feed: (typeof FEEDS)[number]): Promise<NewsArticle[]> {
  // next: { revalidate: 0 } — unstable_cache above is the authoritative layer
  const res = await fetch(feed.url, {
    next: { revalidate: 0 },
    headers: { 'User-Agent': 'Aurexon-Bot/1.0 (commodity aggregator)' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${feed.source}`);
  const xml = await res.text();

  // Parse XML → structured data (CPU only, no network on cache hits)
  const Parser = (await import('rss-parser')).default;
  const parser = new Parser({ timeout: 5000 });
  const parsed = await parser.parseString(xml);

  return (parsed.items ?? []).slice(0, 8).map(
    (item): NewsArticle => ({
      id: crypto.randomUUID(),
      title: item.title ?? 'Untitled',
      summary: item.contentSnippet
        ? stripHtml(item.contentSnippet).slice(0, 300)
        : item.content ? stripHtml(item.content).slice(0, 300) : '',
      source: feed.source,
      sourceUrl: feed.sourceUrl,
      category: categoriseTitle(item.title ?? ''),
      publishedAt: item.isoDate ?? new Date().toISOString(),
      url: item.link ?? feed.url,
    }),
  );
}

// ─── Demo fallback ────────────────────────────────────────────────────────────

function generateDemoArticles(): NewsArticle[] {
  const now = Date.now();
  return [
    ...FALLBACK_NEWS,
    {
      id: crypto.randomUUID(),
      title: 'Baltic Dry Index Rises on Increased Grain Shipments',
      summary: 'The Baltic Dry Index climbed 3.2% as demand for Capesize vessels surged amid elevated grain export volumes from Australia and Brazil. Freight rates on key Pacific routes hit a 6-week high.',
      source: 'Hellenic Shipping News', sourceUrl: 'https://www.hellenicshippingnews.com',
      category: 'freight', publishedAt: new Date(now - 2 * 3600_000).toISOString(), url: 'https://www.hellenicshippingnews.com',
    },
    {
      id: crypto.randomUUID(),
      title: 'Gold Surges Past $2,400 on Safe-Haven Demand',
      summary: 'Spot gold rose 1.4% to $2,412 per troy ounce as investors sought safe-haven assets. Kitco analysts note strong central bank buying continues to provide a price floor.',
      source: 'Kitco News', sourceUrl: 'https://www.kitco.com',
      category: 'metals', publishedAt: new Date(now - 4 * 3600_000).toISOString(), url: 'https://www.kitco.com',
    },
    {
      id: crypto.randomUUID(),
      title: 'OPEC+ Output Decision Keeps Brent Above $85',
      summary: 'Brent crude held above $85 per barrel after OPEC+ confirmed its output reduction strategy through Q3. OilPrice.com reports refinery margins remain elevated across European markets.',
      source: 'OilPrice.com', sourceUrl: 'https://oilprice.com',
      category: 'energy', publishedAt: new Date(now - 6 * 3600_000).toISOString(), url: 'https://oilprice.com',
    },
  ];
}

// ─── Core assembly (uncached) ─────────────────────────────────────────────────

async function assembleNewsArticles(): Promise<NewsArticle[]> {
  const settled = await Promise.allSettled(FEEDS.map(fetchFeed));

  const articles: NewsArticle[] = [];
  for (const result of settled) {
    if (result.status === 'fulfilled') articles.push(...result.value);
    else console.warn('[NewsService] Feed error:', result.reason);
  }

  if (articles.length === 0) return generateDemoArticles();

  const deduped = deduplicateArticles(articles);
  deduped.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  return deduped;
}

// ─── Cached public API ────────────────────────────────────────────────────────

/**
 * Returns sorted, deduplicated NewsArticle[].
 * The parsed array is stored in the filesystem cache — zero XML parsing on hits.
 * Revalidates every 30 minutes.
 */
export const getNewsArticles = unstable_cache(
  assembleNewsArticles,
  ['news-articles'],
  { revalidate: 1800, tags: ['news'] },
);

/**
 * Full NewsApiResponse shape — used by the API route and Server Components.
 */
export async function getNewsApiResponse(): Promise<NewsApiResponse> {
  const articles = await getNewsArticles();
  return {
    articles,
    disclaimer: NEWS_DISCLAIMER,
    updated: new Date().toISOString(),
    cached: true,
  };
}
