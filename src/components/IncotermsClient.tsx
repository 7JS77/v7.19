'use client';

import { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { INCOTERMS } from '@/lib/incotermsData';
import type { Incoterm } from '@/types';

type Filter = 'all' | 'any' | 'sea';

// ─── Responsibility Matrix cell component ─────────────────────────────────────

function MatrixCell({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  const isBuyer    = value === 'Buyer';
  const isSeller   = value === 'Seller';
  const isNego     = value === 'Negotiable';

  const valueColor = isSeller   ? 'text-gold'
                   : isBuyer    ? 'text-info'
                   : isNego     ? 'text-text-secondary'
                   : 'text-success';

  return (
    <div className="bg-ink-4 border border-border-subtle px-4 py-3 flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase text-text-tertiary">
        {icon}
        <span>{label}</span>
      </div>
      <div className={`text-sm font-semibold ${valueColor}`}>{value}</div>
    </div>
  );
}

// ─── Single accordion item ────────────────────────────────────────────────────

function IncotermAccordionItem({
  inc,
  isOpen,
  onToggle,
  locale,
}: {
  inc: Incoterm;
  isOpen: boolean;
  onToggle: () => void;
  locale: 'en' | 'de';
}) {
  const description = locale === 'de' ? inc.descriptionDE : inc.description;

  const modeColor = inc.mode === 'sea'
    ? 'border-blue-800 text-blue-300 bg-blue-900/20'
    : 'border-border-subtle text-text-tertiary bg-ink-4';

  return (
    <div className="border-b border-border-subtle last:border-0">
      {/* Header row — always visible */}
      <button
        className="w-full flex items-center gap-4 px-6 py-5 text-left hover:bg-ink-4 transition-colors duration-fast group"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={`inco-body-${inc.code}`}
      >
        {/* Code badge */}
        <div className="flex-shrink-0 font-mono text-2xl font-light text-gold w-14 leading-none">
          {inc.code}
        </div>

        {/* Name + transport mode */}
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-text-primary group-hover:text-gold transition-colors leading-tight">
            {inc.name}
          </div>
          <div className="text-xs text-text-tertiary mt-0.5 font-medium">{inc.nameDE}</div>
        </div>

        {/* Mode badge */}
        <span
          className={`hidden sm:inline-block flex-shrink-0 text-xs font-bold tracking-wider uppercase px-2 py-0.5 border ${modeColor}`}
        >
          {inc.mode === 'sea' ? 'Sea only' : 'Any mode'}
        </span>

        {/* Chevron */}
        <svg
          className={`flex-shrink-0 w-4 h-4 stroke-text-tertiary fill-none transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          viewBox="0 0 16 16"
          aria-hidden="true"
        >
          <polyline points="3,6 8,11 13,6" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/* Expanded body */}
      <div
        id={`inco-body-${inc.code}`}
        role="region"
        aria-labelledby={`inco-header-${inc.code}`}
        className={`overflow-hidden transition-all duration-300 ${isOpen ? 'max-h-[600px] opacity-100' : 'max-h-0 opacity-0'}`}
      >
        <div className="px-6 pb-6">
          {/* Description */}
          <p className="text-sm leading-relaxed text-text-secondary mb-5 pl-[74px]">
            {description}
          </p>

          {/* Responsibility matrix — 3 columns */}
          <div className="pl-[74px]">
            <div className="text-xs font-bold tracking-ultra uppercase text-text-tertiary mb-2">
              Responsibility Matrix
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-border-default border border-border-default">
              <MatrixCell
                label="Risk Transfer"
                value={inc.riskTransfer}
                icon={
                  <svg className="w-3.5 h-3.5 stroke-current fill-none" viewBox="0 0 14 14">
                    <path d="M2 7h10M9 4l3 3-3 3" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                }
              />
              <MatrixCell
                label="Freight"
                value={inc.freightPaidBy}
                icon={
                  <svg className="w-3.5 h-3.5 stroke-current fill-none" viewBox="0 0 14 14">
                    <rect x="1" y="4" width="12" height="7" rx="1" strokeWidth="1.4" />
                    <path d="M4 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1" strokeWidth="1.4" />
                    <circle cx="4" cy="11" r="1" />
                    <circle cx="10" cy="11" r="1" />
                  </svg>
                }
              />
              <MatrixCell
                label="Insurance"
                value={inc.insurancePaidBy}
                icon={
                  <svg className="w-3.5 h-3.5 stroke-current fill-none" viewBox="0 0 14 14">
                    <path d="M7 1.5L2 4v4c0 2.8 2.1 4.8 5 5.5 2.9-.7 5-2.7 5-5.5V4L7 1.5z" strokeWidth="1.4" strokeLinejoin="round" />
                    <polyline points="4.5,7 6.2,8.8 9.5,5.5" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                }
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function IncotermsClient() {
  const t = useTranslations('incoterms');
  const [filter, setFilter] = useState<Filter>('all');
  const [openCode, setOpenCode] = useState<string | null>(null);

  const locale = useLocale() as 'de' | 'en' | 'es';

  const filtered = INCOTERMS.filter((i) =>
    filter === 'all' ? true : i.mode === filter,
  );

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: t('filterAll') },
    { key: 'any', label: t('filterAny') },
    { key: 'sea', label: t('filterSea') },
  ];

  function toggle(code: string) {
    setOpenCode((prev) => (prev === code ? null : code));
  }

  return (
    <div className="px-4 md:px-12 py-20 max-w-7xl mx-auto">
      <div className="section-eyebrow">{t('eyebrow')}</div>
      <h1 className="section-title">{t('title')}</h1>
      <p className="section-subtitle">{t('subtitle')}</p>

      {/* Legend */}
      <div className="flex gap-4 flex-wrap mb-6 text-xs text-text-tertiary">
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-3 bg-gold/20 border border-gold/40 rounded-sm" />
          Seller responsibility
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-3 bg-blue-900/30 border border-blue-700/40 rounded-sm" />
          Buyer responsibility
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-3 bg-ink-4 border border-border-subtle rounded-sm" />
          Negotiable
        </span>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 flex-wrap mb-6" role="group" aria-label="Filter Incoterms">
        {filters.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => { setFilter(key); setOpenCode(null); }}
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

      {/* Accordion list */}
      <div className="border border-border-default bg-ink-3" role="list">
        {filtered.map((inc) => (
          <IncotermAccordionItem
            key={inc.code}
            inc={inc}
            isOpen={openCode === inc.code}
            onToggle={() => toggle(inc.code)}
            locale={locale as 'en' | 'de'}
          />
        ))}
      </div>

      {/* Summary: 11 terms */}
      <p className="text-xs text-text-tertiary mt-4 text-right">
        Incoterms® 2020 · ICC Publication 723E · {filtered.length} of {INCOTERMS.length} terms shown
      </p>
    </div>
  );
}
