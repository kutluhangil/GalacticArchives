// Holocron index: every world and figure in the archive as one searchable
// grid. Search runs over both languages at once through Fuse, so a Turkish
// speaker can still find "Ölüm Yıldızı" by typing "death star".

import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import Fuse from 'fuse.js'
import type { ArsenalItem, Battle, BestiaryCreature, CelestialBody, Character, Droid, Organization, Species, Starship } from '../types/lore'
import {
  L,
  loadAllPlanets,
  loadArsenal,
  loadBattles,
  loadBestiary,
  loadCharacters,
  loadDroids,
  loadOrganizations,
  loadSpecies,
  loadStarships,
  media,
  regions,
  sectorShort,
  sectorsIn,
  stations,
} from '../lib/lore'
import { t } from '../lib/ui-strings'
import { useApp } from '../state/app'
import HoloPortrait from '../components/HoloPortrait'
import HolocronChrome from '../components/HolocronChrome'
import HolocronQuiz from '../components/HolocronQuiz'
import StarshipClassIcon from '../components/StarshipClassIcon'
import StarshipModal from '../components/StarshipModal'
import SpeciesModal from '../components/SpeciesModal'
import DroidModal from '../components/DroidModal'
import ArsenalModal from '../components/ArsenalModal'
import BestiaryModal from '../components/BestiaryModal'
import OrganizationModal from '../components/OrganizationModal'
import HudIcon from '../components/HudIcon'
import HudSelect from '../components/HudSelect'
import { useRovingFocus } from '../hooks/useRovingFocus'
import { sfx } from '../lib/audio'

type Entry =
  | { kind: 'body'; id: string; body: CelestialBody }
  | { kind: 'character'; id: string; character: Character }
  | { kind: 'starship'; id: string; starship: Starship }
  | { kind: 'battle'; id: string; battle: Battle }
  | { kind: 'species'; id: string; species: Species }
  | { kind: 'droid'; id: string; droid: Droid }
  | { kind: 'arsenal'; id: string; item: ArsenalItem }
  | { kind: 'bestiary'; id: string; creature: BestiaryCreature }
  | { kind: 'organization'; id: string; org: Organization }

function bodyEntries(bodies: CelestialBody[]): Entry[] {
  return bodies.map((body) => ({ kind: 'body', id: body.id, body }))
}

/** the sector option for worlds canon places in no sector at all. A colon
 *  keeps it clear of every real sector name. */
const UNPLACED = 'unplaced:no-sector'

const DANGER_LABELS: Record<string, { tr: string; en: string }> = {
  lethal: { tr: 'Ölümcül', en: 'Lethal' },
  extreme: { tr: 'Aşırı Tehlike', en: 'Extreme' },
  high: { tr: 'Yüksek', en: 'High' },
  moderate: { tr: 'Orta', en: 'Moderate' },
  low: { tr: 'Düşük', en: 'Low' },
}

const DROID_CLASS_SHORT: Record<string, { tr: string; en: string }> = {
  'class-1': { tr: 'Sınıf I', en: 'Class I' },
  'class-2': { tr: 'Sınıf II', en: 'Class II' },
  'class-3': { tr: 'Sınıf III', en: 'Class III' },
  'class-4': { tr: 'Sınıf IV', en: 'Class IV' },
  'class-5': { tr: 'Sınıf V', en: 'Class V' },
}

