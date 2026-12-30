// Side-by-side comparison: Planets (live globes & scale), Systems (the star
// system around each world), Characters (holo-portraits & bio), and Starships
// (tech specs & relative scale).
//
// Up to four columns rather than a fixed pair: the archive's own worlds argue
// for it (three Death Star-adjacent bodies, four desert worlds), and the URL
// carries the whole set so a comparison stays shareable. Four is the ceiling
// because each planet column builds its own WebGL scene.

import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { CelestialBody, Character, EraId, Starship } from '../types/lore'
import { PlanetEngine } from '../lib/engine/planet-engine'
import { simClock } from '../lib/sim-clock'
import {
  L,
  LL,
  factionById,
  loadAllBodies,
  loadBody,
  loadCharacters,
  loadStarships,
  regions,
  systemFacts,
} from '../lib/lore'
import { detectRenderCompatibility } from '../lib/render-compatibility'
import { t } from '../lib/ui-strings'
import { useApp } from '../state/app'
import TopBar from '../components/hud/TopBar'
import EraDissolve from '../components/EraDissolve'
import { useEraDissolve } from '../components/useEraDissolve'
import SourceLink from '../components/SourceLink'
import HoloPortrait from '../components/HoloPortrait'
import SystemSchematic from '../components/SystemSchematic'
import HudSelect from '../components/HudSelect'
import { sfx } from '../lib/audio'

const MODES = ['planets', 'systems', 'characters', 'starships'] as const
type Mode = (typeof MODES)[number]

/** each planet column builds its own WebGL scene, and past four the table stops
 *  being readable on a laptop */
const MAX_COLUMNS = 4

/** one tint per column, so the scale discs stay tellable apart */
const COLUMN_TINTS = ['#66D9FF', '#FFE81F', '#A78BFA', '#4ADE80']

function GlobePane({ body, era }: { body: CelestialBody; era: EraId }) {
  const lang = useApp((s) => s.lang)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dissolve = useEraDissolve()
  const [compat, setCompat] = useState(detectRenderCompatibility)
  const [contextLost, setContextLost] = useState(false)

  useEffect(() => {
    if (!canvasRef.current || !compat.supported) return
    setContextLost(false)
    let engine: PlanetEngine | null = null
    try {
      engine = new PlanetEngine(canvasRef.current, {
        getSimTime: () => simClock.getTime(),
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      })
      engine.init(body, era)
      dissolve.onBuild(body.id)
    } catch {
      queueMicrotask(() => setCompat({ supported: false, reason: 'context-creation-failed' }))
    }
    return () => {
      if (engine) {
        dissolve.onTeardown(engine)
        engine.dispose()
      }
    }
    // dissolve helpers are stable refs; excluding them keeps the rebuild keyed
    // strictly to body/era
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body, era, compat.supported])

  if (!compat.supported || contextLost) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center">
        <span className="font-hud text-[11px] uppercase tracking-[0.2em] text-slate-300">
          {t('webglUnavailableTitle', lang)}
        </span>
        <button
          onClick={() => {
            setContextLost(false)
            setCompat(detectRenderCompatibility())
          }}
          className="rounded border border-holo-cyan/30 bg-holo-cyan/10 px-2.5 py-1 text-[11px] text-holo-cyan hover:bg-holo-cyan/20"
        >
          {t('webglRetry', lang)}
        </button>
      </div>
    )
  }

  return (
    <div className="relative h-full w-full">
      <canvas ref={canvasRef} className="h-full w-full" />
      {dissolve.snap && (
        <EraDissolve key={dissolve.snap} src={dissolve.snap} onDone={dissolve.clear} />
      )}
    </div>
  )
}

/** the row of pickers above every mode: one select per column, plus the add and
 *  remove controls that make the set variable rather than a fixed pair */
