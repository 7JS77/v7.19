/**
 * src/lib/fetcher.ts — v7.14
 * Shared typed SWR fetcher used by MarketTable, NewsGrid, and PriceTicker.
 * Throws on non-OK responses so SWR treats them as errors (not empty data).
 */
export const fetcher = async <T>(url: string): Promise<T> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Fetch failed: ${res.status} ${res.statusText}`);
  return res.json() as Promise<T>;
};