export default function Holocron() {
  const lang = useApp((s) => s.lang)
  const legends = useApp((s) => s.legends)
  const [searchParams, setSearchParams] = useSearchParams()
  const [bodies, setBodies] = useState<CelestialBody[]>([])
  const [characters, setCharacters] = useState<Character[]>([])
  const [starships, setStarships] = useState<Starship[]>([])
  const [battles, setBattles] = useState<Battle[]>([])
  const [speciesList, setSpeciesList] = useState<Species[]>([])
  const [droids, setDroids] = useState<Droid[]>([])
  const [arsenalList, setArsenalList] = useState<ArsenalItem[]>([])
  const [bestiaryList, setBestiaryList] = useState<BestiaryCreature[]>([])
  const [orgList, setOrgList] = useState<Organization[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [selectedStarship, setSelectedStarship] = useState<Starship | null>(null)
  const [selectedSpecies, setSelectedSpecies] = useState<Species | null>(null)
  const [selectedDroid, setSelectedDroid] = useState<Droid | null>(null)
  const [selectedArsenalItem, setSelectedArsenalItem] = useState<ArsenalItem | null>(null)
  const [selectedCreature, setSelectedCreature] = useState<BestiaryCreature | null>(null)
  const [selectedOrg, setSelectedOrg] = useState<Organization | null>(null)
  const [droidClassFilter, setDroidClassFilter] = useState<string>('')
  const [arsenalCategoryFilter, setArsenalCategoryFilter] = useState<string>('')
  const [threatFilter, setThreatFilter] = useState<string>('')
  const [orgTypeFilter, setOrgTypeFilter] = useState<string>('')
  const query = searchParams.get('q') ?? ''
  const region = searchParams.get('region') ?? ''
  const sector = searchParams.get('sector') ?? ''
  const mediaId = searchParams.get('media') ?? ''
  const setFilterParam = (key: 'q' | 'region' | 'sector' | 'media', val: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (val) next.set(key, val)
      else next.delete(key)
      return next
    }, { replace: true })
  }
  const setQuery = (val: string) => setFilterParam('q', val)
  const setRegion = (val: string) => setFilterParam('region', val)
  const setSector = (val: string) => setFilterParam('sector', val)
  const setMediaId = (val: string) => setFilterParam('media', val)
  const [quizOpen, setQuizOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      loadAllPlanets().then((planets) => {
        const moons = planets.flatMap((p) => p.moonsDetail ?? [])
        return [...planets, ...moons, ...stations]
      }),
      loadCharacters(),
      loadStarships(),
      loadBattles(),
      loadSpecies(),
      loadDroids(),
      loadArsenal(),
      loadBestiary(),
      loadOrganizations(),
    ])
      .then(([allBodies, chars, ships, bat, spec, dr, ars, best, orgs]) => {
        if (cancelled) return
        setBodies(allBodies)
        setCharacters(chars)
        setStarships(ships)
        setBattles(bat)
        setSpeciesList(spec)
        setDroids(dr)
        setArsenalList(ars)
        setBestiaryList(best)
        setOrgList(orgs)
        setLoading(false)
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(true)
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const visibleBodies = useMemo(
    () => bodies.filter((b) => legends || b.continuity !== 'legends'),
    [bodies, legends],
  )

  const entries = useMemo<Entry[]>(
    () => [
      ...bodyEntries(visibleBodies),
      ...characters.map((character) => ({ kind: 'character' as const, id: character.id, character })),
      ...starships.map((starship) => ({ kind: 'starship' as const, id: starship.id, starship })),
      ...battles.map((battle) => ({ kind: 'battle' as const, id: battle.id, battle })),
      ...speciesList.map((species) => ({ kind: 'species' as const, id: species.id, species })),
      ...droids.map((droid) => ({ kind: 'droid' as const, id: droid.id, droid })),
      ...arsenalList.map((item) => ({ kind: 'arsenal' as const, id: item.id, item })),
      ...bestiaryList.map((creature) => ({ kind: 'bestiary' as const, id: creature.id, creature })),
      ...orgList.map((org) => ({ kind: 'organization' as const, id: org.id, org })),
    ],
    [visibleBodies, characters, starships, battles, speciesList, droids, arsenalList, bestiaryList, orgList],
  )

  const fuse = useMemo(
    () =>
      new Fuse(entries, {
        threshold: 0.34,
        ignoreLocation: true,
        keys: [
          { name: 'body.names.en', weight: 3 },
          { name: 'body.names.tr', weight: 3 },
          { name: 'character.names.en', weight: 3 },
          { name: 'character.names.tr', weight: 3 },
          { name: 'starship.names.en', weight: 3 },
          { name: 'starship.names.tr', weight: 3 },
          { name: 'battle.names.en', weight: 3 },
          { name: 'battle.names.tr', weight: 3 },
          { name: 'species.names.en', weight: 3 },
          { name: 'species.names.tr', weight: 3 },
          { name: 'droid.names.en', weight: 3 },
          { name: 'droid.names.tr', weight: 3 },
          { name: 'droid.model', weight: 2 },
          { name: 'item.names.en', weight: 3 },
          { name: 'item.names.tr', weight: 3 },
          { name: 'item.categoryName.en', weight: 2 },
          { name: 'creature.names.en', weight: 3 },
          { name: 'creature.names.tr', weight: 3 },
          { name: 'creature.classification.en', weight: 2 },
          { name: 'creature.homeworld.en', weight: 2 },
          { name: 'org.names.en', weight: 3 },
          { name: 'org.names.tr', weight: 3 },
          { name: 'org.typeName.en', weight: 2 },
          { name: 'org.headquarters.en', weight: 2 },
        ],
      }),
    [entries],
  )

  // Canon states no sector borders, so the sector is an axis rather than a map
  // layer: the worlds the archive holds name 60 of them, listed with their
  // counts, plus the worlds canon leaves unplaced.
  const sectors = useMemo(() => sectorsIn(visibleBodies), [visibleBodies])
  const unplacedCount = useMemo(() => visibleBodies.filter((b) => !b.sector).length, [visibleBodies])

  const results = useMemo(() => {
    const base = query.trim() ? fuse.search(query.trim()).map((r) => r.item) : entries
    return base.filter((entry) => {
      if (region) {
        const entryRegion = entry.kind === 'body' ? entry.body.region : undefined
        if (entryRegion !== region) return false
      }
      if (sector) {
        if (entry.kind !== 'body') return false
        if (sector === UNPLACED) {
          if (entry.body.sector) return false
        } else if (entry.body.sector !== sector) return false
      }
      if (mediaId) {
        const appearances =
          entry.kind === 'body'
            ? entry.body.appearances
            : entry.kind === 'character'
              ? entry.character.appearances
              : entry.kind === 'starship'
                ? entry.starship.appearances
                : entry.kind === 'species'
                  ? entry.species.appearances
                  : entry.kind === 'droid'
                    ? entry.droid.appearances
                    : entry.kind === 'arsenal'
                      ? entry.item.appearances
                      : entry.kind === 'bestiary'
                        ? entry.creature.appearances
                        : entry.kind === 'organization'
                          ? entry.org.appearances
                          : entry.battle.appearances
        if (!appearances.includes(mediaId)) return false
      }
      return true
    })
  }, [query, region, sector, mediaId, fuse, entries])

  // the two card grids are the only tabbable runs on the page, and unfiltered
  // they hold every world and every figure in the archive
  const { ref: worldGridRef, onKeyDown: onWorldGridKey } = useRovingFocus<HTMLDivElement>('grid')
  const { ref: figureGridRef, onKeyDown: onFigureGridKey } =
    useRovingFocus<HTMLDivElement>('grid')

  const worlds = results.filter((e): e is Extract<Entry, { kind: 'body' }> => e.kind === 'body')
  const figures = results.filter((e): e is Extract<Entry, { kind: 'character' }> => e.kind === 'character')
  const ships = results.filter((e): e is Extract<Entry, { kind: 'starship' }> => e.kind === 'starship')
  const conflictList = results.filter((e): e is Extract<Entry, { kind: 'battle' }> => e.kind === 'battle')
  const speciesEntries = results.filter((e): e is Extract<Entry, { kind: 'species' }> => e.kind === 'species')
  const baseDroidEntries = results.filter((e): e is Extract<Entry, { kind: 'droid' }> => e.kind === 'droid')
  const droidEntries = baseDroidEntries.filter(
    (e) => !droidClassFilter || e.droid.droidClass === droidClassFilter,
  )
  const baseArsenalEntries = results.filter((e): e is Extract<Entry, { kind: 'arsenal' }> => e.kind === 'arsenal')
  const arsenalEntries = baseArsenalEntries.filter(
    (e) => !arsenalCategoryFilter || e.item.category === arsenalCategoryFilter,
  )
  const baseBestiaryEntries = results.filter((e): e is Extract<Entry, { kind: 'bestiary' }> => e.kind === 'bestiary')
  const bestiaryEntries = baseBestiaryEntries.filter(
    (e) => !threatFilter || e.creature.dangerLevel === threatFilter,
  )
  const baseOrgEntries = results.filter((e): e is Extract<Entry, { kind: 'organization' }> => e.kind === 'organization')
  const orgEntries = baseOrgEntries.filter(
    (e) => !orgTypeFilter || e.org.type === orgTypeFilter,
  )
  const totalVisible =
    worlds.length +
    figures.length +
    ships.length +
    conflictList.length +
    speciesEntries.length +
    droidEntries.length +
    arsenalEntries.length +
    bestiaryEntries.length +
    orgEntries.length



  return (
    <HolocronChrome>
      {quizOpen && <HolocronQuiz onClose={() => setQuizOpen(false)} />}
      <header className="mb-8 flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl tracking-[0.22em] text-star-gold">
            {t('holocron', lang).toLocaleUpperCase(lang)}
          </h1>
          <p className="mt-2 font-hud text-[13px] tracking-wide text-slate-400">
            {t('holocronIntro', lang)}
          </p>
        </div>
        <button
          onClick={() => {
            sfx.playSelect()
            setQuizOpen(true)
          }}
          className="rounded border border-star-gold/40 bg-star-gold/10 px-4 py-2 font-hud text-[11px] tracking-widest text-star-gold transition-colors hover:bg-star-gold/25"
        >
          ◈ {lang === 'tr' ? 'ARŞİV TESTİ' : 'ARCHIVIST TRIAL'}
        </button>
      </header>


      <div className="mb-8 flex flex-wrap gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('searchPlaceholder', lang)}
          aria-label={t('search', lang)}
          className="min-w-[240px] flex-1 rounded border border-white/10 bg-panel/80 px-3 py-2 text-[13px] text-slate-100 outline-hidden transition-colors placeholder:text-slate-400 focus:border-holo-cyan/60"
        />
        <HudSelect
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          aria-label={t('region', lang)}
          className="py-2 text-[13px]"
        >
          <option value="" className="bg-panel text-slate-100">{t('allRegions', lang)}</option>
          {regions.map((r) => (
            <option key={r.id} value={r.id} className="bg-panel text-slate-100">
              {L(r.names, lang)}
            </option>
          ))}
        </HudSelect>
        <HudSelect
          value={sector}
          onChange={(e) => setSector(e.target.value)}
          aria-label={t('sector', lang)}
          className="py-2 text-[13px]"
        >
          <option value="" className="bg-panel text-slate-100">{t('allSectors', lang)}</option>
          {sectors.map((s) => (
            <option key={s.name} value={s.name} className="bg-panel text-slate-100">
              {sectorShort(s.name)} ({s.count})
            </option>
          ))}
          {unplacedCount > 0 && (
            <option value={UNPLACED} className="bg-panel text-slate-100">
              {t('sectorUnstated', lang)} ({unplacedCount})
            </option>
          )}
        </HudSelect>
        <HudSelect
          value={mediaId}
          onChange={(e) => setMediaId(e.target.value)}
          aria-label={t('appearances', lang)}
          className="py-2 text-[13px]"
        >
          <option value="" className="bg-panel text-slate-100">{t('allMedia', lang)}</option>
          {media.map((m) => (
            <option key={m.id} value={m.id} className="bg-panel text-slate-100">
              {L(m.title, lang)}
            </option>
          ))}
        </HudSelect>
      </div>

      {loading ? (
        <p className="animate-pulse py-12 text-center font-hud text-[12px] tracking-[0.3em] text-holo-cyan">
          {t('loading', lang)}
        </p>
      ) : loadError ? (
        <p className="py-12 text-center text-[13px] text-red-400">
          {lang === 'tr' ? 'Arşiv verileri yüklenemedi.' : 'Failed to load archive records.'}
        </p>
      ) : (
        <>
          <p className="mb-4 font-hud text-[11px] uppercase tracking-[0.3em] text-slate-400 tabular-nums">
            {totalVisible} {t('resultCount', lang)}
          </p>

          {totalVisible === 0 && (
            <p className="py-12 text-center text-[13px] text-slate-400">{t('noResults', lang)}</p>
          )}
        </>
      )}

      {worlds.length > 0 && (
        <section className="mb-12">
          <h2 className="mb-3 font-hud text-[12px] uppercase tracking-[0.35em] text-slate-400">
            {t('worlds', lang)}
          </h2>
          <p id="worlds-grid-hint" className="sr-only">
            {t('arrowHint', lang)}
          </p>
          <div
            ref={worldGridRef}
            onKeyDown={onWorldGridKey}
            aria-describedby="worlds-grid-hint"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
          >
            {worlds.map(({ body }) => (
              <Link
                key={body.id}
                data-roving-item
                to={`/holocron/planet/${body.id}`}
                onClick={() => sfx.playHover()}
                viewTransition
                className="group overflow-hidden rounded-lg border border-white/10 bg-panel/90 transition-colors hover:border-holo-cyan/50 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-holo-cyan"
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
                  <div className="pointer-events-none absolute inset-y-2 left-2.5 flex flex-col justify-between">
                    {body.coordinates ? (
                      <span className="w-fit rounded border border-holo-cyan/25 bg-black/70 px-1.5 py-0.5 font-data text-[9px] tracking-[0.2em] text-holo-cyan/90 tabular-nums backdrop-blur-xs">
                        {body.coordinates}
                      </span>
                    ) : (
                      <span />
                    )}
                    <span className="font-hud text-[8.5px] uppercase tracking-[0.24em] text-slate-400/90">
                      {body.renderRecipe.archetype}
                    </span>
                  </div>
                </div>
                <div className="px-2.5 py-2">
                  <div className="font-display text-[12px] tracking-[0.16em] text-slate-100">
                    {L(body.names, lang).toLocaleUpperCase(lang)}
                  </div>
                  <div className="mt-0.5 font-hud text-[10px] tracking-[0.18em] text-slate-400">
                    {L(regions.find((r) => r.id === body.region)?.names, lang)}
                    {body.sector ? ` · ${sectorShort(body.sector)}` : ''}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {ships.length > 0 && (
        <section className="mb-12">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-hud text-[12px] uppercase tracking-[0.35em] text-slate-400">
              <HudIcon name="hangar" className="h-3.5 w-3.5 text-holo-cyan/80" />
              <span>{t('starships', lang)}</span>
            </h2>
            <span className="font-hud text-[11px] text-holo-cyan/70">
              {lang === 'tr' ? 'Teknik Dosya & Detaylar İçin Tıklayın' : 'Click for Technical Dossier & Details'}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ships.map(({ starship }) => (
              <button
                key={starship.id}
                type="button"
                onClick={() => {
                  setSelectedStarship(starship)
                }}
                className="group block w-full text-left overflow-hidden rounded-lg border border-white/10 bg-panel/90 transition-all hover:border-holo-cyan/60 hover:shadow-[0_0_25px_rgba(0,240,255,0.18)] focus:outline-none focus:ring-1 focus:ring-holo-cyan"
              >
                <div className="relative aspect-16/9 w-full overflow-hidden bg-black/60">
                  <img
                    src={`/ships/${starship.id}.webp`}
                    alt={L(starship.names, lang)}
                    width={800}
                    height={450}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-2 right-2 rounded border border-holo-cyan/30 bg-black/70 px-2 py-0.5 font-hud text-[9px] text-holo-cyan backdrop-blur-xs">
                    {starship.hyperdriveRating}
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-holo-cyan/60 bg-black/80 px-3 py-1 font-hud text-xs tracking-wider text-holo-cyan backdrop-blur-sm shadow-[0_0_12px_rgba(0,240,255,0.4)]">
                      <HudIcon name="archive" className="h-3.5 w-3.5" />
                      <span>{lang === 'tr' ? 'Teknik Dosya & Detayları Aç' : 'Open Technical Dossier & Details'}</span>
                    </span>
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-display text-[14px] tracking-[0.14em] text-holo-cyan group-hover:text-white transition-colors">
                      {L(starship.names, lang)}
                    </div>
                    <StarshipClassIcon
                      starshipClass={starship.starshipClass?.en}
                      className="h-3.5 w-3.5 text-holo-cyan/80 shrink-0"
                    />
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {starship.model} · {L(starship.starshipClass, lang)}
                  </div>
                  <p className="mt-2 text-[12px] leading-relaxed text-slate-300 line-clamp-2">
                    {L(starship.desc, lang)}
                  </p>
                  <div className="mt-3 flex justify-between border-t border-white/5 pt-2 text-[11px] text-slate-400">
                    <span className="truncate">{L(starship.manufacturer, lang)}</span>
                    <span className="shrink-0 font-hud text-star-gold">{starship.lengthMeters}m</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {conflictList.length > 0 && (
        <section className="mb-12">
          <h2 className="mb-3 flex items-center gap-2 font-hud text-[12px] uppercase tracking-[0.35em] text-slate-400">
            <HudIcon name="battle" className="h-3.5 w-3.5 text-sith-red" />
            <span>{t('battles', lang)}</span>
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {conflictList.map(({ battle }) => (
              <div
                key={battle.id}
                className="group overflow-hidden rounded-lg border border-sith-red/30 bg-panel/90 transition-all hover:border-sith-red/60"
              >
                <div className="relative aspect-16/9 w-full overflow-hidden bg-black/60">
                  {/* shown when a newer battle has no painting yet: the image
                      hides itself on error and leaves this plate behind it */}
                  <div
                    aria-hidden
                    className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-[radial-gradient(circle_at_50%_40%,rgba(196,30,58,0.25),transparent_70%)]"
                  >
                    <span className="text-3xl text-sith-red/70">⚔</span>
                    <span className="font-display text-[12px] tracking-[0.3em] text-slate-400">
                      {L(battle.locationName, lang).toLocaleUpperCase(lang)}
                    </span>
                  </div>
                  <img
                    src={`/battles/${battle.id}.webp`}
                    alt={L(battle.names, lang)}
                    width={800}
                    height={450}
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                    }}
                    className="relative h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute top-2 right-2 rounded border border-star-gold/40 bg-black/80 px-2 py-0.5 font-hud text-[10px] text-star-gold backdrop-blur-xs">
                    {battle.yearLabel}
                  </span>
                </div>
                <div className="p-3.5">
                  <div className="font-display text-[14px] tracking-[0.14em] text-red-400">
                    {L(battle.names, lang)}
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
                    <HudIcon name="pin" className="h-3 w-3 text-slate-500" />
                    <span>{L(battle.locationName, lang)}</span>
                  </div>
                  <p className="mt-2 text-[12px] leading-relaxed text-slate-300">
                    {L(battle.desc, lang)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {figures.length > 0 && (
        <section className="mb-12">
          <h2 className="mb-3 font-hud text-[12px] uppercase tracking-[0.35em] text-slate-400">
            {t('characters', lang)}
          </h2>
          <p id="figures-grid-hint" className="sr-only">
            {t('arrowHint', lang)}
          </p>
          <div
            ref={figureGridRef}
            onKeyDown={onFigureGridKey}
            aria-describedby="figures-grid-hint"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
          >
            {figures.map(({ character }) => (
              <Link
                key={character.id}
                data-roving-item
                to={`/holocron/character/${character.id}`}
                onClick={() => sfx.playHover()}
                viewTransition
                className="group overflow-hidden rounded-lg border border-white/10 transition-colors hover:border-holo-cyan/50 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-holo-cyan"
              >
                <HoloPortrait
                  id={character.id}
                  name={L(character.names, lang)}
                  size="sm"
                  vtName={`holo-${character.id}`}
                />
                <div className="bg-panel/90 px-2.5 py-2">
                  <div className="font-display text-[12px] tracking-[0.14em] text-slate-100">
                    {L(character.names, lang)}
                  </div>
                  <div className="mt-0.5 font-hud text-[10px] tracking-[0.18em] text-slate-400">
                    {L(character.species, lang)}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Sentient Species & Xenobiology Section */}
      {speciesEntries.length > 0 && (
        <section className="mb-12">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-hud text-[12px] uppercase tracking-[0.35em] text-slate-400">
              <HudIcon name="species" className="h-3.5 w-3.5 text-holo-cyan/80" />
              <span>{lang === 'tr' ? 'Galaktik Irklar & Ksenobiyoloji' : 'Sentient Species & Xenobiology'}</span>
            </h2>
            <span className="font-hud text-[11px] text-holo-cyan/70">
              {lang === 'tr' ? 'Ksenobiyoloji Dosyası İçin Tıklayın' : 'Click for Xenobiology Dossier'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {speciesEntries.map(({ species }) => (
              <button
                key={species.id}
                type="button"
                onClick={() => setSelectedSpecies(species)}
                className="group block w-full text-left overflow-hidden rounded-lg border border-white/10 bg-panel/90 transition-all hover:border-holo-cyan/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.15)] focus:outline-none focus:ring-1 focus:ring-holo-cyan"
              >
                <div className="relative aspect-[4/5] w-full overflow-hidden bg-black/60">
                  <img
                    src={`/species/${species.id}.webp`}
                    alt={L(species.names, lang)}
                    width={400}
                    height={500}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-2 right-2 rounded border border-white/10 bg-black/70 px-1.5 py-0.5 font-hud text-[8px] text-slate-300 backdrop-blur-xs">
                    {L(species.classification, lang).split(' ')[0]}
                  </div>
                  <div className="absolute bottom-2 left-2 right-2 rounded border border-holo-cyan/30 bg-black/75 px-2 py-1 backdrop-blur-xs">
                    <div className="font-display text-[12px] tracking-wide text-slate-100 truncate">
                      {L(species.names, lang)}
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-holo-cyan truncate">
                      <HudIcon name="planet" className="h-3 w-3 opacity-80" />
                      <span className="truncate">{L(species.homeworldName, lang)}</span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Droid Directory & Classifications Section */}
      {baseDroidEntries.length > 0 && (
        <section className="mb-12">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-hud text-[12px] uppercase tracking-[0.35em] text-slate-400">
                <HudIcon name="droid" className="h-3.5 w-3.5 text-holo-cyan/80" />
                <span>{lang === 'tr' ? 'Droid Rehberi & Sınıflandırma' : 'Droid Directory & Classifications'}</span>
              </h2>
              <span className="font-hud text-[11px] text-holo-cyan/70">
                {lang === 'tr' ? 'Teknik Şasi & Vokabülatör İçin Tıklayın' : 'Click for Technical Chassis & Vocabulator'}
              </span>
            </div>

            {/* Droid Class Filter Badges */}
            <div className="flex flex-wrap gap-1 text-[10px] font-hud">
              {[
                { id: '', label: lang === 'tr' ? 'Tümü' : 'All' },
                { id: 'class-1', label: lang === 'tr' ? 'Sınıf I (Tıbbi)' : 'Class I (Medical)' },
                { id: 'class-2', label: lang === 'tr' ? 'Sınıf II (Astromek)' : 'Class II (Astromech)' },
                { id: 'class-3', label: lang === 'tr' ? 'Sınıf III (Protokol)' : 'Class III (Protocol)' },
                { id: 'class-4', label: lang === 'tr' ? 'Sınıf IV (Askeri)' : 'Class IV (Military)' },
                { id: 'class-5', label: lang === 'tr' ? 'Sınıf V (İş/Güç)' : 'Class V (Utility)' },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setDroidClassFilter(c.id)}
                  className={`rounded px-2 py-0.5 transition-colors ${
                    droidClassFilter === c.id
                      ? 'border border-holo-cyan/50 bg-holo-cyan/20 text-holo-cyan shadow-[0_0_8px_rgba(0,240,255,0.3)]'
                      : 'border border-white/10 bg-black/40 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {droidEntries.map(({ droid }) => (
              <button
                key={droid.id}
                type="button"
                onClick={() => setSelectedDroid(droid)}
                className="group block w-full text-left overflow-hidden rounded-lg border border-white/10 bg-panel/90 transition-all hover:border-holo-cyan/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.15)] focus:outline-none focus:ring-1 focus:ring-holo-cyan"
              >
                <div className="relative aspect-[4/5] w-full overflow-hidden bg-black/60">
                  <img
                    src={`/droids/${droid.id}.webp`}
                    alt={L(droid.names, lang)}
                    width={400}
                    height={500}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-2 right-2 rounded border border-white/10 bg-black/70 px-1.5 py-0.5 font-hud text-[8.5px] text-holo-cyan backdrop-blur-xs">
                    {DROID_CLASS_SHORT[droid.droidClass]?.[lang] ?? droid.droidClass}
                  </div>
                  <div className="absolute bottom-2 left-2 right-2 rounded border border-holo-cyan/30 bg-black/75 px-2 py-1 backdrop-blur-xs">
                    <div className="font-display text-[12px] tracking-wide text-slate-100 truncate">
                      {L(droid.names, lang)}
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-slate-400 truncate">
                      <HudIcon name="gear" className="h-2.5 w-2.5 opacity-75" />
                      <span className="truncate">{droid.model}</span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
          {droidEntries.length === 0 && (
            <div className="rounded-lg border border-white/10 bg-panel/40 px-4 py-6 text-center text-xs text-slate-400">
              {t('noResults', lang)}{' '}
              <button
                type="button"
                onClick={() => setDroidClassFilter('')}
                className="ml-2 text-holo-cyan underline hover:text-white"
              >
                {lang === 'tr' ? 'Tümü' : 'All'}
              </button>
            </div>
          )}
        </section>
      )}

      {/* Galactic Arsenal & Superweapons Section */}
      {baseArsenalEntries.length > 0 && (
        <section className="mb-12">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-hud text-[12px] uppercase tracking-[0.35em] text-slate-400">
                <HudIcon name="arsenal" className="h-3.5 w-3.5 text-star-gold/80" />
                <span>{lang === 'tr' ? 'Galaktik Cephanelik & Süper Silahlar' : 'Galactic Arsenal & Superweapons'}</span>
              </h2>
              <span className="font-hud text-[11px] text-holo-cyan/70">
                {lang === 'tr' ? 'Teknik Dosya & Detaylar İçin Tıklayın' : 'Click for Technical Dossier & Details'}
              </span>
            </div>

            {/* Category Filter Badges */}
            <div className="flex flex-wrap gap-1 text-[10px] font-hud">
              {[
                { id: '', label: lang === 'tr' ? 'Tümü' : 'All' },
                { id: 'blaster', label: lang === 'tr' ? 'Blasterlar' : 'Blasters' },
                { id: 'heavy-weapon', label: lang === 'tr' ? 'Ağır Silahlar' : 'Heavy' },
                { id: 'melee-exotic', label: lang === 'tr' ? 'Egzotik / Kılıç' : 'Melee/Exotic' },
                { id: 'material-armor', label: lang === 'tr' ? 'Maden / Zırh' : 'Armor & Ore' },
                { id: 'superweapon', label: lang === 'tr' ? 'Süper Silahlar' : 'Superweapons' },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setArsenalCategoryFilter(c.id)}
                  className={`rounded px-2 py-0.5 transition-colors ${
                    arsenalCategoryFilter === c.id
                      ? 'border border-holo-cyan/50 bg-holo-cyan/20 text-holo-cyan shadow-[0_0_8px_rgba(0,240,255,0.3)]'
                      : 'border border-white/10 bg-black/40 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {arsenalEntries.map(({ item }) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedArsenalItem(item)}
                className="group block w-full text-left overflow-hidden rounded-lg border border-white/10 bg-panel/90 transition-all hover:border-holo-cyan/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.15)] focus:outline-none focus:ring-1 focus:ring-holo-cyan"
              >
                <div className="relative aspect-16/9 w-full overflow-hidden bg-black/60">
                  <img
                    src={`/arsenal/${item.id}.webp`}
                    alt={L(item.names, lang)}
                    width={800}
                    height={450}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-2 right-2 rounded border border-white/10 bg-black/70 px-1.5 py-0.5 font-hud text-[8px] text-star-gold backdrop-blur-xs">
                    {L(item.categoryName, lang)}
                  </div>
                  <div className="absolute bottom-2 left-2 right-2 rounded border border-holo-cyan/30 bg-black/75 px-2.5 py-1.5 backdrop-blur-xs">
                    <div className="font-display text-[13px] tracking-wide text-slate-100 truncate">
                      {L(item.names, lang)}
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-holo-cyan truncate">
                      <HudIcon name="force" className="h-2.5 w-2.5 opacity-80" />
                      <span className="truncate">{L(item.manufacturerOrOrigin, lang)}</span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
          {arsenalEntries.length === 0 && (
            <div className="rounded-lg border border-white/10 bg-panel/40 px-4 py-6 text-center text-xs text-slate-400">
              {t('noResults', lang)}{' '}
              <button
                type="button"
                onClick={() => setArsenalCategoryFilter('')}
                className="ml-2 text-holo-cyan underline hover:text-white"
              >
                {lang === 'tr' ? 'Tümü' : 'All'}
              </button>
            </div>
          )}
        </section>
      )}

      {selectedDroid && (
        <DroidModal
          droid={selectedDroid}
          onClose={() => setSelectedDroid(null)}
          lang={lang}
        />
      )}

      {selectedArsenalItem && (
        <ArsenalModal
          item={selectedArsenalItem}
          onClose={() => setSelectedArsenalItem(null)}
          lang={lang}
        />
      )}

      {/* Galactic Bestiary & Apex Wildlife Section */}
      {baseBestiaryEntries.length > 0 && (
        <section className="mb-12">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-hud text-[12px] uppercase tracking-[0.35em] text-slate-400">
                <HudIcon name="bestiary" className="h-3.5 w-3.5 text-amber-400/80" />
                <span>{lang === 'tr' ? 'Galaktik Yaratıklar & Vahşi Yaşam' : 'Galactic Bestiary & Wildlife'}</span>
              </h2>
              <span className="font-hud text-[11px] text-holo-cyan/70">
                {lang === 'tr' ? 'Biyolojik Dosya & Ekolojik Veriler İçin Tıklayın' : 'Click for Biological Dossier & Ecology'}
              </span>
            </div>

            {/* Threat Level Filter Badges */}
            <div className="flex flex-wrap gap-1 text-[10px] font-hud">
              {[
                { id: '', label: lang === 'tr' ? 'Tümü' : 'All' },
                { id: 'lethal', label: lang === 'tr' ? 'Ölümcül' : 'Lethal' },
                { id: 'high', label: lang === 'tr' ? 'Yüksek Tehdit' : 'High Threat' },
                { id: 'moderate', label: lang === 'tr' ? 'Orta Tehdit' : 'Moderate' },
                { id: 'low', label: lang === 'tr' ? 'Düşük / Uysal' : 'Low / Docile' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setThreatFilter(t.id)}
                  className={`rounded px-2 py-0.5 transition-colors ${
                    threatFilter === t.id
                      ? 'border border-holo-cyan/50 bg-holo-cyan/20 text-holo-cyan shadow-[0_0_8px_rgba(0,240,255,0.3)]'
                      : 'border border-white/10 bg-black/40 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {bestiaryEntries.map(({ creature }) => (
              <button
                key={creature.id}
                type="button"
                onClick={() => setSelectedCreature(creature)}
                className="group block w-full text-left overflow-hidden rounded-lg border border-white/10 bg-panel/90 transition-all hover:border-holo-cyan/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.15)] focus:outline-none focus:ring-1 focus:ring-holo-cyan"
              >
                <div className="relative aspect-16/9 w-full overflow-hidden bg-black/60">
                  <img
                    src={`/bestiary/${creature.id}.webp`}
                    alt={L(creature.names, lang)}
                    width={800}
                    height={450}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div
                    className={`absolute top-2 right-2 rounded border px-1.5 py-0.5 font-hud text-[8.5px] uppercase font-bold backdrop-blur-xs ${
                      creature.dangerLevel === 'lethal'
                        ? 'border-red-500/50 bg-red-950/80 text-red-400'
                        : creature.dangerLevel === 'high'
                          ? 'border-orange-500/50 bg-orange-950/80 text-orange-400'
                          : creature.dangerLevel === 'moderate'
                            ? 'border-yellow-500/50 bg-yellow-950/80 text-yellow-400'
                            : 'border-emerald-500/50 bg-emerald-950/80 text-emerald-400'
                    }`}
                  >
                    {DANGER_LABELS[creature.dangerLevel]?.[lang] ?? creature.dangerLevel}
                  </div>
                  <div className="absolute bottom-2 left-2 right-2 rounded border border-holo-cyan/30 bg-black/75 px-2.5 py-1.5 backdrop-blur-xs">
                    <div className="font-display text-[13px] tracking-wide text-slate-100 truncate">
                      {L(creature.names, lang)}
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-holo-cyan truncate">
                      <HudIcon name="planet" className="h-3 w-3 opacity-80" />
                      <span className="truncate">{L(creature.homeworld, lang)} · {L(creature.classification, lang)}</span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
          {bestiaryEntries.length === 0 && (
            <div className="rounded-lg border border-white/10 bg-panel/40 px-4 py-6 text-center text-xs text-slate-400">
              {t('noResults', lang)}{' '}
              <button
                type="button"
                onClick={() => setThreatFilter('')}
                className="ml-2 text-holo-cyan underline hover:text-white"
              >
                {lang === 'tr' ? 'Tümü' : 'All'}
              </button>
            </div>
          )}
        </section>
      )}

      {selectedCreature && (
        <BestiaryModal
          creature={selectedCreature}
          onClose={() => setSelectedCreature(null)}
          lang={lang}
        />
      )}

      {/* Galactic Organizations, Clans & Syndicates Section */}
      {baseOrgEntries.length > 0 && (
        <section className="mb-12">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-hud text-[12px] uppercase tracking-[0.35em] text-slate-400">
                <HudIcon name="org" className="h-3.5 w-3.5 text-holo-cyan/80" />
                <span>{lang === 'tr' ? 'Teşkilatlar, Klanlar & Sendikalar' : 'Organizations, Clans & Syndicates'}</span>
              </h2>
              <span className="font-hud text-[11px] text-holo-cyan/70">
                {lang === 'tr' ? 'Felsefe, Karargâh & Amentü Dosyası İçin Tıklayın' : 'Click for Creed, Doctrine & Headquarters'}
              </span>
            </div>

            {/* Type Filter Badges */}
            <div className="flex flex-wrap gap-1 text-[10px] font-hud">
              {[
                { id: '', label: lang === 'tr' ? 'Tümü' : 'All' },
                { id: 'force-tradition', label: lang === 'tr' ? 'Güç Düzenleri' : 'Force Orders' },
                { id: 'military-clan', label: lang === 'tr' ? 'Savaşçı Klanlar' : 'Warrior Clans' },
                { id: 'crime-syndicate', label: lang === 'tr' ? 'Suç Sendikaları' : 'Syndicates' },
                { id: 'guild', label: lang === 'tr' ? 'Loncalar' : 'Guilds' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setOrgTypeFilter(t.id)}
                  className={`rounded px-2 py-0.5 transition-colors ${
                    orgTypeFilter === t.id
                      ? 'border border-holo-cyan/50 bg-holo-cyan/20 text-holo-cyan shadow-[0_0_8px_rgba(0,240,255,0.3)]'
                      : 'border border-white/10 bg-black/40 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {orgEntries.map(({ org }) => (
              <button
                key={org.id}
                type="button"
                onClick={() => setSelectedOrg(org)}
                className="group block w-full text-left overflow-hidden rounded-lg border border-white/10 bg-panel/90 transition-all hover:border-holo-cyan/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.15)] focus:outline-none focus:ring-1 focus:ring-holo-cyan"
              >
                <div className="relative aspect-16/9 w-full overflow-hidden bg-black/60">
                  <img
                    src={`/organizations/${org.id}.webp`}
                    alt={L(org.names, lang)}
                    width={800}
                    height={450}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-2 right-2 rounded border border-white/10 bg-black/70 px-1.5 py-0.5 font-hud text-[8.5px] uppercase font-bold text-holo-cyan backdrop-blur-xs">
                    {L(org.typeName, lang)}
                  </div>
                  <div className="absolute bottom-2 left-2 right-2 rounded border border-holo-cyan/30 bg-black/75 px-2.5 py-1.5 backdrop-blur-xs">
                    <div className="font-display text-[13px] tracking-wide text-slate-100 truncate">
                      {L(org.names, lang)}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      🏛️ {L(org.headquarters, lang)}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
          {orgEntries.length === 0 && (
            <div className="rounded-lg border border-white/10 bg-panel/40 px-4 py-6 text-center text-xs text-slate-400">
              {t('noResults', lang)}{' '}
              <button
                type="button"
                onClick={() => setOrgTypeFilter('')}
                className="ml-2 text-holo-cyan underline hover:text-white"
              >
                {lang === 'tr' ? 'Tümü' : 'All'}
              </button>
            </div>
          )}
        </section>
      )}

      {selectedStarship && (
        <StarshipModal
          starship={selectedStarship}
          onClose={() => setSelectedStarship(null)}
          lang={lang}
        />
      )}

      {selectedSpecies && (
        <SpeciesModal
          species={selectedSpecies}
          onClose={() => setSelectedSpecies(null)}
          lang={lang}
        />
      )}

      {selectedOrg && (
        <OrganizationModal
          organization={selectedOrg}
          onClose={() => setSelectedOrg(null)}
          lang={lang}
        />
      )}
    </HolocronChrome>
  )
}