function ColumnPickers({
  ids,
  options,
  onChange,
}: {
  ids: string[]
  options: { id: string; name: string }[]
  onChange: (ids: string[]) => void
}) {
  const lang = useApp((s) => s.lang)
  const unused = options.find((o) => !ids.includes(o.id))

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      {ids.map((id, index) => (
        <div key={index} className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 font-hud text-[10px] uppercase tracking-[0.2em] text-slate-400">
            <span
              aria-hidden
              className="h-2 w-2 rounded-full"
              style={{ background: COLUMN_TINTS[index % COLUMN_TINTS.length] }}
            />
            {String.fromCharCode(65 + index)}
          </span>
          <HudSelect
            value={id}
            aria-label={`${t('compare', lang)} ${String.fromCharCode(65 + index)}`}
            onChange={(e) => onChange(ids.map((v, i) => (i === index ? e.target.value : v)))}
          >
            {options.map((o) => (
              <option key={o.id} value={o.id} className="bg-panel text-slate-100">
                {o.name}
              </option>
            ))}
          </HudSelect>
          {ids.length > 2 && (
            <button
              onClick={() => {
                sfx.playHover()
                onChange(ids.filter((_, i) => i !== index))
              }}
              aria-label={t('compareRemove', lang)}
              className="rounded px-1 text-[12px] text-slate-500 transition-colors hover:text-red-300"
            >
              ✕
            </button>
          )}
        </div>
      ))}

      {ids.length < MAX_COLUMNS && unused && (
        <button
          onClick={() => {
            sfx.playSelect()
            onChange([...ids, unused.id])
          }}
          className="rounded border border-holo-cyan/30 bg-holo-cyan/10 px-2 py-1 font-hud text-[10px] uppercase tracking-wider text-holo-cyan transition-colors hover:bg-holo-cyan/20"
        >
          + {t('compareAdd', lang)}
        </button>
      )}
      {ids.length === MAX_COLUMNS && (
        <span className="font-hud text-[10px] uppercase tracking-wider text-slate-400">
          {t('compareFull', lang)}
        </span>
      )}
    </div>
  )
}

