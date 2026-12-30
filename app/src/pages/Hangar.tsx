// Starship Hangar — full-featured hangar page with blueprint viewer,
// era/faction filters, and scale comparison bar.

import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import TopBar from '../components/hud/TopBar'
import ShipBlueprint from '../components/ShipBlueprint'
import { useApp } from '../state/app'
import { appearanceTitle, factionById, L } from '../lib/lore'
import SourceLink from '../components/SourceLink'
import starshipsData from '../data/starships.json'
import type { Starship } from '../types/lore'
import StarshipClassIcon from '../components/StarshipClassIcon'
import StarshipModal from '../components/StarshipModal'
import CockpitHUDModal from '../components/CockpitHUDModal'
import HudIcon from '../components/HudIcon'

type LangKey = 'en' | 'tr'

const ships = starshipsData as Starship[]

const ERA_LABEL: Record<string, { en: string; tr: string }> = {
  'clone-wars': { en: 'Clone Wars', tr: 'Klon Savaşları' },
  empire: { en: 'Galactic Empire', tr: 'Galaktik İmparatorluk' },
  'new-republic': { en: 'New Republic', tr: 'Yeni Cumhuriyet' },
}

// Maximum ship length for scale bar (the Executor at 19,000m)
const MAX_LENGTH = 19000

