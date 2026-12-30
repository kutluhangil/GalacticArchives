// Landing: the archive's editorial front door. Opens with an optional film
// crawl (skipped under reduced motion or repeat visits), then settles into an
// asymmetric observatory hero with an interactive world specimen stage, a live
// era-transformation preview, archive rooms, and featured worlds. Zero Three.js
// is imported here so first paint stays fast while GalaxyView preloads on idle.

import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { CelestialBody, EraId } from '../types/lore'
import { L, loadAllPlanets } from '../lib/lore'
import { ERA_SHORT, t } from '../lib/ui-strings'
import { useApp } from '../state/app'
import Aurebesh from '../components/Aurebesh'
import HudIcon from '../components/HudIcon'

const FEATURED = ['tatooine', 'coruscant', 'mustafar', 'naboo', 'hoth', 'scarif']

const HERO_SPECIMENS = [
  {
    id: 'mustafar',
    names: { tr: 'Mustafar', en: 'Mustafar' },
    coord: 'L-19',
    region: { tr: 'Dış Halka', en: 'Outer Rim' },
    metric: { tr: '4.200 km · Volkanik', en: '4,200 km · Volcanic' },
    accent: '#ff6b35',
  },
  {
    id: 'coruscant',
    names: { tr: 'Coruscant', en: 'Coruscant' },
    coord: 'L-9',
    region: { tr: 'Çekirdek Dünyalar', en: 'Core Worlds' },
    metric: { tr: '12.240 km · Ekümenopolis', en: '12,240 km · Ecumenopolis' },
    accent: '#66d9ff',
  },
  {
    id: 'tatooine',
    names: { tr: 'Tatooine', en: 'Tatooine' },
    coord: 'R-16',
    region: { tr: 'Dış Halka', en: 'Outer Rim' },
    metric: { tr: '10.465 km · İkiz Güneşli Çöl', en: '10,465 km · Binary Desert' },
    accent: '#e8b27a',
  },
  {
    id: 'naboo',
    names: { tr: 'Naboo', en: 'Naboo' },
    coord: 'O-17',
    region: { tr: 'Orta Halka', en: 'Mid Rim' },
    metric: { tr: '12.120 km · Ilıman', en: '12,120 km · Temperate' },
    accent: '#7cd4b8',
  },
  {
    id: 'hoth',
    names: { tr: 'Hoth', en: 'Hoth' },
    coord: 'K-18',
    region: { tr: 'Dış Halka', en: 'Outer Rim' },
    metric: { tr: '7.200 km · Buzul', en: '7,200 km · Glacial' },
    accent: '#b8dcff',
  },
  {
    id: 'scarif',
    names: { tr: 'Scarif', en: 'Scarif' },
    coord: 'S-15',
    region: { tr: 'Dış Halka', en: 'Outer Rim' },
    metric: { tr: 'Tropikal Takımada', en: 'Tropical Archipelago' },
    accent: '#5ce1d6',
  },
] as const

const ERA_SHOWCASE: Record<
  Exclude<EraId, 'old-republic'>,
  {
    span: string
    summary: { tr: string; en: string }
    shifts: {
      id: string
      name: string
      coord: string
      status: { tr: string; en: string }
      tone: 'cyan' | 'gold' | 'red'
      note: { tr: string; en: string }
    }[]
  }