/** the fact table under the columns: one header per column, one row per fact */
function FactTable({
  keys,
  headers,
  rows,
}: {
  keys: string[]
  headers: (string | undefined)[]
  rows: { label: string; values: (string | undefined)[] }[]
}) {
  return (
    <div className="mt-6 overflow-x-auto">
      <table className="w-full min-w-[520px] text-[12px]">
        <thead>
          <tr className="text-left text-[10px] uppercase tracking-[0.2em] text-slate-500">
            <th className="w-1/4 pb-2 font-normal" />
            {headers.map((header, i) => (
              <th key={keys[i] ?? i} className="pb-2 font-normal">
                {header ?? ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-t border-white/5 align-top">
              <td className="py-2 pr-3 text-slate-500">{row.label}</td>
              {row.values.map((value, i) => (
                <td key={keys[i] ?? i} className="py-2 pr-3 text-slate-200">
                  {value || '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function regionNameFor(body: CelestialBody | null, lang: 'en' | 'tr'): string | undefined {
  const region = regions.find((r) => r.id === body?.region)
  return region ? L(region.names, lang) : undefined
}

export default function Compare() {
  const lang = useApp((s) => s.lang)
  const era = useApp((s) => s.era)
  const legends = useApp((s) => s.legends)
  const [params, setParams] = useSearchParams()

  // the mode rides in the URL with the set, so a system comparison is as
  // shareable as a planet one, and switching tabs cannot leave the previous
  // mode's ids behind
  const modeParam = params.get('mode')
  const mode: Mode = (MODES as readonly string[]).includes(modeParam ?? '')
    ? (modeParam as Mode)
    : 'planets'

  const [allBodies, setAllBodies] = useState<CelestialBody[]>([])
  const [characters, setCharacters] = useState<Character[]>([])
  const [starships, setStarships] = useState<Starship[]>([])
  const [loadError, setLoadError] = useState(false)

  const [bodies, setBodies] = useState<(CelestialBody | null)[]>([])
  const [loadedBodiesKey, setLoadedBodiesKey] = useState<string | null>(null)

  const defaults: Record<Mode, string[]> = {
    planets: ['coruscant', 'tatooine'],
    // a twin-sun system against a gas giant with twenty-six moons
    systems: ['tatooine', 'yavin'],
    characters: ['luke-skywalker', 'darth-vader'],
    starships: ['millennium-falcon', 'imperial-star-destroyer'],
  }

  // `ids` carries the set; `a`/`b` are still read so links shared before this
  // page grew past two columns keep working
  const ids = useMemo(() => {
    const listed = params.get('ids')?.split(',').filter(Boolean)
    const pair = [params.get('a'), params.get('b')].filter(Boolean) as string[]
    const chosen = listed?.length ? listed : pair.length ? pair : defaults[mode]
    return chosen.slice(0, MAX_COLUMNS)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, mode])

  const setIds = (next: string[]) => setParams({ mode, ids: next.join(',') })

  /** a mode change starts that mode's own set: character ids mean nothing to
   *  the planet columns */
  const setMode = (next: Mode) => setParams({ mode: next, ids: defaults[next].join(',') })

  useEffect(() => {
    Promise.all([
      loadAllBodies().then(setAllBodies),
      loadCharacters().then(setCharacters),
      loadStarships().then(setStarships),
    ]).catch(() => setLoadError(true))
  }, [])

  const selectablePlanets = useMemo(
    () =>
      allBodies
        .filter((p) => legends || p.continuity !== 'legends')
        .sort((a, b) => L(a.names, lang).localeCompare(L(b.names, lang), lang)),
    [allBodies, legends, lang],
  )

  /** the system picker names systems, not worlds — the column is the system */
  const systemOptions = useMemo(
    () =>
      selectablePlanets
        .filter((p) => p.kind !== 'station')
        .map((p) => ({
          id: p.id,
          name: p.kind === 'planet' ? p.system : `${p.system} (${L(p.names, lang)})`,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, lang)),
    [selectablePlanets, lang],
  )

  const bodiesKey = mode === 'planets' || mode === 'systems' ? `${mode}:${ids.join(',')}` : null
  const bodiesLoading = bodiesKey !== null && loadedBodiesKey !== bodiesKey

  useEffect(() => {
    // both world modes need the full record: the globe for its recipe, the
    // system for its suns, moons and stations
    if (!bodiesKey) return
    let cancelled = false
    Promise.all(ids.map((id) => loadBody(id).catch(() => null)))
      .then((loaded) => {
        if (!cancelled) {
          setBodies(loaded)
          setLoadedBodiesKey(bodiesKey)
        }
      })
      .catch(() => {
        if (!cancelled) setLoadedBodiesKey(bodiesKey)
      })
    return () => {
      cancelled = true
    }
  }, [ids, bodiesKey])

  const chosenCharacters = useMemo(
    () => ids.map((id) => ({ id, record: characters.find((c) => c.id === id) ?? null })),
    [characters, ids],
  )

  const chosenShips = useMemo(
    () => ids.map((id) => ({ id, record: starships.find((s) => s.id === id) ?? null })),
    [starships, ids],
  )

  /** each value against the largest in the set, so the columns share one scale */
  const fractions = (values: (number | undefined)[]) => {
    const max = Math.max(...values.map((v) => v ?? 0), 1)
    return values.map((v) => (v ?? 0) / max)
  }

  const planetScale = useMemo(
    () => fractions(bodies.map((b) => b?.stats?.diameterKm)),
    [bodies],
  )

  const shipScale = useMemo(
    () => fractions(chosenShips.map((s) => s.record?.lengthMeters)),
    [chosenShips],
  )

  const diameters = bodies.map((b) =>
    b?.stats?.diameterKm ? `${b.stats.diameterKm.toLocaleString(lang)} km` : undefined,
  )

  const planetRows: { label: string; values: (string | undefined)[] }[] = [
    { label: t('diameter', lang), values: diameters },
    { label: t('region', lang), values: bodies.map((b) => regionNameFor(b, lang)) },
    { label: t('climate', lang), values: bodies.map((b) => LL(b?.climate, lang).join(' · ')) },
    { label: t('terrain', lang), values: bodies.map((b) => LL(b?.terrain, lang).join(' · ')) },
    {
      label: t('population', lang),
      values: bodies.map((b) => (b?.stats?.population ? L(b.stats.population, lang) : undefined)),
    },
  ]

  const facts = useMemo(
    () => bodies.map((b) => (b ? systemFacts(b, era, lang) : null)),
    [bodies, era, lang],
  )

  const systemRows: { label: string; values: (string | undefined)[] }[] = [
    { label: t('system', lang), values: facts.map((f) => f?.name) },
    {
      label: t('suns', lang),
      values: facts.map((f) =>
        f?.suns.length ? `${f.suns.length} · ${f.suns.map((s) => s.name).join(' · ')}` : undefined,
      ),
    },
    {
      label: t('moons', lang),
      values: facts.map((f) => (f?.moonCount != null ? String(f.moonCount) : undefined)),
    },
    {
      label: t('namedMoons', lang),
      values: facts.map((f) => (f?.namedMoons.length ? f.namedMoons.join(' · ') : undefined)),
    },
    {
      label: t('stations', lang),
      values: facts.map((f) =>
        f?.stations.length ? f.stations.map((s) => L(s.names, lang)).join(' · ') : undefined,
      ),
    },
    { label: t('diameter', lang), values: diameters },
    { label: t('region', lang), values: bodies.map((b) => regionNameFor(b, lang)) },
    { label: t('sector', lang), values: bodies.map((b) => b?.sector) },
    {
      label: t('affiliation', lang),
      values: bodies.map((b) => {
        const faction = factionById(b?.affiliationsByEra?.[era])
        return faction ? L(faction.names, lang) : undefined
      }),
    },
  ]

  return (
    <div className="relative h-full w-full overflow-y-auto overflow-x-hidden bg-space">
      <TopBar />

      <div className="mx-auto max-w-6xl px-4 pb-16 pt-24">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h1 className="font-display text-2xl tracking-[0.25em] text-slate-100">
            {t('compare', lang).toLocaleUpperCase(lang)}
          </h1>

          <div className="flex rounded border border-white/10 bg-black/40 p-0.5">
            {[
              { id: 'planets' as const, label: t('planets', lang) },
              { id: 'systems' as const, label: t('systems', lang) },
              { id: 'characters' as const, label: t('characters', lang) },
              { id: 'starships' as const, label: t('starships', lang) },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => {
                  sfx.playHover()
                  setMode(m.id)
                }}
                className={`rounded px-3 py-1 font-hud text-[11px] uppercase tracking-wider transition-colors ${
                  mode === m.id ? 'bg-holo-cyan/20 text-holo-cyan' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {loadError && (
          <div className="mt-4 rounded-lg border border-sith-red/40 bg-sith-red/10 px-4 py-3 text-[12px] text-red-200">
            {t('errorTitle', lang)} — {t('errorBody', lang)}
          </div>
        )}

        {mode === 'planets' && (
          <>
            <ColumnPickers
              ids={ids}
              options={selectablePlanets.map((p) => ({ id: p.id, name: L(p.names, lang) }))}
              onChange={setIds}
            />

            <div
              className="mt-4 grid gap-3"
              style={{ gridTemplateColumns: `repeat(auto-fit, minmax(220px, 1fr))` }}
            >
              {ids.map((reqId, i) => {
                const body = bodies[i] ?? null
                return (
                  <div
                    key={`${reqId}-${i}`}
                    className="relative h-[300px] overflow-hidden rounded-lg border border-holo-cyan/15 bg-black/40"
                  >
                    {body ? (
                      <>
                        <GlobePane body={body} era={era} />
                        <span className="absolute bottom-2 left-3 font-display text-sm tracking-[0.2em] text-slate-200">
                          {L(body.names, lang).toLocaleUpperCase(lang)}
                        </span>
                      </>
                    ) : bodiesLoading ? (
                      <div className="flex h-full items-center justify-center font-hud text-[11px] uppercase tracking-[0.2em] text-slate-400">
                        {t('loading', lang)}
                      </div>
                    ) : (
                      <div className="flex h-full items-center justify-center px-4 text-center font-hud text-[11px] uppercase tracking-[0.2em] text-slate-400">
                        {lang === 'tr' ? `Kayıt bulunamadı: ${reqId}` : `Record not found: ${reqId}`}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            <div className="mt-6 rounded-lg border border-white/10 bg-panel/60 p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <span className="font-hud text-[10px] uppercase tracking-[0.3em] text-slate-400">
                  {t('toScale', lang)}
                </span>
                <span className="font-data text-[10px] uppercase tracking-[0.2em] text-slate-500">
                  {lang === 'tr' ? 'GERÇEK ÇAP ORANI' : 'TRUE DIAMETER RATIO'}
                </span>
              </div>
              <div className="flex flex-wrap items-end justify-center gap-10 pb-1">
                {bodies.map((body, i) => {
                  const frac = planetScale[i] ?? 0
                  const px = Math.round(Math.max(frac * 156, 18))
                  const tint = COLUMN_TINTS[i % COLUMN_TINTS.length]
                  return (
                    <div key={ids[i] ?? i} className="flex flex-col items-center gap-2.5">
                      <div
                        className="relative overflow-hidden rounded-full bg-black shadow-[inset_-14px_-10px_24px_rgba(0,0,0,0.8)]"
                        style={{
                          width: `${px}px`,
                          height: `${px}px`,
                          boxShadow: `0 0 0 1.5px ${tint}88, 0 0 22px ${tint}22, inset -14px -10px 24px rgba(0,0,0,0.75)`,
                        }}
                      >
                        {body ? (
                          <img
                            src={`/cards/${body.id}.webp`}
                            alt=""
                            aria-hidden
                            className="h-full w-full scale-[1.45] object-cover object-[76%_50%]"
                          />
                        ) : (
                          <span
                            className="block h-full w-full"
                            style={{ background: `radial-gradient(circle at 35% 30%, ${tint}55, #0b1018 70%)` }}
                          />
                        )}
                      </div>
                      {/* Technical diameter bracket */}
                      <div className="flex flex-col items-center gap-0.5">
                        <div
                          className="flex items-center"
                          style={{ width: `${Math.max(px, 64)}px` }}
                          aria-hidden
                        >
                          <span className="h-2 w-px" style={{ background: `${tint}aa` }} />
                          <span className="h-px flex-1" style={{ background: `${tint}55` }} />
                          <span className="h-2 w-px" style={{ background: `${tint}aa` }} />
                        </div>
                        <span className="font-data text-[12px] tracking-wider text-slate-200 tabular-nums">
                          {body?.stats?.diameterKm
                            ? `${body.stats.diameterKm.toLocaleString(lang)} km`
                            : '—'}
                        </span>
                        <span className="font-hud text-[9px] uppercase tracking-[0.2em]" style={{ color: tint }}>
                          {body ? L(body.names, lang) : ''}
                          {frac > 0 ? ` · ${frac.toFixed(2)}×` : ''}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <FactTable
              keys={ids}
              headers={bodies.map((body) => (body ? L(body.names, lang) : ''))}
              rows={planetRows}
            />
          </>
        )}

        {mode === 'systems' && (
          <>
            <ColumnPickers
              ids={ids}
              options={systemOptions}
              onChange={setIds}
            />

            <div
              className="mt-4 grid gap-3"
              style={{ gridTemplateColumns: `repeat(auto-fit, minmax(220px, 1fr))` }}
            >
              {bodies.map((body, i) => (
                <div
                  key={ids[i] ?? i}
                  className="rounded-lg border border-holo-cyan/15 bg-black/40 p-3"
                >
                  <div className="h-[110px]">
                    {body && (
                      <SystemSchematic
                        suns={body.suns ?? []}
                        // the canon figure first: Yavin names one moon and
                        // counts twenty-six, and the sketch should show a
                        // crowded orbit either way
                        moonDots={facts[i]?.moonCount ?? facts[i]?.namedMoons.length ?? 0}
                        hasStation={Boolean(facts[i]?.stations.length)}
                        fraction={planetScale[i] ?? 0}
                        primaryColor={body.renderRecipe.palette.primary}
                      />
                    )}
                  </div>
                  <div className="mt-2 font-display text-sm tracking-[0.2em] text-slate-200">
                    {facts[i]?.name.toLocaleUpperCase(lang) ?? (bodiesLoading ? '' : ids[i])}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {body ? L(body.names, lang) : bodiesLoading ? t('loading', lang) : (lang === 'tr' ? 'Kayıt bulunamadı' : 'Record not found')}
                  </div>
                </div>
              ))}
            </div>

            <FactTable
              keys={ids}
              headers={bodies.map((body) => (body ? L(body.names, lang) : ''))}
              rows={systemRows}
            />
          </>
        )}

        {mode === 'characters' && (
          <div className="mt-2">
            <ColumnPickers
              ids={ids}
              options={characters.map((c) => ({ id: c.id, name: L(c.names, lang) }))}
              onChange={setIds}
            />

            <div
              className="mt-6 grid gap-6"
              style={{ gridTemplateColumns: `repeat(auto-fit, minmax(240px, 1fr))` }}
            >
              {chosenCharacters.map(({ id, record: char }, i) =>
                char ? (
                  <div key={`${char.id}-${i}`} className="rounded-lg border border-holo-cyan/20 bg-panel/80 p-4">
                    <HoloPortrait id={char.id} name={L(char.names, lang)} size="md" />
                    <h3 className="mt-3 font-display text-lg tracking-wider text-slate-100">
                      {L(char.names, lang)}
                    </h3>
                    <div className="mt-1 font-hud text-[11px] text-holo-cyan">
                      {L(char.species, lang)}
                    </div>
                    <p className="mt-3 text-[12px] leading-relaxed text-slate-300">
                      {L(char.bio, lang)}
                    </p>
                  </div>
                ) : (
                  <div
                    key={`${id}-${i}`}
                    className="flex min-h-[200px] items-center justify-center rounded-lg border border-white/10 bg-panel/60 p-4 text-center font-hud text-[11px] uppercase tracking-[0.2em] text-slate-400"
                  >
                    {characters.length === 0
                      ? t('loading', lang)
                      : lang === 'tr'
                        ? `Kayıt bulunamadı: ${id}`
                        : `Record not found: ${id}`}
                  </div>
                ),
              )}
            </div>
          </div>
        )}

        {mode === 'starships' && (
          <div className="mt-2">
            <ColumnPickers
              ids={ids}
              options={starships.map((s) => ({ id: s.id, name: L(s.names, lang) }))}
              onChange={setIds}
            />

            <div className="mb-6 mt-6 rounded-lg border border-white/10 bg-panel/60 p-4">
              <div className="mb-3 font-hud text-[10px] uppercase tracking-[0.3em] text-slate-400">
                {t('toScale', lang)} ({lang === 'tr' ? 'UZUNLUK' : 'LENGTH'})
              </div>
              <div className="space-y-3">
                {chosenShips.map(({ id, record: ship }, i) => (
                  <div key={`${id}-${i}`} className="flex items-center gap-3">
                    <span className="w-32 truncate text-[11px] text-slate-300">
                      {ship ? L(ship.names, lang) : id}
                    </span>
                    <div className="h-3 flex-1 overflow-hidden rounded bg-black/50">
                      <div
                        className="h-full bg-linear-to-r from-holo-cyan to-star-gold transition-all duration-500"
                        style={{ width: `${Math.max((shipScale[i] ?? 0) * 100, 2)}%` }}
                      />
                    </div>
                    <span className="w-24 text-right text-[11px] text-star-gold tabular-nums">
                      {ship?.lengthMeters ? `${ship.lengthMeters.toLocaleString(lang)} m` : '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div
              className="grid gap-6"
              style={{ gridTemplateColumns: `repeat(auto-fit, minmax(240px, 1fr))` }}
            >
              {chosenShips.map(({ id, record: ship }, i) =>
                ship ? (
                  <div key={`${ship.id}-${i}`} className="rounded-lg border border-white/10 bg-panel/80 p-4">
                    <h3 className="font-display text-lg tracking-wider text-holo-cyan">
                      {L(ship.names, lang)}
                    </h3>
                    <div className="mt-1 text-[11px] text-slate-400">
                      {ship.model} · {L(ship.starshipClass, lang)}
                    </div>
                    <p className="mt-3 text-[12px] leading-relaxed text-slate-300">
                      {L(ship.desc, lang)}
                    </p>
                    <div className="mt-4 space-y-1 border-t border-white/5 pt-3 text-[11px] text-slate-400">
                      <div>
                        <strong className="text-slate-300">{t('manufacturer', lang)}:</strong>{' '}
                        {L(ship.manufacturer, lang)}
                      </div>
                      <div>
                        <strong className="text-slate-300">{t('hyperdrive', lang)}:</strong>{' '}
                        {ship.hyperdriveRating}
                      </div>
                      <div>
                        <strong className="text-slate-300">
                          {lang === 'tr' ? 'Mürettebat' : 'Crew'}:
                        </strong>{' '}
                        {ship.crew}
                      </div>
                    </div>
                    <SourceLink source={ship.source} className="mt-3" />
                  </div>
                ) : (
                  <div
                    key={`${id}-${i}`}
                    className="flex min-h-[200px] items-center justify-center rounded-lg border border-white/10 bg-panel/60 p-4 text-center font-hud text-[11px] uppercase tracking-[0.2em] text-slate-400"
                  >
                    {starships.length === 0
                      ? t('loading', lang)
                      : lang === 'tr'
                        ? `Kayıt bulunamadı: ${id}`
                        : `Record not found: ${id}`}
                  </div>
                ),
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
