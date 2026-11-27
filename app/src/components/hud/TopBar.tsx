import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import type { CelestialBody } from '../../types/lore'
import { useApp } from '../../state/app'
import { eras, L, loadAllBodies, regions } from '../../lib/lore'
import { sectionName } from '../../lib/sections'
import { ERA_SHORT, t } from '../../lib/ui-strings'
import { OPEN_PALETTE_EVENT } from '../CommandPaletteHost'
import SettingsMenu from '../SettingsMenu'
import { tours } from '../../lib/tours'
import { useFavorites, useRecents, useSavedTours } from '../../hooks/useCollections'
import { toggleSavedTour } from '../../lib/collections'
import { useFlyTo } from '../useFlyTo'
import { sfx } from '../../lib/audio'

// The five tool panels are only ever reached from the menu below, and the top
// bar rides along on every route — importing them eagerly put roughly a
// thousand lines of modal into the first paint of the galaxy map.
const AurebeshTranslator = lazy(() => import('../AurebeshTranslator'))
const HyperspaceSimulator = lazy(() => import('../HyperspaceSimulator'))
const LightsaberChamber = lazy(() => import('../LightsaberChamber'))
const TransmissionPlayer = lazy(() => import('../TransmissionPlayer'))
const GalacticIdGenerator = lazy(() => import('../GalacticIdGenerator'))
const SabaccTable = lazy(() => import('../SabaccTable'))
const BountyBoard = lazy(() => import('../BountyBoard'))
/**
 * Routes that read as archive sections rather than map controls. They live in
 * one menu because thirteen flat chips wrapped the header onto a second row,
 * which then covered the planet panel's own controls.
 */
/** the names come from the shared section table, so the menu and the tab title
 *  cannot drift apart */
const ARCHIVE_ROUTES = [
  {
    path: '/holocron',
    icon: '◈',
    blurb: { tr: 'Ansiklopedi: karakterler, gemiler, türler', en: 'Encyclopedia: characters, ships, species' },
  },
  {
    path: '/compare',
    icon: '⚖',
    blurb: { tr: 'Gezegenleri, sistemleri ve gemileri kıyasla', en: 'Compare worlds, systems, and ships' },
  },
  {
    path: '/timeline',
    icon: '📜',
    blurb: { tr: 'Kanon olayları sırasıyla', en: 'Canon events in order' },
  },
  {
    path: '/force',
    icon: '⚡',
    blurb: { tr: 'Güç yetenekleri ve yolları', en: 'Force powers and their paths' },
  },
  {
    path: '/watch-guide',
    icon: '🎬',
    blurb: { tr: 'Filmler ve diziler hangi sırayla', en: 'What to watch in which order' },
  },
  {
    path: '/hangar',
    icon: '🛸',
    blurb: { tr: 'Yıldız gemileri ve planları', en: 'Starships and their blueprints' },
  },
] as const

