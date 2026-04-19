/**
 * GET /api/news — v7.12
 *
 * Thin wrapper around newsService.getNewsApiResponse().
 * All RSS fetch/parse/cache logic lives in src/services/newsService.ts.
 * This route exists solely to serve client-side SWR polling from NewsGrid.
 */

import { NextResponse } from 'next/server';
import { getNewsApiResponse } from '@/services/newsService';
import type { NewsApiResponse } from '@/types';

export async function GET(): Promise<NextResponse<NewsApiResponse>> {
  const data = await getNewsApiResponse();
  return NextResponse.json(data);
}