export default function Hangar() {
  const lang = useApp((s) => s.lang) as LangKey
  const era = useApp((s) => s.era)
  const [searchParams, setSearchParams] = useSearchParams()
  const [eraFilter, setEraFilter] = useState<string>('all')
  const requestedShipId = searchParams.get('ship')
  const [selectedShip, setSelectedShip] = useState<Starship>(
    () => ships.find((s) => s.id === requestedShipId) ?? ships[0],
  )
  const [blueprintOpen, setBlueprintOpen] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [cockpitOpen, setCockpitOpen] = useState(false)

  const filtered = useMemo(() => {
    if (eraFilter === 'all') return ships
    return ships.filter((s) => s.affiliationsByEra && eraFilter in s.affiliationsByEra)
  }, [eraFilter])

  const activeShip = useMemo(() => {
    if (requestedShipId) {
      const fromParam = filtered.find((s) => s.id === requestedShipId)
      if (fromParam) return fromParam
    }
    return filtered.find((s) => s.id === selectedShip.id) ?? filtered[0] ?? null
  }, [filtered, selectedShip.id, requestedShipId])

  const chooseShip = (ship: Starship) => {
    setSelectedShip(ship)
    setBlueprintOpen(false)
    if (searchParams.has('ship')) {
      setSearchParams({}, { replace: true })
    }
  }

  const faction = activeShip ? factionById(activeShip.affiliationsByEra?.[era]) : null

  return (
    <div className="relative h-full w-full overflow-y-auto overflow-x-hidden bg-space pb-24">
      <TopBar />

      <main className="mx-auto max-w-6xl px-4 pt-24">
        {/* Header */}
        <div className="mb-6">
          <h1 className="flex items-center gap-3 font-display text-2xl tracking-[0.25em] text-slate-100">
            <HudIcon name="hangar" className="h-6 w-6 text-holo-cyan" />
            <span>{lang === 'tr' ? 'YILDIZ GEMİSİ HANGARI' : 'STARSHIP HANGAR'}</span>
          </h1>
          <p className="mt-1 font-hud text-xs text-slate-400">
            {lang === 'tr'
              ? 'Teknik Şemalar, Bileşen Analizleri ve Boyut Karşılaştırmaları'
              : 'Technical Schematics, Component Analysis & Scale Comparisons'}
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          {/* Sidebar: ship list + era filter */}
          <div>
            {/* Era filter */}
            <div
              role="group"
              aria-label={lang === 'tr' ? 'Döneme göre süz' : 'Filter by era'}
              className="mb-3 flex flex-wrap gap-1 rounded border border-white/10 bg-black/40 p-0.5"
            >
              {['all', 'clone-wars', 'empire', 'new-republic'].map((e) => (
                <button
                  type="button"
                  key={e}
                  onClick={() => setEraFilter(e)}
                  aria-pressed={eraFilter === e}
                  className={`rounded px-2 py-1 font-hud text-[9px] uppercase tracking-wider transition-all ${
                    eraFilter === e
                      ? 'bg-star-gold/20 text-star-gold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {e === 'all' ? (lang === 'tr' ? 'Hepsi' : 'All') : ERA_LABEL[e][lang]}
                </button>
              ))}
            </div>

            {/* Ship list */}
            <div
              role="listbox"
              aria-label={lang === 'tr' ? 'Yıldız gemileri' : 'Starships'}
              className="space-y-1.5 max-h-[calc(100vh-280px)] overflow-y-auto pr-1"
            >
              {filtered.length === 0 ? (
                <p className="rounded border border-white/10 bg-black/30 px-3 py-6 text-center font-hud text-[11px] text-slate-400">
                  {lang === 'tr' ? 'Bu dönemde gemi yok.' : 'No ships match this era.'}
                </p>
              ) : (
                filtered.map((ship) => {
                  const shipFaction = factionById(ship.affiliationsByEra?.[era])
                  return (
                    <button
                      type="button"
                      key={ship.id}
                      role="option"
                      aria-selected={activeShip?.id === ship.id}
                      onClick={() => chooseShip(ship)}
                      className={`block w-full rounded border px-3 py-2.5 text-left transition-all ${
                        activeShip?.id === ship.id
                          ? 'border-holo-cyan/50 bg-holo-cyan/10'
                          : 'border-white/8 bg-black/30 hover:border-white/15'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-display text-[12px] tracking-wide text-slate-100">
                          <StarshipClassIcon starshipClass={ship.starshipClass?.en} className="h-3.5 w-3.5 text-holo-cyan shrink-0" />
                          <span>{L(ship.names, lang)}</span>
                        </span>
                        {shipFaction && (
                          <span
                            title={L(shipFaction.names, lang)}
                            aria-label={L(shipFaction.names, lang)}
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ background: shipFaction.color }}
                          />
                        )}
                      </div>
                      <div className="mt-0.5 font-hud text-[9px] text-slate-400 tabular-nums">
                        {ship.model} · {ship.lengthMeters}m
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </div>

          {/* Main panel: selected ship */}
          <div>
            {!activeShip ? (
              <div className="rounded-xl border border-white/10 bg-panel/60 p-8 text-center">
                <p className="font-hud text-xs text-slate-400">
                  {lang === 'tr' ? 'Seçili filtrede gösterilecek gemi yok.' : 'No starship matches the active filter.'}
                </p>
                <button
                  type="button"
                  onClick={() => setEraFilter('all')}
                  className="mt-3 rounded border border-holo-cyan/40 px-3 py-1 font-hud text-[11px] uppercase tracking-wider text-holo-cyan hover:bg-holo-cyan/10"
                >
                  {lang === 'tr' ? 'Tüm Dönemleri Göster' : 'Show All Eras'}
                </button>
              </div>
            ) : (
            <>
            {/* Ship header */}
            <div className="rounded-xl border border-white/10 bg-panel/60 p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl tracking-[0.15em] text-slate-100">
                    {L(activeShip.names, lang)}
                  </h2>
                  <div className="mt-1 font-hud text-xs text-slate-400">{activeShip.model}</div>
                  {faction && (
                    <div className="mt-2 inline-flex items-center gap-2 rounded border border-white/10 bg-black/30 px-2.5 py-1 text-[11px]">
                      <span
                        title={L(faction.names, lang)}
                        aria-hidden
                        className="h-2 w-2 rounded-full"
                        style={{ background: faction.color }}
                      />
                      <span className="text-slate-300">{L(faction.names, lang)}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCockpitOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded border border-emerald-500/60 bg-emerald-500/15 px-3 py-1.5 font-hud text-[10px] uppercase tracking-wider text-emerald-400 transition-all hover:bg-emerald-500/25 hover:shadow-[0_0_12px_rgba(16,185,129,0.4)]"
                  >
                    <HudIcon name="bounty" className="h-3.5 w-3.5" />
                    <span>{lang === 'tr' ? 'Uçuş Kokpiti & HUD' : 'Cockpit HUD Mode'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(true)
                    }}
                    className="inline-flex items-center gap-1.5 rounded border border-holo-cyan/60 bg-holo-cyan/15 px-3 py-1.5 font-hud text-[10px] uppercase tracking-wider text-holo-cyan transition-all hover:bg-holo-cyan/25 hover:shadow-[0_0_12px_rgba(0,240,255,0.4)]"
                  >
                    <HudIcon name="camera" className="h-3.5 w-3.5" />
                    <span>{lang === 'tr' ? 'Teknik Dosya & Fotoğraf' : 'Technical Dossier & Photo'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setBlueprintOpen(!blueprintOpen)}
                    className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 font-hud text-[10px] uppercase tracking-wider transition-all ${
                      blueprintOpen
                        ? 'border-holo-cyan/60 bg-holo-cyan/20 text-holo-cyan'
                        : 'border-white/20 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <HudIcon name="blueprint" className="h-3.5 w-3.5" />
                    <span>
                      {blueprintOpen
                        ? (lang === 'tr' ? 'Şemayı Kapat' : 'Close Blueprint')
                        : (lang === 'tr' ? 'Şema Görüntüle' : 'View Blueprint')}
                    </span>
                  </button>
                </div>
              </div>

              {/* Blueprint */}
              {blueprintOpen && (
                <div className="mt-4">
                  <ShipBlueprint
                    shipId={activeShip.id}
                    lang={lang}
                    lengthMeters={activeShip.lengthMeters}
                    model={activeShip.model}
                  />
                </div>
              )}

              {/* Ship photo visual showcase */}
              <button
                type="button"
                aria-label={`${L(activeShip.names, lang)} — ${lang === 'tr' ? 'Teknik dosyayı aç' : 'Open technical dossier'}`}
                className="group relative mt-4 block aspect-16/9 w-full max-h-[280px] cursor-pointer overflow-hidden rounded-xl border border-white/10 bg-black/70 text-left shadow-inner transition-all hover:border-holo-cyan/40 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-holo-cyan"
                onClick={() => setModalOpen(true)}
              >
                <img
                  src={`/ships/${activeShip.id}.webp`}
                  alt={L(activeShip.names, lang)}
                  width={800}
                  height={450}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                <div className="absolute bottom-3 left-3 flex items-center gap-2">
                  <span className="rounded border border-holo-cyan/30 bg-black/70 px-2 py-0.5 font-hud text-[10px] text-holo-cyan backdrop-blur-xs">
                    {activeShip.model}
                  </span>
                  <span className="rounded border border-white/10 bg-black/70 px-2 py-0.5 font-hud text-[10px] text-slate-300 tabular-nums backdrop-blur-xs">
                    {activeShip.lengthMeters}m
                  </span>
                </div>
                <div className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded border border-holo-cyan/40 bg-holo-cyan/20 px-2.5 py-1 font-hud text-[10px] uppercase tracking-wider text-holo-cyan backdrop-blur-xs">
                  <HudIcon name="expand" className="h-3 w-3" />
                  <span>{lang === 'tr' ? 'Büyüt & İncele' : 'Enlarge & Inspect'}</span>
                </div>
              </button>

              {/* Description */}
              <p className="mt-4 text-[13px] leading-relaxed text-slate-300">
                {L(activeShip.desc, lang)}
              </p>

              {/* Stats grid */}
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  {
                    label: { en: 'Length', tr: 'Uzunluk' },
                    value: `${activeShip.lengthMeters?.toLocaleString()}m`,
                  },
                  {
                    label: { en: 'Max Speed', tr: 'Azami Hız' },
                    value: activeShip.maxSpeed,
                  },
                  {
                    label: { en: 'Hyperdrive', tr: 'Hipersürücü' },
                    value: activeShip.hyperdriveRating,
                  },
                  {
                    label: { en: 'Crew', tr: 'Mürettebat' },
                    value: activeShip.crew,
                  },
                  {
                    label: { en: 'Passengers', tr: 'Yolcu' },
                    value: activeShip.passengers,
                  },
                  {
                    label: { en: 'Notable Pilots', tr: 'Önemli Pilotlar' },
                    value: activeShip.notablePilots ? L(activeShip.notablePilots, lang) : undefined,
                  },
                  {
                    label: { en: 'Manufacturer', tr: 'Üretici' },
                    value: L(activeShip.manufacturer, lang),
                  },
                  {
                    label: { en: 'Ship Class', tr: 'Gemi Sınıfı' },
                    value: L(activeShip.starshipClass, lang),
                  },
                  {
                    label: { en: 'Cargo Capacity', tr: 'Kargo Kapasitesi' },
                    value: activeShip.cargoCapacity,
                  },
                ].map((stat) => (
                  <div key={stat.label.en} className="rounded-lg border border-white/8 bg-black/30 p-3">
                    <div className="font-hud text-[9px] uppercase tracking-wider text-slate-400">
                      {stat.label[lang]}
                    </div>
                    <div className="mt-1 font-hud text-[12px] text-slate-200 tabular-nums">{stat.value ?? '—'}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Scale comparison bar */}
            <div className="mt-4 rounded-xl border border-white/10 bg-panel/50 p-4">
              <div className="mb-3 flex items-center gap-2 font-hud text-[10px] uppercase tracking-[0.3em] text-slate-400">
                <HudIcon name="ruler" className="h-3.5 w-3.5 text-holo-cyan/70" />
                <span>{lang === 'tr' ? 'BOYUT KARŞILAŞTIRMASI' : 'SCALE COMPARISON'}</span>
              </div>
              <div className="space-y-2">
                {[...ships]
                  .sort((a, b) => (b.lengthMeters ?? 0) - (a.lengthMeters ?? 0))
                  .slice(0, 8)
                  .map((ship) => {
                    const pct = ((ship.lengthMeters ?? 1) / MAX_LENGTH) * 100
                    const isSelected = ship.id === activeShip.id
                    return (
                      <div key={ship.id} className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => chooseShip(ship)}
                          className={`w-36 shrink-0 truncate text-right font-hud text-[10px] transition-colors ${
                            isSelected ? 'text-holo-cyan' : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {L(ship.names, lang)}
                        </button>
                        <div className="flex-1 rounded-full bg-white/5 h-2">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.max(pct, 0.5)}%`,
                              background: isSelected ? '#66D9FF' : '#334155',
                              boxShadow: isSelected ? '0 0 8px rgba(102,217,255,0.5)' : 'none',
                            }}
                          />
                        </div>
                        <span className="w-16 shrink-0 font-hud text-[9px] text-slate-400 tabular-nums">
                          {ship.lengthMeters?.toLocaleString()}m
                        </span>
                      </div>
                    )
                  })}
              </div>
            </div>

            {/* Appearances */}
            {activeShip.appearances?.length > 0 && (
              <div className="mt-4 rounded-xl border border-white/10 bg-panel/50 p-4">
                <div className="mb-2 font-hud text-[10px] uppercase tracking-[0.3em] text-slate-400">
                  {lang === 'tr' ? 'Göründüğü Yapımlar' : 'Appearances'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeShip.appearances.map((mid) => (
                    <span
                      key={mid}
                      className="rounded border border-white/10 bg-black/40 px-2 py-0.5 font-hud text-[10px] text-slate-300"
                    >
                      {appearanceTitle(mid, lang)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <SourceLink source={activeShip.source} className="mt-4" />
            </>
            )}
          </div>
        </div>
      </main>

      {modalOpen && activeShip && (
        <StarshipModal
          starship={activeShip}
          onClose={() => setModalOpen(false)}
          lang={lang}
        />
      )}

      {cockpitOpen && activeShip && (
        <CockpitHUDModal
          starship={activeShip}
          onClose={() => setCockpitOpen(false)}
          lang={lang}
        />
      )}
    </div>
  )
}
