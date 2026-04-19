import { unstable_setRequestLocale } from 'next-intl/server';
export function generateStaticParams() { return locales.map((locale) => ({ locale })); }
import { getTranslations } from 'next-intl/server';
import Image from 'next/image';
import Link from 'next/link';
import { locales, type Locale } from '@/lib/i18n';

export default async function AboutPage({ params: { locale } }: { params: { locale: Locale } }) {
  unstable_setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'about' });

  const stats = [
    { val: '$4.2B+', label: t('s1') },
    { val: '45+',    label: t('s2') },
    { val: '120+',   label: t('s3') },
    { val: '24/7',   label: t('s4') },
  ];

  const features = [
    { icon: (
      <svg className="w-3.5 h-3.5 stroke-gold fill-none flex-shrink-0" viewBox="0 0 16 16">
        <path d="M8 1.5L14.5 13H1.5L8 1.5z" strokeWidth="1.4" strokeLinejoin="round"/>
        <path d="M8 7v3M8 11.5v.5" strokeLinecap="round" strokeWidth="1.4"/>
      </svg>
    ), text: t('feat1') },
    { icon: (
      <svg className="w-3.5 h-3.5 stroke-gold fill-none flex-shrink-0" viewBox="0 0 16 16">
        <rect x="2" y="3" width="12" height="10" rx="1" strokeWidth="1.4"/>
        <path d="M5 7h6M5 10h4" strokeWidth="1.4" strokeLinecap="round"/>
      </svg>
    ), text: t('feat2') },
    { icon: (
      <svg className="w-3.5 h-3.5 stroke-gold fill-none flex-shrink-0" viewBox="0 0 16 16">
        <path d="M8 2l1.5 4.5H14l-4 2.5 1.5 4.5L8 11l-3.5 2.5 1.5-4.5-4-2.5h4.5z" strokeWidth="1.2"/>
      </svg>
    ), text: t('feat3') },
    { icon: (
      <svg className="w-3.5 h-3.5 stroke-gold fill-none flex-shrink-0" viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="6" strokeWidth="1.4"/>
        <path d="M8 5v3l2 2" strokeWidth="1.4" strokeLinecap="round"/>
      </svg>
    ), text: t('feat4') },
  ];

  return (
    <div className="px-4 md:px-12 py-20 max-w-7xl mx-auto">

      {/* ── Outer wrapper: relative anchor for stephansdom texture ──────────── */}
      <div className="relative">

        {/* stephansdom.jpg — mix-blend-overlay restores visibility; priority fixes LCP */}
        <div
          className="absolute inset-y-0 right-0 w-1/2 hidden lg:block overflow-hidden pointer-events-none z-0"
          aria-hidden="true"
        >
          <Image
            src="/stephansdom.jpg"
            alt="Vienna architectural details"
            fill
            priority
            quality={85}
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover object-top opacity-50 grayscale blur-[2px] mix-blend-overlay"
          />
          {/* Softened inner gradient stops to let architectural detail breathe */}
          <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/40 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-b from-ink/80 via-transparent to-ink" />
        </div>

        {/* Main 2-column content grid */}
        <div className="relative grid grid-cols-1 lg:grid-cols-2 gap-20 items-start">

          {/* Left: text */}
          <div>
            <div className="section-eyebrow">{t('eyebrow')}</div>
            <h1 className="section-title">{t('title')}</h1>

            <p className="text-sm leading-[1.85] text-text-secondary mb-4">{t('p1')}</p>
            <p className="text-sm leading-[1.85] text-text-secondary mb-4">{t('p2')}</p>
            <p className="text-sm leading-[1.85] text-text-secondary mb-4">{t('p3')}</p>

            {/* Legal note */}
            <div className="text-xs text-text-tertiary px-4 py-3 bg-ink-4 border-l-2 border-border-default leading-relaxed mb-4">
              {t('legalNote')}
            </div>

            {/* Quote */}
            <blockquote className="bg-ink-4 border-l-2 border-gold-dark px-8 py-6 mt-6">
              <p className="font-display text-xl italic font-light text-text-secondary leading-relaxed">{t('quote')}</p>
              <cite className="text-xs font-bold tracking-wider uppercase text-text-tertiary not-italic mt-3 block">{t('cite')}</cite>
            </blockquote>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-px bg-border-default border border-border-default mt-10">
              {stats.map(({ val, label }) => (
                <div key={label} className="bg-ink-3 px-5 py-6">
                  <div className="font-display text-4xl font-light text-gold leading-none mb-1">{val}</div>
                  <div className="text-xs text-text-tertiary tracking-wide">{label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: floating panel */}
          <div className="lg:sticky lg:top-24">
            <div className="bg-ink-3 border border-border-default p-10">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-7 h-6 bg-gold-xsubtle border border-gold-dark flex items-center justify-center text-xs font-bold text-gold">A</div>
                <span className="font-display text-xl font-medium tracking-wide">Aurexon <strong className="text-gold font-medium">GmbH</strong></span>
              </div>
              <p className="text-xs leading-[1.75] text-text-secondary mb-5">{t('panelBody')}</p>

              <div className="flex flex-col gap-2 mb-6">
                {features.map(({ icon, text }) => (
                  <div key={text} className="flex items-center gap-3 bg-ink-4 border border-border-subtle px-4 py-3">
                    {icon}
                    <span className="text-xs text-text-secondary">{text}</span>
                  </div>
                ))}
              </div>

              <Link href={`/${locale}/intermediation`} className="btn-primary w-full text-center block">
                {t('ctaBtn')}
              </Link>
              <p className="text-xs text-text-tertiary text-center mt-2">{t('ctaNote')}</p>
            </div>
          </div>

        </div>{/* /main 2-column grid */}
      </div>{/* /relative outer wrapper */}

      {/* ══════════════════════════════════════════════════════════════════════
          SECTION: THE AUREXON STANDARD — 3-column bento grid (fully i18n)
      ══════════════════════════════════════════════════════════════════════ */}
      <section className="mt-28" aria-labelledby="standard-heading">

        {/* Section header */}
        <div className="flex items-end justify-between flex-wrap gap-4 mb-10">
          <div>
            <div className="text-xs font-bold tracking-ultra uppercase text-gold mb-2">
              {t('standard.eyebrow')}
            </div>
            <h2
              id="standard-heading"
              className="font-display text-3xl font-light text-text-primary leading-tight"
            >
              {t('standard.title')}
            </h2>
          </div>
          <div className="flex items-center gap-3 pl-4 border-l border-border-subtle" aria-hidden="true">
            <span className="text-xs font-bold tracking-ultra uppercase text-text-tertiary">
              {t('standard.operating')}
            </span>
          </div>
        </div>

        {/* 3-column card grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

          {/* Card 1 — Reselling */}
          <div
            className="bg-ink-3 p-8 border border-border-default transition-all duration-normal ease-out hover:-translate-y-1 hover:shadow-glow-gold hover:border-gold-dark cursor-default"
            role="article"
          >
            <div className="mb-5" aria-hidden="true">
              <svg className="w-8 h-8 stroke-gold fill-none" viewBox="0 0 32 32" aria-hidden="true">
                <path d="M16 3L4 8v8c0 7.18 5.14 12.74 12 14.93C22.86 28.74 28 23.18 28 16V8L16 3z"
                  strokeWidth="1.6" strokeLinejoin="round" />
                <polyline points="11,16 14.5,19.5 21,13"
                  strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h3 className="font-display text-xl font-medium text-text-primary mb-3">
              {t('standard.c1Title')}
            </h3>
            <p className="text-sm leading-relaxed text-text-secondary">
              {t('standard.c1Text')}
            </p>
          </div>

          {/* Card 2 — Intermediation (focal, stronger gold accent) */}
          <div
            className="bg-ink-3 p-8 border border-gold-dark transition-all duration-normal ease-out hover:-translate-y-1 hover:shadow-glow-gold-strong cursor-default"
            role="article"
          >
            <div className="mb-5" aria-hidden="true">
              <svg className="w-8 h-8 stroke-gold fill-none" viewBox="0 0 32 32" aria-hidden="true">
                <path d="M3 20l5-5h5l4-4 4 1 5-5"
                  strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M21 16l5 5-7 7-4-4-4 2-5-5 4-4"
                  strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h3 className="font-display text-xl font-medium text-gold mb-3">
              {t('standard.c2Title')}
            </h3>
            <p className="text-sm leading-relaxed text-text-secondary">
              {t('standard.c2Text')}
            </p>
          </div>

          {/* Card 3 — Network */}
          <div
            className="bg-ink-3 p-8 border border-border-default transition-all duration-normal ease-out hover:-translate-y-1 hover:shadow-glow-gold hover:border-gold-dark cursor-default"
            role="article"
          >
            <div className="mb-5" aria-hidden="true">
              <svg className="w-8 h-8 stroke-gold fill-none" viewBox="0 0 32 32" aria-hidden="true">
                <circle cx="16" cy="16" r="12" strokeWidth="1.6" />
                <ellipse cx="16" cy="16" rx="5" ry="12" strokeWidth="1.6" />
                <line x1="4" y1="16" x2="28" y2="16" strokeWidth="1.6" />
                <line x1="6" y1="10" x2="26" y2="10" strokeWidth="1.6" />
                <line x1="6" y1="22" x2="26" y2="22" strokeWidth="1.6" />
              </svg>
            </div>
            <h3 className="font-display text-xl font-medium text-text-primary mb-3">
              {t('standard.c3Title')}
            </h3>
            <p className="text-sm leading-relaxed text-text-secondary">
              {t('standard.c3Text')}
            </p>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════════
          SECTION: COMMODITY RESELLING & INTERMEDIATION — italic statement box (fully i18n)
      ══════════════════════════════════════════════════════════════════════ */}
      <section className="mt-16" aria-labelledby="reselling-heading">
        <h2
          id="reselling-heading"
          className="font-display text-3xl font-light text-text-primary mb-6"
        >
          {t('reselling.title')}
        </h2>

        <div className="border border-gold-dark bg-ink-4/50 p-8 md:p-12">
          <p className="font-display italic text-xl text-gold-light leading-relaxed">
            {t('reselling.text')}
          </p>
        </div>
      </section>

    </div>
  );
}