/** shared popover shell for the top-bar menus */
function Menu({
  label,
  children,
}: {
  label: string
  children: (close: () => void) => React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`rounded border px-2 py-0.5 text-[11px] tracking-wide transition-colors ${
          open
            ? 'border-holo-cyan/70 bg-holo-cyan/15 text-holo-cyan'
            : 'border-white/10 bg-black/30 text-slate-300 hover:border-holo-cyan/40 hover:text-holo-cyan'
        }`}
      >
        {label} ▾
      </button>
      {open && (
        <div className="absolute left-0 top-7 z-30 max-h-[62vh] w-60 overflow-y-auto rounded-lg border border-holo-cyan/20 bg-panel/95 p-2 backdrop-blur-md">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

/** worlds the visitor starred or has been to, empty sections omitted */
function CollectionsMenu() {
  const { lang } = useApp()
  const flyTo = useFlyTo()
  const favorites = useFavorites()
  const recents = useRecents()
  const [bodies, setBodies] = useState<CelestialBody[]>([])

  useEffect(() => {
    loadAllBodies().then(setBodies).catch(() => {})
  }, [])

  if (!favorites.length && !recents.length) return null
  const nameOf = (id: string) => {
    const body = bodies.find((p) => p.id === id)
    return body ? L(body.names, lang) : id
  }

  return (
    <Menu label={t('favorites', lang)}>
      {(close) => (
        <>
          {[
            { key: 'favorites' as const, ids: favorites },
            { key: 'recents' as const, ids: recents },
          ].map(
            (group) =>
              group.ids.length > 0 && (
                <div key={group.key} className="mb-1.5">
                  <div className="px-2 py-1 text-[9px] uppercase tracking-[0.25em] text-slate-400">
                    {t(group.key, lang)}
                  </div>
                  {group.ids.map((id) => (
                    <button
                      key={id}
                      onClick={() => {
                        close()
                        flyTo(`/planet/${id}`)
                      }}
                      className="block w-full rounded px-2 py-1 text-left text-[12px] text-slate-300 transition-colors hover:bg-white/5 hover:text-slate-100"
                    >
                      {nameOf(id)}
                    </button>
                  ))}
                </div>
              ),
          )}
        </>
      )}
    </Menu>
  )
}

/** narrated routes through the galaxy */
function ToursMenu() {
  const { lang } = useApp()
  const startTour = useApp((s) => s.startTour)
  const saved = useSavedTours()
  const savedToursList = tours.filter((tour) => saved.includes(tour.id))
  return (
    <Menu label={t('tours', lang)}>
      {(close) => (
        <>
          {savedToursList.length > 0 && (
            <div className="mb-2 border-b border-white/10 pb-2">
              <div className="px-2 py-1 text-[9px] uppercase tracking-[0.25em] text-star-gold/80">
                ★ {lang === 'tr' ? 'Kayıtlı Turlar' : 'Saved Tours'}
              </div>
              {savedToursList.map((tour) => (
                <button
                  key={`saved-${tour.id}`}
                  onClick={() => {
                    close()
                    startTour({ kind: 'authored', id: tour.id })
                  }}
                  className="block w-full rounded px-2 py-1 text-left text-[12px] text-slate-200 transition-colors hover:bg-white/5 hover:text-holo-cyan"
                >
                  {L(tour.names, lang)}
                </button>
              ))}
            </div>
          )}
          {tours.map((tour) => (
            <div key={tour.id} className="flex items-start gap-1 rounded transition-colors hover:bg-white/5">
              <button
                onClick={() => {
                  close()
                  startTour({ kind: 'authored', id: tour.id })
                }}
                className="min-w-0 flex-1 px-2 py-1.5 text-left"
              >
                <span className="block text-[12px] text-slate-200">{L(tour.names, lang)}</span>
                <span className="block text-[10.5px] leading-snug text-slate-400">
                  {L(tour.blurb, lang)}
                </span>
              </button>
              <button
                onClick={() => toggleSavedTour(tour.id)}
                aria-pressed={saved.includes(tour.id)}
                aria-label={t(saved.includes(tour.id) ? 'removeSavedTour' : 'saveTour', lang)}
                title={t(saved.includes(tour.id) ? 'removeSavedTour' : 'saveTour', lang)}
                className={`mt-1.5 px-2 text-[14px] leading-none transition-colors ${
                  saved.includes(tour.id) ? 'text-star-gold' : 'text-slate-400 hover:text-star-gold/80'
                }`}
              >
                {saved.includes(tour.id) ? '★' : '☆'}
              </button>
            </div>
          ))}
        </>
      )}
    </Menu>
  )
}

function PlanetsDropdown() {
  const { lang, legends } = useApp()
  const { id } = useParams()
  const jump = useFlyTo()
  const [open, setOpen] = useState(false)
  const [planets, setPlanets] = useState<CelestialBody[]>([])
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open || planets.length) return
    loadAllBodies().then(setPlanets).catch(() => {})
  }, [open, planets.length])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`rounded border px-2 py-0.5 text-[11px] tracking-wide transition-colors ${
          open
            ? 'border-holo-cyan/70 bg-holo-cyan/15 text-holo-cyan'
            : 'border-white/10 bg-black/30 text-slate-300 hover:border-holo-cyan/40 hover:text-holo-cyan'
        }`}
      >
        {t('planets', lang)} ▾
      </button>
      {open && (
        <div className="absolute left-0 top-7 z-30 max-h-[62vh] w-60 overflow-y-auto rounded-lg border border-holo-cyan/20 bg-panel/95 p-2 backdrop-blur-md">
          {regions.map((region) => {
            const members = planets.filter(
              (p) => p.region === region.id && (legends || p.continuity !== 'legends'),
            )
            if (!members.length) return null
            return (
              <div key={region.id} className="mb-1.5">
                <div className="px-2 py-1 text-[9px] uppercase tracking-[0.25em] text-slate-400">
                  {L(region.names, lang)}
                </div>
                {members.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setOpen(false)
                      jump(`/planet/${p.id}`)
                    }}
                    className={`block w-full rounded px-2 py-1 text-left text-[12px] transition-colors ${
                      id === p.id
                        ? 'bg-holo-cyan/15 text-holo-cyan'
                        : 'text-slate-300 hover:bg-white/5 hover:text-slate-100'
                    }`}
                  >
                    {L(p.names, lang)}
                  </button>
                ))}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function TopBar() {
  const { lang, setLang, era, setEra, legends, territory, setTerritory } = useApp()
  const jump = useFlyTo()
  const navigate = useNavigate()
  const location = useLocation()
  const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [translatorOpen, setTranslatorOpen] = useState(false)
  const [hyperspaceOpen, setHyperspaceOpen] = useState(false)
  const [lightsabersOpen, setLightsabersOpen] = useState(false)
  const [transmissionsOpen, setTransmissionsOpen] = useState(false)
  const [idGenOpen, setIdGenOpen] = useState(false)
  const [sabaccOpen, setSabaccOpen] = useState(false)
  const [bountiesOpen, setBountiesOpen] = useState(false)

  // the Old Republic era belongs to the Legends layer; hide it otherwise
  const shownEras = eras.filter((e) => e.id !== 'old-republic' || legends)

  const navItems = (
    <>
      <button
        onClick={() => {
          sfx.playHover()
          setMobileMenuOpen(false)
          jump('/galaxy')
        }}
        className={`rounded border px-2 py-0.5 text-[11px] tracking-wide transition-colors ${
          location.pathname === '/galaxy'
            ? 'border-holo-cyan/60 bg-holo-cyan/15 text-holo-cyan'
            : 'border-white/10 bg-black/30 text-slate-300 hover:border-holo-cyan/40 hover:text-holo-cyan'
        }`}
      >
        ◉ {t('galaxy', lang)}
      </button>
      <PlanetsDropdown />
      <CollectionsMenu />
      <ToursMenu />
      <Menu label={`📜 ${lang === 'tr' ? 'Arşiv' : 'Archive'}`}>
        {(close) =>
          ARCHIVE_ROUTES.map((entry) => (
            <button
              key={entry.path}
              onClick={() => {
                close()
                setMobileMenuOpen(false)
                sfx.playHover()
                navigate(entry.path)
              }}
              className="block w-full rounded px-2 py-1.5 text-left transition-colors hover:bg-white/5"
            >
              <span className="block text-[12px] text-slate-200">
                {entry.icon} {sectionName(entry.path, lang)}
              </span>
              <span className="block text-[10.5px] leading-snug text-slate-400">
                {entry.blurb[lang]}
              </span>
            </button>
          ))
        }
      </Menu>
      <Menu label={`🛠 ${lang === 'tr' ? 'Araçlar' : 'Tools'}`}>
        {(close) =>
          (
            [
              {
                icon: '🚀',
                label: { tr: 'Hiperuzay', en: 'Hyperspace' },
                blurb: { tr: 'Sıçrama süresi hesapla', en: 'Plot a jump and its duration' },
                open: () => setHyperspaceOpen(true),
                sound: () => sfx.playSelect(),
              },
              {
                icon: '⚔️',
                label: { tr: 'Işın Kılıçları', en: 'Lightsabers' },
                blurb: { tr: 'Kristal ve kabza odası', en: 'The crystal and hilt chamber' },
                open: () => setLightsabersOpen(true),
                sound: () => sfx.playSelect(),
              },
              {
                icon: '📻',
                label: { tr: 'Telsizler', en: 'Transmissions' },
                blurb: { tr: 'Kayıtlı galaktik yayınlar', en: 'Recorded galactic broadcasts' },
                open: () => setTransmissionsOpen(true),
                sound: () => sfx.playTransmission(),
              },
              {
                icon: '🔤',
                label: { tr: 'Aurebesh', en: 'Aurebesh' },
                blurb: { tr: 'Yazıyı Aurebesh’e çevir', en: 'Transliterate into Aurebesh' },
                open: () => setTranslatorOpen(true),
                sound: () => sfx.playSelect(),
              },
              {
                icon: '🪪',
                label: { tr: 'Holo-Kimlik', en: 'Holo-ID' },
                blurb: { tr: 'Kendine galaktik kimlik üret', en: 'Generate a galactic identity' },
                open: () => setIdGenOpen(true),
                sound: () => sfx.playSelect(),
              },
              {
                icon: '🎯',
                label: { tr: 'Ödül Panosu', en: 'Bounty Board' },
                blurb: { tr: 'Loncanın kanon sözleşmeleri', en: 'Canon contracts from the Guild' },
                open: () => setBountiesOpen(true),
                sound: () => sfx.playSelect(),
              },
              {
                icon: '🎴',
                label: { tr: 'Sabacc', en: 'Sabacc' },
                blurb: { tr: 'Krupiye droide karşı Corellian Spike', en: 'Corellian Spike against the dealer droid' },
                open: () => setSabaccOpen(true),
                sound: () => sfx.playSelect(),
              },
            ] as const
          ).map((tool) => (
            <button
              key={tool.icon}
              onClick={() => {
                close()
                setMobileMenuOpen(false)
                tool.sound()
                tool.open()
              }}
              className="block w-full rounded px-2 py-1.5 text-left transition-colors hover:bg-white/5"
            >
              <span className="block text-[12px] text-slate-200">
                {tool.icon} {tool.label[lang]}
              </span>
              <span className="block text-[10.5px] leading-snug text-slate-400">
                {tool.blurb[lang]}
              </span>
            </button>
          ))
        }
      </Menu>
      <button
        onClick={() => {
          sfx.playHover()
          setTerritory(!territory)
        }}
        className={`rounded border px-2 py-0.5 text-[11px] tracking-wide transition-colors ${
          territory
            ? 'border-holo-cyan/60 bg-holo-cyan/15 text-holo-cyan'
            : 'border-white/10 bg-black/30 text-slate-300 hover:border-holo-cyan/40 hover:text-holo-cyan'
        }`}
        title={lang === 'tr' ? 'Galaksi Nüfuz Haritası' : 'Territory Overlay'}
      >
        🗺️ {lang === 'tr' ? 'Nüfuz' : 'Territory'}
      </button>
      <button
        type="button"
        onClick={() => {
          sfx.playTransmission()
          setMobileMenuOpen(false)
          window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))
        }}
        aria-label={lang === 'tr' ? 'Hızlı Ara' : 'Quick Search'}
        className="group flex cursor-pointer items-center gap-2 rounded border border-white/15 bg-black/50 px-3 py-1 text-[11px] tracking-wide text-slate-300 transition-all hover:border-holo-cyan/60 hover:bg-black/70 hover:shadow-[0_0_12px_rgba(102,217,255,0.2)]"
      >
        <span className="text-holo-cyan/80 group-hover:text-holo-cyan">🔍</span>
        <span className="w-28 truncate text-left text-slate-400 group-hover:text-slate-200">
          {lang === 'tr' ? 'Hızlı Ara...' : 'Quick Search...'}
        </span>
        <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-hud text-[9px] uppercase tracking-wider text-slate-400 group-hover:text-holo-cyan">
          ⌘K
        </kbd>
      </button>
    </>
  )

  return (
    <header
      className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-3 sm:p-4 ${
        isTauri ? 'pl-20 pt-2' : ''
      }`}
    >
      <Suspense fallback={null}>
        {translatorOpen && <AurebeshTranslator onClose={() => setTranslatorOpen(false)} />}
        {hyperspaceOpen && <HyperspaceSimulator onClose={() => setHyperspaceOpen(false)} />}
        {lightsabersOpen && <LightsaberChamber onClose={() => setLightsabersOpen(false)} />}
        {transmissionsOpen && <TransmissionPlayer onClose={() => setTransmissionsOpen(false)} />}
        {idGenOpen && <GalacticIdGenerator onClose={() => setIdGenOpen(false)} />}
        {sabaccOpen && <SabaccTable onClose={() => setSabaccOpen(false)} />}
        {bountiesOpen && (
          <BountyBoard onClose={() => setBountiesOpen(false)} onGo={(id) => jump(`/planet/${id}`)} />
        )}
      </Suspense>

      <div className="pointer-events-auto flex items-center gap-2 md:block">
        <button
          onClick={() => {
            sfx.playHover()
            navigate('/galaxy')
          }}
          className="font-display text-base font-bold tracking-[0.28em] text-star-gold drop-shadow-[0_0_12px_rgba(255,232,31,0.35)] sm:text-lg sm:tracking-[0.35em]"
        >
          {t('brand', lang)}
        </button>
        <nav className="mt-2 hidden flex-wrap gap-1 md:flex">{navItems}</nav>
      </div>

      <div className="pointer-events-auto flex items-center justify-end gap-1.5 sm:gap-2">
        <div className="hidden max-w-full shrink overflow-x-auto rounded border border-white/10 bg-black/30 p-0.5 sm:flex">
          {shownEras.map((e) => (
            <button
              key={e.id}
              title={`${L(e.names, lang)} · ${e.range}`}
              onClick={() => {
                sfx.playHover()
                setEra(e.id)
              }}
              className={`shrink-0 whitespace-nowrap rounded px-2 py-0.5 text-[11px] transition-colors ${
                era === e.id ? 'bg-star-gold/20 text-star-gold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {ERA_SHORT[e.id][lang]}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            sfx.playTransmission()
            window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))
          }}
          aria-label={lang === 'tr' ? 'Hızlı Ara' : 'Quick Search'}
          className="rounded border border-white/15 bg-black/40 px-2 py-0.5 text-[11px] text-slate-300 hover:border-holo-cyan/50 hover:text-holo-cyan md:hidden"
        >
          🔍
        </button>
        <SettingsMenu />
        <button
          onClick={() => {
            sfx.playHover()
            setLang(lang === 'tr' ? 'en' : 'tr')
          }}
          className="rounded border border-white/10 bg-black/30 px-2 py-0.5 text-[11px] font-semibold tracking-wider text-slate-200 hover:text-holo-cyan"
        >
          {lang === 'tr' ? 'EN' : 'TR'}
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-expanded={mobileMenuOpen}
          aria-label={lang === 'tr' ? 'Menü' : 'Menu'}
          className="rounded border border-white/15 bg-black/40 px-2 py-0.5 text-[12px] text-slate-200 hover:border-holo-cyan/50 hover:text-holo-cyan md:hidden"
        >
          {mobileMenuOpen ? '✕' : '☰'}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="pointer-events-auto mt-1 flex w-full flex-col gap-2 rounded-lg border border-holo-cyan/25 bg-panel/95 p-3 backdrop-blur-md md:hidden">
          <div className="flex flex-wrap gap-1 sm:hidden">
            {shownEras.map((e) => (
              <button
                key={`mob-${e.id}`}
                onClick={() => {
                  sfx.playHover()
                  setEra(e.id)
                }}
                className={`rounded px-2 py-0.5 text-[11px] transition-colors ${
                  era === e.id ? 'bg-star-gold/20 text-star-gold' : 'bg-black/40 text-slate-400'
                }`}
              >
                {ERA_SHORT[e.id][lang]}
              </button>
            ))}
          </div>
          <nav className="flex flex-wrap gap-1.5">{navItems}</nav>
        </div>
      )}
    </header>
  )
}
