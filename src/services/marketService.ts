/**
 * src/services/marketService.ts — v7.12
 *
 * Single source of truth for all market price data.
 *
 * Architecture:
 * - `unstable_cache` wraps the full fetch+transform pipeline so the
 *   *parsed NormalizedAsset[]* is what gets stored in the filesystem cache,
 *   not raw HTTP responses. This means zero CPU work on cache hits and
 *   the cache persists across Docker restarts when the volume is mounted at
 *   /app/.next/cache.
 * - Both the API route (/api/market) and Server Components (markets/page.tsx,
 *   homepage) call `getMarketAssets()` directly — no self-fetching over HTTP.
 * - On 429 from external APIs we throw, preserving stale cache entries.
 */

import { unstable_cache } from 'next/cache';
import { env } from '@/lib/env';
import { FALLBACK_ASSETS, groupByCategory } from '@/lib/fallbackData';
import type { NormalizedAsset, MarketApiResponse } from '@/types';

// ─── Constants ────────────────────────────────────────────────────────────────

const TWELVE_SYMBOLS = 'XAU/USD,XAG/USD,WTI/USD,BRENT/USD,NATGAS/USD,WHEAT/USD,CORN/USD';
const METAL_CURRENCIES = 'XAU,XAG,PA,PL,CU,NI,ZN,PB';

export const MARKET_DISCLAIMER =
  'Source: Twelve Data, MetalpriceAPI · Delayed data (15 min) · ' +
  'Informational only · No investment advice · Binding terms only in purchase contract';

// ─── Internal type interfaces ─────────────────────────────────────────────────

interface TwelveQuote {
  symbol: string;
  close?: string;
  previous_close?: string;
  status?: string;
}

interface MetalApiResult {
  success: boolean;
  rates?: Record<string, number>;
}

// ─── Symbol mapping ───────────────────────────────────────────────────────────

function mapTwelveSymbol(symbol: string): Partial<NormalizedAsset> {
  const map: Record<string, Partial<NormalizedAsset>> = {
    'XAU/USD':    { name: 'Gold',        nameDE: 'Gold',          category: 'metals',      unit: 'oz',    dailySpot: true  },
    'XAG/USD':    { name: 'Silver',      nameDE: 'Silber',        category: 'metals',      unit: 'oz',    dailySpot: true  },
    'WTI/USD':    { name: 'WTI Crude',   nameDE: 'WTI Crude',     category: 'energy',      unit: 'bbl',   dailySpot: false },
    'BRENT/USD':  { name: 'Brent Crude', nameDE: 'Brent Rohöl',   category: 'energy',      unit: 'bbl',   dailySpot: false },
    'NATGAS/USD': { name: 'Natural Gas', nameDE: 'Erdgas TTF',    category: 'energy',      unit: 'MMBtu', dailySpot: false },
    'WHEAT/USD':  { name: 'Wheat CBOT',  nameDE: 'Weizen (CBOT)', category: 'agriculture', unit: 'bu',    dailySpot: false },
    'CORN/USD':   { name: 'Corn CBOT',   nameDE: 'Mais (CBOT)',   category: 'agriculture', unit: 'bu',    dailySpot: false },
  };
  return map[symbol] ?? {};
}

function mapMetalSymbol(symbol: string): Partial<NormalizedAsset> {
  const map: Record<string, Partial<NormalizedAsset>> = {
    XAU: { name: 'Gold',       nameDE: 'Gold',       symbol: 'XAU/USD',   category: 'metals', unit: 'oz', dailySpot: true },
    XAG: { name: 'Silver',     nameDE: 'Silber',     symbol: 'XAG/USD',   category: 'metals', unit: 'oz', dailySpot: true },
    PA:  { name: 'Palladium',  nameDE: 'Palladium',  symbol: 'PALLADIUM', category: 'metals', unit: 'oz', dailySpot: true },
    PL:  { name: 'Platinum',   nameDE: 'Platin',     symbol: 'PLATINUM',  category: 'metals', unit: 'oz', dailySpot: true },
    CU:  { name: 'LME Copper', nameDE: 'LME Kupfer', symbol: 'COPPER',    category: 'metals', unit: 't',  dailySpot: true },
    NI:  { name: 'Nickel',     nameDE: 'Nickel',     symbol: 'NICKEL',    category: 'metals', unit: 't',  dailySpot: true },
    ZN:  { name: 'Zinc',       nameDE: 'Zink',       symbol: 'ZINC',      category: 'metals', unit: 't',  dailySpot: true },
    PB:  { name: 'Lead',       nameDE: 'Blei',       symbol: 'LEAD',      category: 'metals', unit: 't',  dailySpot: true },
  };
  return map[symbol] ?? {};
}

// ─── Raw fetch helpers (not cached individually — cache wraps the whole pipeline) ──

