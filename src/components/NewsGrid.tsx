'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { useTranslations } from 'next-intl';
import type { NewsApiResponse, NewsArticle } from '@/types';
import { fetcher } from '@/lib/fetcher';


type FilterCat = 'all' | 'metals' | 'energy' | 'agriculture' | 'freight';

interface NewsGridProps {
  /** Server-fetched initial data — renders instantly with no loading skeleton */
  fallbackData?: NewsApiResponse;
}

function relativeTime(iso: string, t: ReturnType<typeof useTranslations<'intelligence'>>): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60)    return t('justNow');
  if (diff < 3600)  return t('minsAgo', { n: Math.floor(diff / 60) });
  if (diff < 86400) return t('hrsAgo',  { n: Math.floor(diff / 3600) });
  return t('daysAgo', { n: Math.floor(diff / 86400) });
}

const TAG_CLASSES: Record<NewsArticle['category'], string> = {
  energy:      'text-gold bg-gold-xsubtle border border-gold-dark',
  metals:      'text-info bg-blue-900/20 border border-blue-800',
  agriculture: 'text-success bg-success-bg border border-success/30',
  freight:     'text-purple-300 bg-purple-900/20 border border-purple-700',
  general:     'text-text-secondary bg-ink-4 border border-border-subtle',
};

function NewsCardSkeleton() {
  return (
    <div className="bg-ink-3 border border-border-default p-8 flex flex-col gap-4">
      <div className="skeleton h-5 w-20" />
      <div className="skeleton h-3 w-28" />
      <div className="skeleton h-6 w-full" />
      <div className="skeleton h-6 w-3/4" />
      <div className="skeleton h-4 w-full" />
      <div className="skeleton h-4 w-5/6" />
      <div className="skeleton h-3 w-24 mt-auto" />
    </div>
  );
}

function NewsCard({
  article,
  t,
  featured = false,
}: {
  article: NewsArticle;
  t: ReturnType<typeof useTranslations<'intelligence'>>;
  featured?: boolean;
}) {
  const tagLabels: Record<NewsArticle['category'], string> = {
    energy:      t('tagEnergy'),
    metals:      t('tagMetals'),
    agriculture: t('tagAgri'),
    freight:     t('tagFreight'),
    general:     t('tagGeneral'),
  };

  return (
    <article
      className={`bg-ink-3 border border-border-default flex flex-col gap-3 hover:bg-ink-4 transition-colors duration-fast cursor-pointer group ${
        featured ? 'p-10 lg:flex-row lg:gap-10 lg:items-start' : 'p-8'
      }`}
    >
      <div className={featured ? 'flex-1' : ''}>
        <div className="flex items-center gap-3 flex-wrap mb-2">
          <span
            className={`text-xs font-bold tracking-wider uppercase px-2 py-0.5 ${TAG_CLASSES[article.category]}`}
          >
            {tagLabels[article.category]}
          </span>
          <span className="text-xs text-text-tertiary">
            {article.source} · {relativeTime(article.publishedAt, t)}
          </span>
        </div>
        <h3
          className={`font-display font-light leading-snug text-text-primary group-hover:text-gold transition-colors duration-fast ${
            featured ? 'text-2xl mb-4' : 'text-xl mb-2'
          }`}
        >
          {article.title}
        </h3>
        <p
          className={`text-sm leading-relaxed text-text-secondary flex-1 ${
            featured ? 'line-clamp-4 mb-4' : 'line-clamp-3'
          }`}
        >
          {article.summary}
        </p>
        {article.url && article.url !== '#' && (
          <a
            href={article.url}
            target="_blank"
            rel="nofollow noopener noreferrer"
            className="text-xs font-bold tracking-wider uppercase text-gold inline-flex items-center gap-2 hover:gap-3 transition-all duration-fast mt-1 w-fit"
            onClick={(e) => e.stopPropagation()}
            aria-label={`Read full article: ${article.title}`}
          >
            {t('readMore')} →
          </a>
        )}
      </div>

      {/* Source attribution badge */}
      <div className="mt-auto pt-2 flex items-center gap-1.5 text-xs text-text-tertiary">
        <svg className="w-3 h-3 stroke-text-tertiary fill-none flex-shrink-0" viewBox="0 0 12 12">
          <circle cx="6" cy="6" r="4.5" strokeWidth="1.2" />
          <path d="M6 3.5v3M6 7.5v.5" strokeLinecap="round" strokeWidth="1.2" />
        </svg>
        <span>
          {t('source')}: <strong className="text-text-secondary">{article.source}</strong>
        </span>
      </div>
    </article>
  );
}

