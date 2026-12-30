// Landing: the archive's front door. Load sequence is one orchestrated beat —
// crawl line, then a holo scan sweep that reveals the wordmark, then the CTAs.
// Featured world cards take their gradient straight from each planet's own
// render palette and are labelled with its canon Galactic Atlas grid
// reference, so the page is built from the archive's real material.

import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { CelestialBody } from '../types/lore'
import { L, loadAllPlanets } from '../lib/lore'
import { t } from '../lib/ui-strings'
import { useApp } from '../state/app'

const FEATURED = ['tatooine', 'coruscant', 'mustafar', 'hoth', 'kamino', 'exegol']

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
    let stars: { x: number; y: number; r: number; a: number; tw: number }[] = []

    const seed = () => {
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.round((w * h) / 5200)
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() < 0.86 ? 0.55 + Math.random() * 0.7 : 1.1 + Math.random() * 0.9,
        a: 0.25 + Math.random() * 0.6,
        tw: Math.random() < 0.3 ? 0.4 + Math.random() * 1.6 : 0,
      }))
    }
    seed()

    let raf = 0
    const start = performance.now()
    const draw = () => {
      const time = (performance.now() - start) / 1000
      ctx.clearRect(0, 0, w, h)
      for (const s of stars) {
        const alpha = s.tw ? s.a * (0.72 + 0.28 * Math.sin(time * s.tw + s.x)) : s.a
        ctx.fillStyle = `rgba(214, 230, 255, ${alpha})`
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

  return <canvas ref={ref} aria-hidden className="absolute inset-0 h-full w-full" />
}

function WorldCard({ body, lang }: { body: CelestialBody; lang: 'en' | 'tr' }) {
  return (
    <Link
      to={`/planet/${body.id}`}
      className="group relative block overflow-hidden rounded-lg border border-white/10 transition-colors hover:border-holo-cyan/50 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-holo-cyan"
    >
      <img
        src={`/cards/${body.id}.webp`}
        alt=""
        width={1200}
        height={600}
        loading="lazy"
        decoding="async"
        className="aspect-2/1 w-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
      <div className="flex items-baseline justify-between gap-2 bg-panel/90 px-3 py-2">
        <span className="font-display text-[13px] tracking-[0.18em] text-slate-100">
          {L(body.names, lang).toLocaleUpperCase(lang)}
        </span>
        <span className="font-hud text-[11px] tracking-[0.2em] text-holo-cyan/70">
          {body.coordinates ?? '—'}
        </span>
      </div>
    </Link>
  )
}

/** The film-style opening: a blue prologue line, then the yellow crawl that
 *  climbs into the distance. Perspective and tilt live on the wrappers; the
 *  keyframe only drives the vertical travel. Skippable by button or Escape,
 *  and never shown at all under reduced motion (the caller settles instead). */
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
  const [featured, setFeatured] = useState<CelestialBody[] | null>(null)
  const [featuredError, setFeaturedError] = useState(false)
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // 'crawl': film intro playing · 'wordmark': scan reveal · 'settled': done
  const [phase, setPhase] = useState<'crawl' | 'wordmark' | 'settled'>(
    reduced || hasSeenIntro() ? 'settled' : 'crawl',
  )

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

  // Warm the galaxy route (and its ~160 kB three.js chunk) during the idle
  // landing crawl, so entering the atlas is instant instead of a cold download.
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

  // the scan reveal runs once the crawl hands off; the crawl owns its own timing
  useEffect(() => {
    if (phase !== 'wordmark') return
    const id = window.setTimeout(() => setPhase('settled'), 1500)
    return () => window.clearTimeout(id)
  }, [phase])

  const finishCrawl = () => {
    markIntroSeen()
    setPhase('wordmark')
  }

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden bg-space">
      <section className="relative flex min-h-full flex-col items-center justify-center px-6 py-20">
        <Starfield still={reduced} />
        {/* subtle deep-space nebula glow + holographic observatory reticle */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 48% at 50% 46%, rgba(102,217,255,0.09) 0%, rgba(255,232,31,0.04) 38%, transparent 72%)',
          }}
        />
        <svg
          aria-hidden
          viewBox="0 0 600 600"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[min(86vw,580px)] w-[min(86vw,580px)] -translate-x-1/2 -translate-y-1/2 opacity-[0.14]"
        >
          <circle cx="300" cy="300" r="260" fill="none" stroke="#66D9FF" strokeWidth="0.7" strokeDasharray="4 8" />
          <circle cx="300" cy="300" r="196" fill="none" stroke="#66D9FF" strokeWidth="0.5" />
          <circle cx="300" cy="300" r="132" fill="none" stroke="#FFE81F" strokeWidth="0.5" strokeDasharray="2 10" />
          <line x1="300" y1="24" x2="300" y2="56" stroke="#66D9FF" strokeWidth="0.8" />
          <line x1="300" y1="544" x2="300" y2="576" stroke="#66D9FF" strokeWidth="0.8" />
          <line x1="24" y1="300" x2="56" y2="300" stroke="#66D9FF" strokeWidth="0.8" />
          <line x1="544" y1="300" x2="576" y2="300" stroke="#66D9FF" strokeWidth="0.8" />
        </svg>
        {/* faint Galactic Atlas grid — the archive's own coordinate vernacular */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.055]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #66D9FF 1px, transparent 1px), linear-gradient(to bottom, #66D9FF 1px, transparent 1px)',
            backgroundSize: '88px 88px',
            maskImage: 'radial-gradient(circle at 50% 45%, black 5%, transparent 72%)',
            WebkitMaskImage: 'radial-gradient(circle at 50% 45%, black 5%, transparent 72%)',
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute left-6 top-6 hidden font-data text-[10px] uppercase tracking-[0.28em] text-slate-500 sm:block"
        >
          SECTOR 00 // GALACTIC ATLAS
        </div>

        <div className="absolute right-6 top-6 z-50 flex items-center gap-2">
          {phase === 'settled' && !reduced && (
            <button
              type="button"
              onClick={() => setPhase('crawl')}
              className="rounded border border-white/10 bg-black/30 px-2.5 py-1 font-hud text-[11px] tracking-wider text-slate-400 transition-colors hover:border-holo-cyan/40 hover:text-holo-cyan"
            >
              ↺ {lang === 'tr' ? 'Girişi Tekrar Oynat' : 'Replay Intro'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setLang(lang === 'tr' ? 'en' : 'tr')}
            className="rounded border border-white/10 bg-black/30 px-2 py-1 font-hud text-[12px] font-semibold tracking-wider text-slate-300 transition-colors hover:text-holo-cyan"
          >
            {lang === 'tr' ? 'EN' : 'TR'}
          </button>
        </div>

        <div className="relative z-10 flex flex-col items-center text-center">
          <div
            className={`transition-all duration-700 ${
              phase === 'crawl' ? '-mt-10 opacity-0' : 'mt-6 opacity-100'
            }`}
          >
            <h1 className="relative font-display text-[clamp(2rem,8.5vw,4.6rem)] font-black leading-[0.95] tracking-[0.16em] text-star-gold drop-shadow-[0_0_28px_rgba(255,232,31,0.28)]">
              GALACTIC
              <br />
              ARCHIVES
              {/* holo scan sweep: one pass as the wordmark resolves */}
              {phase === 'wordmark' && (
                <span
                  aria-hidden
                  className="absolute inset-x-[-8%] top-0 h-full animate-scan"
                  style={{
                    background:
                      'linear-gradient(to bottom, transparent 0%, rgba(102,217,255,0.55) 48%, rgba(102,217,255,0.9) 50%, rgba(102,217,255,0.55) 52%, transparent 100%)',
                    mixBlendMode: 'screen',
                  }}
                />
              )}
            </h1>
            <p className="mt-4 font-hud text-[13px] uppercase tracking-[0.42em] text-slate-400">
              {t('tagline', lang)}
            </p>
            <p className="mt-2 font-hud text-[11px] tracking-[0.26em] text-holo-cyan/75">
              {lang === 'tr'
                ? '88 GÖK CİSMİ · 23 HİPERUZAY ROTASI · 15 MUHAREBE'
                : '88 CELESTIAL BODIES · 23 HYPERSPACE LANES · 15 BATTLES'}
            </p>
          </div>

          <div
            aria-hidden={phase !== 'settled'}
            className={`mt-10 flex flex-col gap-3 transition-opacity duration-700 sm:flex-row ${
              phase === 'settled' ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            <Link
              to="/galaxy"
              tabIndex={phase === 'settled' ? undefined : -1}
              className="rounded border border-star-gold/60 bg-star-gold/10 px-6 py-2.5 font-hud text-[14px] tracking-[0.28em] text-star-gold transition-colors hover:bg-star-gold/20 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-star-gold"
            >
              {t('exploreCta', lang)}
            </Link>
            <Link
              to="/holocron"
              tabIndex={phase === 'settled' ? undefined : -1}
              className="rounded border border-holo-cyan/40 bg-holo-cyan/5 px-6 py-2.5 font-hud text-[14px] tracking-[0.28em] text-holo-cyan transition-colors hover:bg-holo-cyan/15 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-holo-cyan"
            >
              {t('holocronCta', lang)}
            </Link>
          </div>
        </div>

        <div
          aria-hidden={phase !== 'settled'}
          className={`absolute bottom-8 font-hud text-[11px] uppercase tracking-[0.4em] text-slate-400 transition-opacity duration-700 ${
            phase === 'settled' ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          {t('scrollHint', lang)} ↓
        </div>
      </section>

      {phase === 'crawl' && (
        <OpeningCrawl lang={lang} onDone={finishCrawl} />
      )}

      <section className="mx-auto w-full max-w-5xl px-6 pb-20">
        <h2 className="mb-5 font-hud text-[12px] uppercase tracking-[0.4em] text-slate-400">
          {t('featuredWorlds', lang)}
        </h2>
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
        <p className="mt-14 max-w-2xl font-hud text-[11px] leading-relaxed text-slate-400">
          {t('disclaimer', lang)}
        </p>
      </section>
    </div>
  )
}
