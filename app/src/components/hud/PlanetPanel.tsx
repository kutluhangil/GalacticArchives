import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import Aurebesh from '../Aurebesh'
import { toggleFavorite } from '../../lib/collections'
import { useFavorites } from '../../hooks/useCollections'
import type { CelestialBody } from '../../types/lore'
import { useApp } from '../../state/app'
import { destroyedInEra, eras, L, LL, factionById, mediaById, regions, stationsForHost, type Lang } from '../../lib/lore'
import { provenance, sourceFor, type TrackedField } from '../../lib/sources'
import { ERA_SHORT, t } from '../../lib/ui-strings'
import { getPlanetRotationHours, getPlanetOrbitalDays } from '../../data/planet-rotations'
import HudIcon from '../HudIcon'

function Row({ label, value, mono = false }: { label: string; value: string | undefined; mono?: boolean }) {
  if (!value) return null
  return (
    <div className="flex justify-between gap-4 border-b border-white/5 py-1.5 text-[12px]">
      <span className="shrink-0 text-slate-400">{label}</span>
      <span className={`text-right text-slate-200 ${mono ? 'font-data tabular-nums tracking-wide' : ''}`}>{value}</span>
    </div>
  )
}

/** A headline fact with an explicit content state. A blank field is never
 * presented as a complete archive record: it is canon-unstated or awaiting
 * verification against the cited source. */
function FactRow({
  bodyId,
  field,
  label,
  value,
  lang,
}: {
  bodyId: string
  field: TrackedField
  label: string
  value: string | undefined
  lang: Lang
}) {
  const state = provenance(bodyId, field, !!value)

  if (!value) {
    const isUnstated = state === 'unstated'
    return (
      <div className="flex justify-between gap-4 border-b border-white/5 py-1.5 text-[12px]">
        <span className="shrink-0 text-slate-400">{label}</span>
        <span
          className="text-right italic text-slate-500"
          title={t(isUnstated ? 'unstatedHint' : 'unverifiedHint', lang)}
        >
          {t(isUnstated ? 'unstated' : 'unverified', lang)}
        </span>
      </div>
    )
  }

  return (
    <div className="flex justify-between gap-4 border-b border-white/5 py-1.5 text-[12px]">
      <span className="shrink-0 text-slate-400">{label}</span>
      <span className={`text-right text-slate-200 ${field === 'diameter' || field === 'population' ? 'font-data tabular-nums tracking-wide' : ''}`}>
        {value}
        {state === 'authored' && (
          <span
            title={t('authoredHint', lang)}
            className="ml-1.5 inline-block rounded border border-star-gold/20 px-1 align-middle text-[8px] uppercase tracking-wide text-star-gold/70"
          >
            {t('archiveSummary', lang)}
          </span>
        )}
        {state === undefined && (
          <span
            title={t('unverifiedHint', lang)}
            className="ml-1.5 inline-block rounded border border-sith-red/20 px-1 align-middle text-[8px] uppercase tracking-wide text-red-300/70"
          >
            {t('unverified', lang)}
          </span>
        )}
      </span>
    </div>
  )
}