> = {
  'clone-wars': {
    span: '22 BBY – 19 BBY',
    summary: {
      tr: 'Cumhuriyet ile Ayrılıkçılar arasındaki galaktik cepheler. Alderaan ayakta, Ilum hâlâ kutsal bir Jedi buz dünyası.',
      en: 'Republic and Separatist fronts across the galaxy. Alderaan stands intact, and Ilum remains a sacred Jedi ice world.',
    },
    shifts: [
      {
        id: 'alderaan',
        name: 'Alderaan',
        coord: 'M-10',
        status: { tr: 'Cumhuriyet', en: 'Republic' },
        tone: 'cyan',
        note: { tr: 'Çekirdek’in barışçıl diplomasi merkezi.', en: 'Peaceful diplomatic jewel of the Core.' },
      },
      {
        id: 'ilum',
        name: 'Ilum',
        coord: 'G-7',
        status: { tr: 'Jedi Tapınağı', en: 'Jedi Temple' },
        tone: 'cyan',
        note: { tr: 'Kyber kristallerinin toplandığı bozulmamış buzul.', en: 'Untouched glacier where kyber crystals are gathered.' },
      },
      {
        id: 'yavin-4',
        name: 'Yavin 4',
        coord: 'P-6',
        status: { tr: 'Terk Edilmiş Ay', en: 'Uninhabited Moon' },
        tone: 'gold',
        note: { tr: 'Yörünge sakin; Ölüm Yıldızı henüz gelmedi.', en: 'Quiet orbit; the Death Star has not yet arrived.' },
      },
    ],
  },
  empire: {
    span: '19 BBY – 4 ABY',
    summary: {
      tr: 'Ölüm Yıldızı yörüngeye giriyor, Alderaan asteroit enkazına dönüşüyor ve İsyan cepheleri haritada kızarıyor.',
      en: 'The Death Star enters orbit, Alderaan shatters into an asteroid graveyard, and Rebel battle fronts ignite across the map.',
    },
    shifts: [
      {
        id: 'alderaan',
        name: 'Alderaan',
        coord: 'M-10',
        status: { tr: '0 BBY · Yok Edildi', en: '0 BBY · Destroyed' },
        tone: 'red',
        note: { tr: '3B sahnede gezegen yerine enkaz kuşağı render edilir.', en: 'Renders as a tumbling asteroid graveyard in 3D.' },
      },
      {
        id: 'ilum',
        name: 'Ilum',
        coord: 'G-7',
        status: { tr: 'İmparatorluk Kazısı', en: 'Imperial Mining' },
        tone: 'gold',
        note: { tr: 'Ekvator boyunca kyber şerit madenciliği başladı.', en: 'Kyber strip-mining begins across the equatorial crust.' },
      },
      {
        id: 'yavin-4',
        name: 'Yavin 4',
        coord: 'P-6',
        status: { tr: 'Ölüm Yıldızı I Yörüngede', en: 'Death Star I in Orbit' },
        tone: 'red',
        note: { tr: 'İsyan üssü üzerinde aktif savaş istasyonu.', en: 'Active battle station looming over the Rebel base.' },
      },
    ],
  },
  'new-republic': {
    span: '5 ABY – 35 ABY',
    summary: {
      tr: 'İlk Düzen Ilum’u Starkiller Üssü’ne oyuyor; Hosnian Prime düşüyor ve Exegol’da son filo toplanıyor.',
      en: 'The First Order hollows Ilum into Starkiller Base, Hosnian Prime falls, and the citizens’ fleet gathers above Exegol.',
    },
    shifts: [
      {
        id: 'ilum',
        name: 'Starkiller Üssü',
        coord: 'G-7',
        status: { tr: 'Süper Silah', en: 'Superweapon' },
        tone: 'red',
        note: { tr: 'Ekvatoral termal osilatör yarığı 3B yüzeyde parlar.', en: 'Equatorial thermal oscillator trench glows live in 3D.' },
      },
      {
        id: 'hosnian-prime',
        name: 'Hosnian Prime',
        coord: 'M-12',
        status: { tr: '34 ABY · Yok Edildi', en: '34 ABY · Destroyed' },
        tone: 'red',
        note: { tr: 'Yeni Cumhuriyet başkenti Starkiller atışıyla silindi.', en: 'New Republic capital erased by Starkiller fire.' },
      },
      {
        id: 'exegol',
        name: 'Exegol',
        coord: 'F-7',
        status: { tr: '35 ABY · Son Savaş', en: '35 ABY · Final Battle' },
        tone: 'gold',
        note: { tr: 'Bilinmeyen Bölgeler’de fırtınalı Sith kalesi.', en: 'Storm-lashed Sith citadel in the Unknown Regions.' },
      },
    ],
  },
}

/** Lightweight drifting starfield — 2D canvas keeps the landing LCP cheap
 *  while the WebGL engines stay behind the route split. */
function Starfield({ still }: { still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio, 2)
    let w = 0
    let h = 0
    let stars: { x: number; y: number; r: number; a: number; tw: number; tint: string }[] = []

    const seed = () => {
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.round((w * h) / 4800)
      stars = Array.from({ length: count }, () => {
        const roll = Math.random()
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          r: roll < 0.85 ? 0.55 + Math.random() * 0.65 : 1.15 + Math.random() * 0.85,
          a: 0.22 + Math.random() * 0.62,
          tw: Math.random() < 0.3 ? 0.4 + Math.random() * 1.4 : 0,
          tint: roll > 0.93 ? '255, 224, 172' : roll > 0.8 ? '164, 212, 255' : '220, 232, 252',
        }
      })
    }
    seed()

    let raf = 0
    const start = performance.now()
    const draw = () => {
      const time = (performance.now() - start) / 1000
      ctx.clearRect(0, 0, w, h)
      for (const s of stars) {
        const alpha = s.tw ? s.a * (0.72 + 0.28 * Math.sin(time * s.tw + s.x)) : s.a
        ctx.fillStyle = `rgba(${s.tint}, ${alpha})`
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx.fill()
      }
      if (!still) raf = requestAnimationFrame(draw)
    }
    draw()

    const onResize = () => {
      seed()
      if (still) draw()
    }
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
    }
  }, [still])

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
}

