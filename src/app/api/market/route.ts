/**
 * GET /api/market — v7.12
 *
 * Thin wrapper around marketService.getMarketApiResponse().
 * All fetch/transform/cache logic lives in src/services/marketService.ts.
 * This route exists solely to serve client-side SWR polling from MarketTable.
 */

import { NextResponse } from 'next/server';
import { getMarketApiResponse } from '@/services/marketService';
import type { MarketApiResponse } from '@/types';

export async function GET(): Promise<NextResponse<MarketApiResponse>> {
  const data = await getMarketApiResponse();
  return NextResponse.json(data);
}