export default function NewsGrid({ fallbackData }: NewsGridProps) {
  const t = useTranslations('intelligence');
  const [filter, setFilter] = useState<FilterCat>('all');

  const { data, error, isLoading } = useSWR<NewsApiResponse>('/api/news', fetcher, {
    fallbackData,
    refreshInterval: 1800000,         // 30 min — news doesn't change by the second
    revalidateOnFocus: false,
    dedupingInterval: 60000,
    focusThrottleInterval: 30000,     // prevent aggressive re-fetch on tab switch
  });

  const allArticles = data?.articles ?? [];
  const filtered = allArticles.filter((a) => filter === 'all' || a.category === filter);

  const featured = filtered[0];
  const rest = filtered.slice(1);

  const filterBtns: { key: FilterCat; label: string }[] = [
    { key: 'all',         label: t('filterAll') },
    { key: 'metals',      label: t('filterMetals') },
    { key: 'energy',      label: t('filterEnergy') },
    { key: 'agriculture', label: t('filterAgri') },
    { key: 'freight',     label: t('filterFreight') },
  ];

  return (
    <div>
      {/* Category filter tabs */}
      <div className="flex gap-2 flex-wrap mb-6" role="group" aria-label="Filter by category">
        {filterBtns.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`text-xs font-bold tracking-wider uppercase px-4 py-2 border transition-all duration-fast ${
              filter === key
                ? 'border-gold text-gold bg-gold-xsubtle'
                : 'border-border-subtle text-text-secondary hover:border-gold-dark hover:text-text-primary'
            }`}
            aria-pressed={filter === key}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Skeletons — only shown when no fallback data available */}
      {isLoading && !fallbackData && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-border-default border border-border-default mb-8">
          {Array.from({ length: 3 }).map((_, i) => (
            <NewsCardSkeleton key={i} />
          ))}
        </div>
      )}

      {error && (
        <div className="p-8 text-center bg-ink-3 border border-border-default mb-8">
          <p className="text-sm text-error">{t('error')}</p>
        </div>
      )}

      {!isLoading && !error && filtered.length === 0 && (
        <div className="p-8 text-center bg-ink-3 border border-border-default mb-8">
          <p className="text-sm text-text-secondary">{t('noArticles')}</p>
        </div>
      )}

      {!isLoading && !error && filtered.length > 0 && (
        <>
          {/* Featured article — full width */}
          {featured && (
            <div className="border border-border-default mb-px">
              <NewsCard article={featured} t={t} featured />
            </div>
          )}

          {/* Remaining articles — 3-column grid */}
          {rest.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-border-default border border-border-default mb-8">
              {rest.map((article) => (
                <NewsCard key={article.id} article={article} t={t} />
              ))}
            </div>
          )}
        </>
      )}

      {/* Disclaimer with full source list */}
      <div className="data-disclaimer" role="note">
        <svg className="w-3.5 h-3.5 flex-shrink-0 stroke-gold-dark fill-none" viewBox="0 0 14 14">
          <circle cx="7" cy="7" r="5.5" strokeWidth="1.5" />
          <path d="M7 4.5v3M7 9v.5" strokeLinecap="round" strokeWidth="1.5" />
        </svg>
        <p className="data-disclaimer-text">
          {data?.disclaimer ?? t('disclaimer')}
        </p>
      </div>
    </div>
  );
}