export default function PlanetPanel({ body }: { body: CelestialBody }) {
  const { lang, era, setEra, legends } = useApp()
  const starred = useFavorites().includes(body.id)
  const [factIdx, setFactIdx] = useState(0)
  const [collapsed, setCollapsed] = useState(false)
  const facts = LL(body.funFacts, lang)
  const faction = factionById(body.affiliationsByEra?.[era])
  const destroyed = destroyedInEra(body, era)
  const source = sourceFor(body.id)

  const shiftEras = useMemo(() => {
    const shown = eras.filter((e) => e.id !== 'old-republic' || legends)
    const hasTransformation =
      Boolean(body.destruction) ||
      Boolean(body.renderRecipe.variantsByEra && Object.keys(body.renderRecipe.variantsByEra).length > 0) ||
      shown.some((e) => stationsForHost(body.id, e.id).length > 0)
    if (!hasTransformation) return []
    return shown.map((e) => ({
      id: e.id,
      shifted:
        destroyedInEra(body, e.id) ||
        Boolean(body.renderRecipe.variantsByEra?.[e.id]) ||
        stationsForHost(body.id, e.id).length > 0,
    }))
  }, [body, legends])

  const appearanceTitles = useMemo(
    () =>
      body.appearances
        .map((id) => mediaById(id))
        .filter(Boolean)
        .map((m) => `${L(m!.title, lang)} (${m!.year})`),
    [body, lang],
  )

  const detailMoons = body.moonsDetail ?? []
  const detailMoonNames = new Set(detailMoons.flatMap((m) => [m.names.en, m.names.tr]))
  const plainMoons = (body.moons ?? []).filter((name) => !detailMoonNames.has(name))

  const accent = faction?.color ?? '#66D9FF'
  const rotHours = getPlanetRotationHours(body.id)
  const orbDays = getPlanetOrbitalDays(body.id)

  return (
    <aside
      className="pointer-events-auto absolute left-4 top-16 z-10 max-h-[calc(100dvh-7.5rem)] w-[344px] max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-lg border border-white/10 border-l-2 bg-panel/88 p-3.5 shadow-2xl backdrop-blur-md sm:top-20 sm:p-4"
      style={{ borderLeftColor: accent }}
    >
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h1 className="font-display text-xl tracking-[0.2em] text-slate-100 sm:text-2xl">
          {L(body.names, lang).toUpperCase()}
        </h1>
        <div className="flex shrink-0 items-center gap-2">
          {body.coordinates && (
            <span className="rounded border border-holo-cyan/25 bg-holo-cyan/8 px-1.5 py-0.5 font-data text-[11px] tracking-widest text-holo-cyan tabular-nums">
              {body.coordinates}
            </span>
          )}
          <button
            onClick={() => toggleFavorite(body.id)}
            aria-pressed={starred}
            aria-label={t(starred ? 'removeFavorite' : 'addFavorite', lang)}
            title={t(starred ? 'removeFavorite' : 'addFavorite', lang)}
            className={`text-[14px] leading-none transition-colors ${
              starred ? 'text-star-gold' : 'text-slate-400 hover:text-star-gold/80'
            }`}
          >
            {starred ? '★' : '☆'}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? (lang === 'tr' ? 'Paneli aç' : 'Expand panel') : lang === 'tr' ? 'Paneli küçült' : 'Collapse panel'}
            className="rounded border border-white/10 px-1.5 py-0.5 text-[11px] text-slate-300 hover:text-holo-cyan md:hidden"
          >
            {collapsed ? '▾' : '▴'}
          </button>
        </div>
      </div>
      <div className={collapsed ? 'hidden md:block' : 'block'}>
      <Aurebesh
        text={L(body.names, 'en')}
        className="mb-2 block text-[12px] tracking-[0.3em] text-holo-cyan/45"
      />
      {body.continuity === 'legends' && (
        <span
          title={t('legendsHint', lang)}
          className="mb-2 inline-block rounded border border-star-gold/40 px-1.5 py-0.5 font-hud text-[9px] uppercase tracking-[0.3em] text-star-gold/90"
        >
          {t('legends', lang)}
        </span>
      )}
      <p className="mb-3 text-[12.5px] leading-relaxed text-slate-300/90">{L(body.desc, lang)}</p>

      {faction && (
        <div className="mb-3 inline-flex items-center gap-2 rounded border border-white/10 bg-black/35 px-2.5 py-1 text-[11px]">
          <span className="h-2 w-2 rounded-full" style={{ background: faction.color }} />
          <span className="text-slate-200">
            {t('affiliation', lang)}: {L(faction.names, lang)}
          </span>
        </div>
      )}
      {destroyed && body.destruction && (
        <div className="mb-3 rounded border border-sith-red/40 bg-sith-red/10 px-2.5 py-1.5 text-[11px] text-red-300">
          ⚠ {body.destruction.yearLabel} — {L(body.destruction.by, lang)}
        </div>
      )}

      {shiftEras.length > 0 && (
        <div className="mb-3 rounded border border-star-gold/25 bg-star-gold/5 p-2">
          <div className="mb-1.5 flex items-center gap-1.5 font-hud text-[9.5px] uppercase tracking-[0.22em] text-star-gold/90">
            <HudIcon name="sparkle" className="h-3 w-3" />
            <span>{t('eraShiftNotice', lang)}</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {shiftEras.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setEra(item.id)}
                aria-pressed={era === item.id}
                className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-hud text-[10px] tracking-wide transition-colors ${
                  era === item.id
                    ? 'border-star-gold/60 bg-star-gold/20 text-star-gold'
                    : 'border-white/10 bg-black/35 text-slate-400 hover:border-white/25 hover:text-slate-200'
                }`}
              >
                <span
                  aria-hidden
                  className={`h-1.5 w-1.5 rounded-full ${
                    item.shifted ? 'bg-sith-red' : 'bg-holo-cyan/70'
                  }`}
                />
                <span>{ERA_SHORT[item.id][lang]}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Key orbital telemetry KPI strip */}
      <div className="mb-3 grid grid-cols-3 gap-1.5">
        <div className="rounded border border-white/8 bg-black/35 px-2 py-1.5">
          <div className="font-hud text-[9px] uppercase tracking-[0.2em] text-slate-400">
            {lang === 'tr' ? 'GÜN' : 'DAY'}
          </div>
          <div className="mt-0.5 font-data text-[14px] text-slate-100 tabular-nums">
            {rotHours} {lang === 'tr' ? 'sa' : 'h'}
          </div>
        </div>
        <div className="rounded border border-white/8 bg-black/35 px-2 py-1.5">
          <div className="font-hud text-[9px] uppercase tracking-[0.2em] text-slate-400">
            {lang === 'tr' ? 'YÖRÜNGE' : 'ORBIT'}
          </div>
          <div className="mt-0.5 font-data text-[14px] text-slate-100 tabular-nums">
            {orbDays ? `${orbDays.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US')} ${lang === 'tr' ? 'g' : 'd'}` : '—'}
          </div>
        </div>
        <div className="rounded border border-white/8 bg-black/35 px-2 py-1.5">
          <div className="font-hud text-[9px] uppercase tracking-[0.2em] text-slate-400">
            {lang === 'tr' ? 'SINIF' : 'CLASS'}
          </div>
          <div className="mt-0.5 truncate font-data text-[13px] uppercase text-holo-cyan">
            {body.renderRecipe.archetype}
          </div>
        </div>
      </div>

      <div className="mb-3">
        <Row
          label={t('region', lang)}
          value={L(regions.find((r) => r.id === body.region)?.names, lang) || body.region}
        />
        <Row label={t('sector', lang)} value={body.sector} />
        <Row label={t('system', lang)} value={body.system} />
        <FactRow
          bodyId={body.id}
          field="diameter"
          label={t('diameter', lang)}
          lang={lang}
          value={body.stats?.diameterKm ? `${body.stats?.diameterKm.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US')} km` : undefined}
        />
        <Row
          label={t('rotationalPeriod', lang)}
          value={`${rotHours} ${lang === 'tr' ? 'standart saat' : 'standard hours'}`}
          mono
        />
        {orbDays && (
          <Row
            label={t('orbitalPeriod', lang)}
            value={`${orbDays.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US')} ${lang === 'tr' ? 'standart gün' : 'standard days'}`}
            mono
          />
        )}
        <FactRow
          bodyId={body.id}
          field="population"
          label={t('population', lang)}
          lang={lang}
          value={L(body.stats?.population, lang)}
        />
        <FactRow
          bodyId={body.id}
          field="government"
          label={t('government', lang)}
          lang={lang}
          value={L(body.stats?.government, lang)}
        />
        <Row label={t('climate', lang)} value={LL(body.climate, lang).join(' · ')} />
        <Row label={t('terrain', lang)} value={LL(body.terrain, lang).join(' · ')} />
        <Row
          label={t('suns', lang)}
          value={body.suns?.map((s) => s.name).join(' · ')}
        />
        {(detailMoons.length > 0 || plainMoons.length > 0 || (body.stats?.moonCount ?? 0) > 0) && (
          <div className="flex justify-between gap-4 border-b border-white/5 py-1.5 text-[12px]">
            <span className="shrink-0 text-slate-400">{t('moons', lang)}</span>
            <span className="flex flex-wrap justify-end gap-x-1.5 gap-y-0.5 text-right text-slate-200">
              {detailMoons.map((m, idx) => (
                <span key={m.id}>
                  <Link to={`/planet/${m.id}`} className="text-holo-cyan hover:underline">
                    {L(m.names, lang)}
                  </Link>
                  {(idx < detailMoons.length - 1 || plainMoons.length > 0) && ' ·'}
                </span>
              ))}
              {plainMoons.length > 0 && <span>{plainMoons.join(' · ')}</span>}
              {detailMoons.length === 0 && plainMoons.length === 0 && body.stats?.moonCount && (
                <span>{String(body.stats.moonCount)}</span>
              )}
            </span>
          </div>
        )}
      </div>

      <div className="mb-3">
        <div className="mb-1 text-[10px] uppercase tracking-[0.25em] text-slate-400">
          {t('appearances', lang)}
        </div>
        <div className="flex flex-wrap gap-1">
          {appearanceTitles.map((title) => (
            <span
              key={title}
              className="rounded-sm border border-white/8 bg-black/40 px-1.5 py-0.5 text-[10px] text-slate-400"
            >
              {title}
            </span>
          ))}
        </div>
      </div>

      <div className="mb-3 flex gap-2">
        <Link
          to={`/holocron/planet/${body.id}`}
          className="flex flex-1 items-center justify-center gap-1.5 rounded border border-holo-cyan/25 bg-holo-cyan/8 px-2.5 py-1.5 text-[11px] tracking-wide text-holo-cyan transition-colors hover:bg-holo-cyan/18"
        >
          <HudIcon name="holocron" className="h-3.5 w-3.5" />
          <span>{t('openHolocron', lang)}</span>
        </Link>
        <Link
          to={`/compare?a=${body.id}&b=${body.id === 'coruscant' ? 'tatooine' : 'coruscant'}`}
          className="flex items-center justify-center gap-1.5 rounded border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11px] tracking-wide text-slate-300 transition-colors hover:border-holo-cyan/40 hover:text-holo-cyan"
        >
          <HudIcon name="compare" className="h-3.5 w-3.5" />
          <span>{t('compare', lang)}</span>
        </Link>
      </div>

      {facts.length > 0 && (
        <button
          onClick={() => setFactIdx((factIdx + 1) % facts.length)}
          className="w-full rounded border border-star-gold/20 bg-star-gold/5 p-2.5 text-left transition-colors hover:border-star-gold/40"
        >
          <div className="mb-1 text-[10px] uppercase tracking-[0.25em] text-star-gold/80">
            {t('didYouKnow', lang)} · {factIdx + 1}/{facts.length}
          </div>
          <p className="text-[12px] leading-relaxed text-slate-300">{facts[factIdx]}</p>
        </button>
      )}

      {source?.url && (
        <a
          href={source.url}
          target="_blank"
          rel="noreferrer"
          className="mt-3 block text-[10px] tracking-wide text-slate-400 transition-colors hover:text-holo-cyan"
        >
          {t('sourceLink', lang)}: {source.source.replace('wookieepedia:', 'Wookieepedia · ')} ↗
        </a>
      )}
      </div>
    </aside>
  )
}