function WorldCard({ body, lang }: { body: CelestialBody; lang: 'en' | 'tr' }) {
  return (
    <Link
      to={`/planet/${body.id}`}
      className="group relative block overflow-hidden rounded-lg border border-white/10 bg-panel/80 transition-colors hover:border-holo-cyan/50 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-holo-cyan"
    >
      <div className="relative aspect-2/1 w-full overflow-hidden bg-black">
        <img
          src={`/cards/${body.id}.webp`}
          alt=""
          width={1200}
          height={600}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/65 via-transparent to-transparent" />
        <div className="pointer-events-none absolute inset-y-2.5 left-3 flex flex-col justify-between">
          <span className="w-fit rounded border border-holo-cyan/25 bg-black/70 px-1.5 py-0.5 font-data text-[10px] tracking-[0.2em] text-holo-cyan/90 tabular-nums">
            {body.coordinates ?? '—'}
          </span>
          <span className="font-hud text-[9px] tracking-[0.24em] text-slate-400">
            {body.renderRecipe.archetype.toUpperCase()}
          </span>
        </div>
      </div>
      <div className="flex items-baseline justify-between gap-2 px-3.5 py-2.5">
        <span className="font-display text-[13px] tracking-[0.18em] text-slate-100">
          {L(body.names, lang).toLocaleUpperCase('en')}
        </span>
        <span className="font-hud text-[11px] text-slate-400 group-hover:text-holo-cyan">
          {lang === 'tr' ? '3B aç' : 'Open 3D'}
        </span>
      </div>
    </Link>
  )
}

/** The film-style opening: a blue prologue line, then the yellow crawl that
 *  climbs into the distance. Skippable by button or Escape, never shown under
 *  reduced motion. */
