import { unstable_setRequestLocale } from 'next-intl/server';
/**
 * /markets — v7.12
 *
 * Calls getMarketApiResponse() directly from the service layer.
 * No self-HTTP-fetch; Server Component and API route share the same
 * unstable_cache entry, so the first render populates the cache for both.
 */

import { locales, type Locale } from '@/lib/i18n';
import type { Metadata } from 'next';
import type { MarketApiResponse } from '@/types';
import { getTranslations } from 'next-intl/server';
import { getMarketApiResponse } from '@/services/marketService';
import MarketTable from '@/components/MarketTable';

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params: { locale },
}: {
  params: { locale: Locale };
}): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'markets' });
  return { title: t('subtitle') };
}

async function getInitialData(): Promise<MarketApiResponse | undefined> {
  try {
    return await getMarketApiResponse();
  } catch {
    return undefined;
  }
}

export default async function MarketsPage({
  params: { locale },
}: {
  params: { locale: Locale };
}) {
  unstable_setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'markets' });
  const initialData = await getInitialData();

  return (
    <div className="px-4 md:px-12 py-20 max-w-7xl mx-auto">
      <div className="section-eyebrow">{t('eyebrow')}</div>
      <h1 className="section-title">{t('subtitle')}</h1>

      <div className="flex items-center justify-between flex-wrap gap-4 mb-8">
        <span className="live-dot text-xs">{t('status')}</span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-border-default border border-border-default mb-8">
        {[
          { label: t('composite'), val: '—',     meta: t('seeTable'), pos: null },
          { label: t('volume'),    val: '$42.8B', meta: t('allDesks'), pos: null },
          { label: t('vix'),       val: '—',      meta: t('seeTable'), pos: null },
          { label: t('latency'),   val: '12ms',   meta: t('engine'),   pos: true },
        ].map(({ label, val, meta, pos }) => (
          <div key={label} className="bg-ink-3 px-6 py-5">
            <div className="text-xs font-bold tracking-wider uppercase text-text-tertiary mb-1.5">{label}</div>
            <div className="font-mono text-xl text-text-primary mb-1">{val}</div>
            <div className={`text-xs ${pos === true ? 'text-success' : pos === false ? 'text-error' : 'text-text-tertiary'}`}>
              {meta}
            </div>
          </div>
        ))}
      </div>

      <MarketTable fallbackData={initialData} />
    </div>
  );
}