async function fetchTwelveData(apiKey: string): Promise<NormalizedAsset[]> {
  const url = `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(TWELVE_SYMBOLS)}&apikey=${apiKey}`;
  const res = await fetch(url, { next: { revalidate: 0 } }); // unstable_cache handles caching above

  if (res.status === 429) throw new Error('Twelve Data 429 — stale cache preserved');
  if (!res.ok) throw new Error(`Twelve Data HTTP ${res.status}`);

  const data = (await res.json()) as Record<string, TwelveQuote>;
  const assets: NormalizedAsset[] = [];

  for (const [sym, quote] of Object.entries(data)) {
    if (quote.status === 'error' || !quote.close) continue;
    const price = parseFloat(quote.close);
    const prevClose = parseFloat(quote.previous_close ?? quote.close);
    const change = price - prevClose;
    const changePct = prevClose > 0 ? (change / prevClose) * 100 : 0;
    const meta = mapTwelveSymbol(sym);

    assets.push({
      symbol: sym,
      name: meta.name ?? sym,
      nameDE: meta.nameDE ?? sym,
      price,
      change,
      changePercent: changePct,
      currency: 'USD',
      unit: meta.unit ?? '',
      category: (meta.category ?? 'metals') as NormalizedAsset['category'],
      source: 'twelve',
      delayed: true,
      dailySpot: meta.dailySpot ?? false,
    });
  }
  return assets;
}

async function fetchMetalPrices(apiKey: string): Promise<NormalizedAsset[]> {
  const url = `https://api.metalpriceapi.com/v1/latest?api_key=${apiKey}&base=USD&currencies=${METAL_CURRENCIES}`;
  const res = await fetch(url, { next: { revalidate: 0 } });

  if (res.status === 429) throw new Error('MetalpriceAPI 429 — stale cache preserved');
  if (!res.ok) throw new Error(`MetalpriceAPI HTTP ${res.status}`);

  const data = (await res.json()) as MetalApiResult;
  if (!data.success || !data.rates) return [];

  const assets: NormalizedAsset[] = [];
  for (const [sym, rate] of Object.entries(data.rates)) {
    if (!rate || rate === 0) continue;
    const price = 1 / rate;
    const meta = mapMetalSymbol(sym);
    if (!meta.name) continue;

    assets.push({
      symbol: meta.symbol ?? sym,
      name: meta.name,
      nameDE: meta.nameDE ?? meta.name,
      price,
      change: 0,
      changePercent: 0,
      currency: 'USD',
      unit: meta.unit ?? 'oz',
      category: (meta.category ?? 'metals') as NormalizedAsset['category'],
      source: 'metal',
      delayed: false,
      dailySpot: true,
    });
  }
  return assets;
}

// ─── Core assembly (uncached) ─────────────────────────────────────────────────

async function assembleMarketAssets(): Promise<NormalizedAsset[]> {
  const hasApiKey   = !!env.TWELVE_DATA_API_KEY && env.TWELVE_DATA_API_KEY !== 'your_regenerated_key';
  const hasMetalKey = !!env.METALPRICE_API_KEY   && env.METALPRICE_API_KEY  !== 'your_regenerated_key';

  if (!hasApiKey && !hasMetalKey) {
    return FALLBACK_ASSETS.map((a) => ({ ...a, delayed: true }));
  }

  const [twelveResult, metalResult] = await Promise.allSettled([
    hasApiKey   ? fetchTwelveData(env.TWELVE_DATA_API_KEY)  : Promise.resolve([] as NormalizedAsset[]),
    hasMetalKey ? fetchMetalPrices(env.METALPRICE_API_KEY) : Promise.resolve([] as NormalizedAsset[]),
  ]);

  if (twelveResult.status === 'rejected') console.warn('[MarketService] Twelve Data:', twelveResult.reason);
  if (metalResult.status  === 'rejected') console.warn('[MarketService] MetalpriceAPI:', metalResult.reason);

  const twelve = twelveResult.status === 'fulfilled' ? twelveResult.value : [];
  const metals = metalResult.status  === 'fulfilled' ? metalResult.value  : [];

  const assetMap = new Map<string, NormalizedAsset>();
  twelve.forEach((a) => assetMap.set(a.symbol, a));
  metals.forEach((a) => { if (!assetMap.has(a.symbol)) assetMap.set(a.symbol, a); });

  const merged = Array.from(assetMap.values());
  return merged.length > 0 ? merged : FALLBACK_ASSETS.map((a) => ({ ...a, delayed: true }));
}

// ─── Cached public API ────────────────────────────────────────────────────────

/**
 * Returns the full list of NormalizedAssets.
 * The entire assembled array is stored in the Next.js filesystem cache at
 * /app/.next/cache — survives across requests, shared across workers.
 * Revalidates every 60 s (aligned with Twelve Data 8 req/min free tier).
 */
export const getMarketAssets = unstable_cache(
  assembleMarketAssets,
  ['market-assets'],
  { revalidate: 60, tags: ['market'] },
);

/**
 * Full MarketApiResponse shape — used by the API route and Server Components.
 */
export async function getMarketApiResponse(): Promise<MarketApiResponse> {
  const assets = await getMarketAssets();
  return {
    data: { assets, byCategory: groupByCategory(assets) },
    disclaimer: MARKET_DISCLAIMER,
    updated: new Date().toISOString(),
    source_delay: assets.some((a) => a.delayed),
    cached: true,
  };
}