function OpeningCrawl({ lang, onDone }: { lang: 'en' | 'tr'; onDone: () => void }) {
  const [step, setStep] = useState<'intro' | 'scroll'>('intro')
  const paragraphs = t('crawlBody', lang).split('\n\n')

  useEffect(() => {
    const id = window.setTimeout(() => setStep('scroll'), 3200)
    return () => window.clearTimeout(id)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDone()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDone])

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden bg-space">
      <p
        className={`max-w-xl px-6 text-center font-display text-[17px] leading-relaxed tracking-[0.12em] text-[#4B77D6] transition-opacity duration-1000 sm:text-[19px] ${
          step === 'intro' ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {t('crawlIntro', lang)}
      </p>

      {step === 'scroll' && (
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 top-[8%] perspective-[320px]"
          style={{
            maskImage: 'linear-gradient(to top, black 46%, transparent 92%)',
            WebkitMaskImage: 'linear-gradient(to top, black 46%, transparent 92%)',
          }}
        >
          <div className="relative h-full w-full transform-[rotateX(24deg)] origin-[50%_100%]">
            <div
              onAnimationEnd={onDone}
              className="absolute left-1/2 w-[min(760px,86vw)] -translate-x-1/2 animate-crawl text-center text-star-gold"
            >
              <h2 className="mb-10 font-display text-[clamp(2.4rem,7vw,4rem)] font-black leading-[0.95] tracking-[0.14em] drop-shadow-[0_0_24px_rgba(255,232,31,0.25)]">
                GALACTIC
                <br />
                ARCHIVES
              </h2>
              {paragraphs.map((para, i) => (
                <p
                  key={i}
                  className="mb-8 text-justify font-display text-[clamp(1.05rem,2.6vw,1.7rem)] font-semibold leading-normal tracking-[0.02em]"
                >
                  {para}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      <button
        onClick={onDone}
        className="absolute bottom-6 right-6 z-10 rounded border border-white/15 bg-black/40 px-3 py-1.5 font-hud text-[12px] uppercase tracking-[0.28em] text-slate-300 transition-colors hover:border-holo-cyan/50 hover:text-holo-cyan focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-holo-cyan"
      >
        {t('skipIntro', lang)} ↵
      </button>
    </div>
  )
}

const INTRO_SEEN_KEY = 'ga-intro-seen'

function hasSeenIntro(): boolean {
  try {
    return typeof window !== 'undefined' && window.sessionStorage.getItem(INTRO_SEEN_KEY) === '1'
  } catch {
    return false
  }
}

function markIntroSeen() {
  try {
    window.sessionStorage.setItem(INTRO_SEEN_KEY, '1')
  } catch {
    /* private mode / blocked sessionStorage */
  }
}

export default function Landing() {
  const lang = useApp((s) => s.lang)
  const setLang = useApp((s) => s.setLang)
  const setEra = useApp((s) => s.setEra)
  const [featured, setFeatured] = useState<CelestialBody[] | null>(null)
  const [featuredError, setFeaturedError] = useState(false)
  const [specimenIdx, setSpecimenIdx] = useState(0)
  const [previewEra, setPreviewEra] = useState<Exclude<EraId, 'old-republic'>>('empire')

  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [phase, setPhase] = useState<'crawl' | 'wordmark' | 'settled'>(
    reduced || hasSeenIntro() ? 'settled' : 'crawl',
  )

  const specimen = HERO_SPECIMENS[specimenIdx]
  const eraData = ERA_SHOWCASE[previewEra]

  useEffect(() => {
    let cancelled = false
    loadAllPlanets()
      .then((all) => {
        if (cancelled) return
        setFeatured(
          FEATURED.map((id) => all.find((p) => p.id === id)).filter(Boolean) as CelestialBody[],
        )
      })
      .catch(() => {
        if (!cancelled) setFeaturedError(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Warm the galaxy route (and its three.js chunk) during idle time on the front door.
  useEffect(() => {
    const warm = () => void import('./GalaxyView')
    const win = window as unknown as {
      requestIdleCallback?: (cb: () => void) => number
      cancelIdleCallback?: (id: number) => void
    }
    const id = win.requestIdleCallback
      ? win.requestIdleCallback(warm)
      : window.setTimeout(warm, 1200)
    return () => {
      if (win.requestIdleCallback) win.cancelIdleCallback?.(id)
      else window.clearTimeout(id)
    }
  }, [])

  useEffect(() => {
    if (phase !== 'wordmark') return
    const id = window.setTimeout(() => setPhase('settled'), 1500)
    return () => window.clearTimeout(id)
  }, [phase])

  const finishCrawl = () => {
    markIntroSeen()
    setPhase('settled')
  }

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden bg-space text-slate-100">
      {/* Top quiet observatory navigation */}
      <header className="sticky top-0 z-30 border-b border-white/6 bg-space/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-star-gold shadow-[0_0_10px_rgba(255,232,31,0.7)]" aria-hidden />
            <span className="font-display text-[13px] font-bold tracking-[0.28em] text-star-gold">
              {t('brand', lang)}
            </span>
          </div>

          <nav className="hidden items-center gap-5 font-hud text-[12px] tracking-wide text-slate-400 md:flex">
            <Link to="/galaxy" className="transition-colors hover:text-holo-cyan">
              {t('galaxy', lang)}
            </Link>
            <Link to="/holocron" className="transition-colors hover:text-holo-cyan">
              {t('holocron', lang)}
            </Link>
            <Link to="/hangar" className="transition-colors hover:text-holo-cyan">
              {lang === 'tr' ? 'Hangar' : 'Hangar'}
            </Link>
            <Link to="/timeline" className="transition-colors hover:text-holo-cyan">
              {lang === 'tr' ? 'Zaman Çizelgesi' : 'Chronology'}
            </Link>
            <Link to="/compare" className="transition-colors hover:text-holo-cyan">
              {t('compare', lang)}
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            {phase === 'settled' && !reduced && (
              <button
                type="button"
                onClick={() => setPhase('crawl')}
                className="hidden rounded border border-white/10 bg-black/30 px-2.5 py-1 font-hud text-[11px] tracking-wider text-slate-400 transition-colors hover:border-holo-cyan/40 hover:text-holo-cyan sm:inline-block"
              >
                ↺ {lang === 'tr' ? 'Giriş' : 'Intro'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setLang(lang === 'tr' ? 'en' : 'tr')}
              className="rounded border border-white/12 bg-panel/80 px-2.5 py-1 font-hud text-[11px] font-semibold tracking-wider text-slate-200 transition-colors hover:border-holo-cyan/40 hover:text-holo-cyan"
            >
              {lang === 'tr' ? 'EN' : 'TR'}
            </button>
          </div>
        </div>
      </header>

      {/* HERO: Asymmetric Astrogation Observatory */}
      <section className="relative overflow-hidden border-b border-white/8">
        <Starfield still={reduced} />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(ellipse 56% 62% at 74% 50%, ${specimen.accent}18 0%, rgba(102,217,255,0.05) 45%, transparent 74%)`,
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.045]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #66D9FF 1px, transparent 1px), linear-gradient(to bottom, #66D9FF 1px, transparent 1px)',
            backgroundSize: '84px 84px',
            maskImage: 'radial-gradient(circle at 72% 48%, black 12%, transparent 72%)',
            WebkitMaskImage: 'radial-gradient(circle at 72% 48%, black 12%, transparent 72%)',
          }}
        />

        <div className="relative z-10 mx-auto grid min-h-[calc(100svh-56px)] max-w-6xl items-center gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:py-16">
          {/* Left editorial statement & navigation */}
          <div
            className={`transition-all duration-700 ${
              phase === 'crawl' ? '-translate-y-4 opacity-0' : 'translate-y-0 opacity-100'
            }`}
          >
            <p className="font-hud text-[13px] tracking-[0.22em] text-holo-cyan/85">
              {t('tagline', lang)}
            </p>

            <h1 className="relative mt-4 font-display text-[clamp(2.6rem,6.4vw,4.9rem)] font-black leading-[0.94] tracking-[0.12em] text-star-gold drop-shadow-[0_0_32px_rgba(255,232,31,0.22)]">
              GALACTIC
              <br />
              ARCHIVES
              {phase === 'wordmark' && (
                <span
                  aria-hidden
                  className="absolute inset-x-[-6%] top-0 h-full animate-scan"
                  style={{
                    background:
                      'linear-gradient(to bottom, transparent 0%, rgba(102,217,255,0.55) 48%, rgba(102,217,255,0.9) 50%, rgba(102,217,255,0.55) 52%, transparent 100%)',
                    mixBlendMode: 'screen',
                  }}
                />
              )}
            </h1>

            <p className="mt-6 max-w-[54ch] text-[15px] leading-relaxed text-slate-300 sm:text-[16px]">
              {lang === 'tr'
                ? 'Galaksi diskinden yıldız sistemine, oradan canlı GLSL atmosferli gezegen yüzeyine tek kamera uçuşuyla inin. 88 gök cismi, 23 kanon hiperuzay hattı ve kaynaklı Holocron kayıtları — tamamen tarayıcıda.'
                : 'Fly from the galaxy disc to a star system and down to a live GLSL planet surface in one camera move. 88 celestial bodies, 23 canon hyperlanes, and sourced Holocron records — running locally in WebGL2.'}
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/galaxy"
                className="inline-flex items-center gap-2.5 rounded border border-star-gold/75 bg-star-gold/16 px-6 py-3 font-hud text-[13px] font-semibold tracking-[0.22em] text-star-gold shadow-[0_0_24px_rgba(255,232,31,0.12)] transition-colors hover:bg-star-gold/26 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-star-gold"
              >
                <HudIcon name="galaxy" className="h-4 w-4" />
                <span>{t('exploreCta', lang)}</span>
              </Link>
              <Link
                to="/holocron"
                className="inline-flex items-center gap-2.5 rounded border border-holo-cyan/45 bg-panel/80 px-6 py-3 font-hud text-[13px] tracking-[0.22em] text-holo-cyan transition-colors hover:border-holo-cyan/75 hover:bg-holo-cyan/14 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-holo-cyan"
              >
                <HudIcon name="holocron" className="h-4 w-4" />
                <span>{t('holocronCta', lang)}</span>
              </Link>
            </div>

            {/* Archive scale figures integrated calmly without generic boxes */}
            <dl className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-white/10 pt-6">
              <div>
                <dt className="font-hud text-[11px] text-slate-400">
                  {lang === 'tr' ? 'Gök cismi' : 'Bodies'}
                </dt>
                <dd className="mt-0.5 font-data text-2xl font-semibold text-slate-100 tabular-nums">88</dd>
              </div>
              <div>
                <dt className="font-hud text-[11px] text-slate-400">
                  {lang === 'tr' ? 'Hiperuzay hattı' : 'Hyperlanes'}
                </dt>
                <dd className="mt-0.5 font-data text-2xl font-semibold text-slate-100 tabular-nums">23</dd>
              </div>
              <div>
                <dt className="font-hud text-[11px] text-slate-400">
                  {lang === 'tr' ? 'Kanon kaydı' : 'Sourced records'}
                </dt>
                <dd className="mt-0.5 font-data text-2xl font-semibold text-slate-100 tabular-nums">204</dd>
              </div>
            </dl>
          </div>

          {/* Right: Live Astrogation Specimen Observatory */}
          <div className="relative flex flex-col items-center">
            <div className="relative flex aspect-square w-full max-w-[440px] items-center justify-center">
              {/* Outer astrolabe SVG reticle */}
              <svg
                aria-hidden
                viewBox="0 0 440 440"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <circle cx="220" cy="220" r="208" fill="none" stroke="rgba(102,217,255,0.16)" strokeWidth="1" strokeDasharray="3 7" />
                <circle cx="220" cy="220" r="184" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="0.8" />
                <circle cx="220" cy="220" r="154" fill="none" stroke={specimen.accent} strokeOpacity="0.32" strokeWidth="1" />
                {/* Cardinal astrogation ticks */}
                <line x1="220" y1="6" x2="220" y2="26" stroke="#66D9FF" strokeOpacity="0.55" strokeWidth="1" />
                <line x1="220" y1="414" x2="220" y2="434" stroke="#66D9FF" strokeOpacity="0.55" strokeWidth="1" />
                <line x1="6" y1="220" x2="26" y2="220" stroke="#66D9FF" strokeOpacity="0.55" strokeWidth="1" />
                <line x1="414" y1="220" x2="434" y2="220" stroke="#66D9FF" strokeOpacity="0.55" strokeWidth="1" />
              </svg>

              {/* Circular planet globe specimen */}
              <Link
                to={`/planet/${specimen.id}`}
                aria-label={`${specimen.names[lang]} — ${t('viewIn3d', lang)}`}
                className="group relative block h-[66%] w-[66%] overflow-hidden rounded-full bg-black transition-transform duration-500 hover:scale-[1.03]"
                style={{
                  boxShadow: `0 0 60px ${specimen.accent}2e, inset -20px -14px 36px rgba(0,0,0,0.72)`,
                }}
              >
                <img
                  key={specimen.id}
                  src={`/cards/${specimen.id}.webp`}
                  alt={specimen.names[lang]}
                  width={1200}
                  height={600}
                  className="h-full w-full scale-[1.46] object-cover object-[76%_50%] transition-transform duration-700 group-hover:scale-[1.52]"
                />
                <span className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/15" />
              </Link>

              {/* Floating specimen telemetry plate */}
              <div className="absolute -bottom-2 left-1/2 flex w-[min(340px,94%)] -translate-x-1/2 items-center justify-between gap-3 rounded-lg border border-white/12 bg-panel/92 px-4 py-2.5 shadow-2xl backdrop-blur-md">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-semibold tracking-[0.18em] text-slate-100">
                      {specimen.names[lang].toUpperCase()}
                    </span>
                    <span className="rounded border border-holo-cyan/25 bg-holo-cyan/8 px-1.5 py-0.5 font-data text-[10px] text-holo-cyan tabular-nums">
                      {specimen.coord}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 font-hud text-[11px] text-slate-400">
                    <span>{specimen.metric[lang]}</span>
                    <Aurebesh text={specimen.names.en} className="hidden text-[10px] text-holo-cyan/45 sm:inline" />
                  </div>
                </div>
                <Link
                  to={`/planet/${specimen.id}`}
                  className="shrink-0 rounded border border-holo-cyan/40 bg-holo-cyan/10 px-2.5 py-1 font-hud text-[11px] tracking-wider text-holo-cyan transition-colors hover:bg-holo-cyan/20"
                >
                  {lang === 'tr' ? '3B Aç' : 'Open 3D'}
                </Link>
              </div>
            </div>

            {/* Specimen selector pills */}
            <div
              role="tablist"
              aria-label={lang === 'tr' ? 'Örnek dünyalar' : 'Featured specimens'}
              className="mt-8 flex flex-wrap justify-center gap-1.5"
            >
              {HERO_SPECIMENS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === specimenIdx}
                  onClick={() => setSpecimenIdx(idx)}
                  className={`rounded border px-2.5 py-1 font-hud text-[11px] tracking-wide transition-colors ${
                    idx === specimenIdx
                      ? 'border-holo-cyan/60 bg-holo-cyan/15 text-holo-cyan'
                      : 'border-white/10 bg-black/35 text-slate-400 hover:border-white/25 hover:text-slate-200'
                  }`}
                >
                  {item.names[lang]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {phase === 'crawl' && <OpeningCrawl lang={lang} onDone={finishCrawl} />}

      {/* BAND 2: Interactive Era Transformation Preview */}
      <section className="border-b border-white/8 bg-[#050912]">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl font-bold tracking-[0.08em] text-slate-100 sm:text-3xl">
                {lang === 'tr' ? 'Dönemi değiştirin, galaksi dönüşsün' : 'Switch the era, watch the galaxy change'}
              </h2>
              <p className="mt-3 text-[14px] leading-relaxed text-slate-400">
                {eraData.summary[lang]}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/10 bg-panel/90 p-1">
              {(['clone-wars', 'empire', 'new-republic'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPreviewEra(id)}
                  aria-pressed={previewEra === id}
                  className={`rounded px-3 py-1.5 font-hud text-[12px] tracking-wide transition-colors ${
                    previewEra === id
                      ? 'bg-star-gold/20 text-star-gold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {ERA_SHORT[id][lang]}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {eraData.shifts.map((shift) => (
              <Link
                key={`${previewEra}-${shift.id}`}
                to={`/planet/${shift.id}`}
                onClick={() => setEra(previewEra)}
                className="group overflow-hidden rounded-lg border border-white/10 bg-panel/80 transition-colors hover:border-holo-cyan/50"
              >
                <div className="relative aspect-16/9 w-full overflow-hidden bg-black">
                  <img
                    src={`/cards/${shift.id}.webp`}
                    alt={shift.name}
                    width={1200}
                    height={600}
                    loading="lazy"
                    decoding="async"
                    className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                      shift.tone === 'red' ? 'saturate-75 contrast-110' : ''
                    }`}
                  />
                  <span
                    className={`absolute left-3 top-3 rounded border px-2 py-0.5 font-hud text-[10px] tracking-wider backdrop-blur-xs ${
                      shift.tone === 'red'
                        ? 'border-sith-red/60 bg-sith-red/25 text-red-200'
                        : shift.tone === 'gold'
                          ? 'border-star-gold/50 bg-black/75 text-star-gold'
                          : 'border-holo-cyan/50 bg-black/75 text-holo-cyan'
                    }`}
                  >
                    {shift.status[lang]}
                  </span>
                </div>
                <div className="p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-base tracking-[0.12em] text-slate-100">
                      {shift.name}
                    </h3>
                    <span className="font-data text-[11px] text-slate-500 tabular-nums">{shift.coord}</span>
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-400">
                    {shift.note[lang]}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* BAND 3: Archive Rooms — Real Media Editorial Grid */}
      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <div className="mb-10 max-w-xl">
          <h2 className="font-display text-2xl font-bold tracking-[0.08em] text-slate-100 sm:text-3xl">
            {lang === 'tr' ? 'Arşivin odaları' : 'Rooms inside the archive'}
          </h2>
          <p className="mt-2.5 text-[14px] leading-relaxed text-slate-400">
            {lang === 'tr'
              ? '3B atlasın yanında teknik gemi paftaları, tarihsel savaş kronolojisi, gerçek ölçekli kıyaslama masası ve iki dilli Holocron kayıtları.'
              : 'Alongside the 3D atlas sit starship schematics, a battle chronology, a true-scale comparison desk, and a bilingual Holocron.'}
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-12">
          <Link
            to="/hangar"
            className="group relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-xl border border-white/10 bg-black md:col-span-7"
          >
            <img
              src="/ships/millennium-falcon.webp"
              alt=""
              width={800}
              height={450}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover opacity-75 transition-transform duration-500 group-hover:scale-105"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
            <div className="relative p-6">
              <div className="inline-flex items-center gap-1.5 font-hud text-[11px] tracking-wider text-holo-cyan">
                <HudIcon name="hangar" className="h-3.5 w-3.5" />
                <span>{lang === 'tr' ? 'Yıldız Gemisi Hangarı' : 'Starship Hangar'}</span>
              </div>
              <h3 className="mt-1.5 font-display text-xl font-semibold text-slate-100">
                {lang === 'tr' ? 'Teknik paftalar, bileşenler ve kokpit HUD' : 'Schematics, subsystems, and cockpit HUD'}
              </h3>
              <p className="mt-1 max-w-md text-[13px] text-slate-300">
                {lang === 'tr'
                  ? 'Millennium Falcon’dan Executor’a 10 ikonik gemiyi teknik çizim ve boyut ölçeğiyle inceleyin.'
                  : 'Inspect 10 iconic vessels from the Millennium Falcon to the Executor with schematics and scale bars.'}
              </p>
            </div>
          </Link>

          <Link
            to="/timeline"
            className="group relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-xl border border-white/10 bg-black md:col-span-5"
          >
            <img
              src="/battles/battle-of-yavin.webp"
              alt=""
              width={800}
              height={450}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover opacity-75 transition-transform duration-500 group-hover:scale-105"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
            <div className="relative p-6">
              <div className="inline-flex items-center gap-1.5 font-hud text-[11px] tracking-wider text-star-gold">
                <HudIcon name="timeline" className="h-3.5 w-3.5" />
                <span>25,000 BBY – 35 ABY</span>
              </div>
              <h3 className="mt-1.5 font-display text-xl font-semibold text-slate-100">
                {lang === 'tr' ? 'Galaktik Zaman Çizelgesi' : 'Galactic Chronology'}
              </h3>
              <p className="mt-1 text-[13px] text-slate-300">
                {lang === 'tr'
                  ? '15 büyük muharebe ve siyasi dönüm noktası tek kronolojik eksende.'
                  : '15 major battles and political turning points on one scrollable axis.'}
              </p>
            </div>
          </Link>

          <Link
            to="/compare"
            className="group flex flex-col justify-between rounded-xl border border-white/10 bg-panel/80 p-5 transition-colors hover:border-holo-cyan/50 md:col-span-4"
          >
            <HudIcon name="compare" className="h-5 w-5 text-holo-cyan" />
            <div className="mt-6">
              <h3 className="font-display text-base font-semibold text-slate-100">
                {lang === 'tr' ? 'Gerçek Ölçekli Kıyasla' : 'True-Scale Compare'}
              </h3>
              <p className="mt-1 text-[13px] text-slate-400">
                {lang === 'tr'
                  ? 'Dört canlı 3B dünyayı, yıldız sistemini veya gemiyi yan yana karşılaştırın.'
                  : 'Compare up to four live 3D globes, star systems, or starships side by side.'}
              </p>
            </div>
          </Link>

          <Link
            to="/force"
            className="group flex flex-col justify-between rounded-xl border border-white/10 bg-panel/80 p-5 transition-colors hover:border-holo-cyan/50 md:col-span-4"
          >
            <HudIcon name="force" className="h-5 w-5 text-star-gold" />
            <div className="mt-6">
              <h3 className="font-display text-base font-semibold text-slate-100">
                {lang === 'tr' ? 'Güç Külliyatı' : 'Force Lore'}
              </h3>
              <p className="mt-1 text-[13px] text-slate-400">
                {lang === 'tr'
                  ? 'Jedi ve Sith öğretileri, ışık-karanlık güç yetenekleri ve ustalık basamakları.'
                  : 'Jedi and Sith codes alongside sourced Force powers from apprentice to master.'}
              </p>
            </div>
          </Link>

          <Link
            to="/watch-guide"
            className="group flex flex-col justify-between rounded-xl border border-white/10 bg-panel/80 p-5 transition-colors hover:border-holo-cyan/50 md:col-span-4"
          >
            <HudIcon name="media" className="h-5 w-5 text-holo-cyan" />
            <div className="mt-6">
              <h3 className="font-display text-base font-semibold text-slate-100">
                {lang === 'tr' ? 'İzleme Rehberi' : 'Watch Guide'}
              </h3>
              <p className="mt-1 text-[13px] text-slate-400">
                {lang === 'tr'
                  ? 'Filmler, animasyonlar ve Klon Savaşları için kronolojik seyir sırası.'
                  : 'Live-action films, animation, and Clone Wars arcs in chronological order.'}
              </p>
            </div>
          </Link>
        </div>
      </section>

      {/* BAND 4: Featured Worlds Plate Index */}
      <section className="mx-auto max-w-6xl border-t border-white/8 px-5 pb-20 pt-16 sm:px-8">
        <div className="mb-6 flex items-baseline justify-between gap-4">
          <h2 className="font-display text-xl font-semibold tracking-[0.1em] text-slate-100">
            {t('featuredWorlds', lang)}
          </h2>
          <Link to="/holocron" className="font-hud text-[12px] text-holo-cyan hover:underline">
            {lang === 'tr' ? 'Tüm 88 dünyayı gör' : 'View all 88 worlds'}
          </Link>
        </div>

        {featuredError ? (
          <p className="rounded-lg border border-red-400/20 bg-red-950/20 px-4 py-3 font-hud text-xs text-red-300">
            {lang === 'tr' ? 'Öne çıkan dünyalar yüklenemedi.' : 'Failed to load featured worlds.'}
          </p>
        ) : featured === null ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURED.map((id) => (
              <div
                key={id}
                aria-hidden
                className="aspect-2/1 w-full animate-pulse rounded-lg border border-white/10 bg-white/5"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((body) => (
              <WorldCard key={body.id} body={body} lang={lang} />
            ))}
          </div>
        )}

        <footer className="mt-16 border-t border-white/8 pt-6 font-hud text-[11px] leading-relaxed text-slate-400">
          <p>{t('sources', lang)}</p>
          <p className="mt-1 max-w-2xl text-slate-500">{t('disclaimer', lang)}</p>
        </footer>
      </section>
    </div>
  )
}
