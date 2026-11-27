// ⌘K command palette: fuzzy search over planets (TR+EN names) and characters,
// jumping straight to the matching world through hyperspace. Mounted only
// while open — see CommandPaletteHost.

import { useEffect, useMemo, useState } from 'react'
import { Command } from 'cmdk'
import type {
  ArsenalItem,
  Battle,
  BestiaryCreature,
  CelestialBody,
  Character,
  Droid,
  Organization,
  Species,
  Starship,
} from '../types/lore'
import {
  L,
  loadAllBodies,
  loadArsenal,
  loadBattles,
  loadBestiary,
  loadCharacters,
  loadDroids,
  loadOrganizations,
  loadSpecies,
  loadStarships,
  regions,
  sectorShort,
} from '../lib/lore'
import { t } from '../lib/ui-strings'
import { useApp } from '../state/app'
import ModalShell from './ModalShell'
import { useFlyTo } from './useFlyTo'

export default function CommandPalette({ onClose }: { onClose: () => void }) {
  const lang = useApp((s) => s.lang)
  const legends = useApp((s) => s.legends)
  const [bodies, setBodies] = useState<CelestialBody[]>([])
  const [characters, setCharacters] = useState<Character[]>([])
  const [starships, setStarships] = useState<Starship[]>([])
  const [battles, setBattles] = useState<Battle[]>([])
  const [species, setSpecies] = useState<Species[]>([])
  const [droids, setDroids] = useState<Droid[]>([])
  const [arsenal, setArsenal] = useState<ArsenalItem[]>([])
  const [bestiary, setBestiary] = useState<BestiaryCreature[]>([])
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [region, setRegion] = useState<string>('')
  const jump = useFlyTo()

  useEffect(() => {
    let cancelled = false
    Promise.all([
      loadAllBodies(),
      loadCharacters(),
      loadStarships(),
      loadBattles(),
      loadSpecies(),
      loadDroids(),
      loadArsenal(),
      loadBestiary(),
      loadOrganizations(),
    ])
      .then(([b, c, sh, bt, sp, dr, ar, bs, org]) => {
        if (cancelled) return
        setBodies(b)
        setCharacters(c)
        setStarships(sh)
        setBattles(bt)
        setSpecies(sp)
        setDroids(dr)
        setArsenal(ar)
        setBestiary(bs)
        setOrganizations(org)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  // Legends worlds surface in search only when the layer is switched on
  const visibleBodies = useMemo(
    () => bodies.filter((p) => legends || p.continuity !== 'legends'),
    [bodies, legends],
  )

  // regions that actually have visible worlds, in canonical order
  const activeRegions = useMemo(
    () => regions.filter((r) => visibleBodies.some((p) => p.region === r.id)),
    [visibleBodies],
  )
  const shownBodies = useMemo(
    () => (region ? visibleBodies.filter((p) => p.region === region) : visibleBodies),
    [visibleBodies, region],
  )

  const go = (path: string) => {
    onClose()
    jump(path)
  }

  const groupClass =
    '**:[[cmdk-group-heading]]:px-2 **:[[cmdk-group-heading]]:py-1.5 **:[[cmdk-group-heading]]:text-[10px] **:[[cmdk-group-heading]]:uppercase **:[[cmdk-group-heading]]:tracking-[0.25em] **:[[cmdk-group-heading]]:text-slate-400'
  const itemClass =
    'flex cursor-pointer items-center justify-between gap-3 rounded px-3 py-2 text-[13px] text-slate-200 aria-selected:bg-holo-cyan/15 aria-selected:text-holo-cyan'

  return (
    <ModalShell
      onClose={onClose}
      hideHeader
      ariaLabel={t('search', lang)}
      overlayClassName="items-start justify-center bg-black/60 p-4 pt-[16vh] backdrop-blur-xs"
      panelClassName="max-w-[560px] p-0 overflow-hidden rounded-lg border-holo-cyan/25 bg-panel/95 shadow-[0_0_40px_rgba(102,217,255,0.15)]"
    >
      <Command label={t('search', lang)}>
        <Command.Input
          autoFocus
          placeholder={t('searchPlaceholder', lang)}
          className="w-full border-b border-white/10 bg-transparent px-4 py-3 text-[14px] text-slate-100 outline-hidden placeholder:text-slate-400"
        />
        <div className="flex gap-1 overflow-x-auto border-b border-white/5 px-2 py-1.5">
          <button
            type="button"
            onClick={() => setRegion('')}
            className={`shrink-0 rounded px-2 py-0.5 text-[10.5px] tracking-wide transition-colors ${
              region === ''
                ? 'bg-holo-cyan/20 text-holo-cyan'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t('allRegions', lang)}
          </button>
          {activeRegions.map((r) => (
            <button
              type="button"
              key={r.id}
              onClick={() => setRegion((cur) => (cur === r.id ? '' : r.id))}
              className={`shrink-0 rounded px-2 py-0.5 text-[10.5px] tracking-wide transition-colors ${
                region === r.id
                  ? 'bg-holo-cyan/20 text-holo-cyan'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {L(r.names, lang)}
            </button>
          ))}
        </div>
        <Command.List className="max-h-[48vh] overflow-y-auto p-2">
          <Command.Empty className="px-3 py-6 text-center text-[12px] text-slate-400">
            {t('noResults', lang)}
          </Command.Empty>
          <Command.Group heading={t('planets', lang)} className={groupClass}>
            {shownBodies.map((p) => (
              <Command.Item
                key={`body-${p.id}`}
                // the sector rides in the search value, so typing "Arkanis"
                // gathers the three worlds canon puts in that sector — the
                // one grouping the map cannot draw, since no canon borders
                // exist to trace
                value={`${p.names.en} ${p.names.tr} ${p.id}${p.sector ? ` ${p.sector}` : ''}`}
                onSelect={() => go(`/planet/${p.id}`)}
                className={itemClass}
              >
                <span>{L(p.names, lang)}</span>
                <span className="shrink-0 text-[10px] tracking-widest text-slate-400">
                  {p.kind === 'moon' ? `${lang === 'tr' ? 'Uydu' : 'Moon'} · ` : p.kind === 'station' ? `${lang === 'tr' ? 'İstasyon' : 'Station'} · ` : ''}
                  {L(regions.find((r) => r.id === p.region)?.names, lang)}
                  {p.sector ? ` · ${sectorShort(p.sector)}` : ''}
                  {p.coordinates ? ` · ${p.coordinates}` : ''}
                </span>
              </Command.Item>
            ))}
          </Command.Group>
          {/* a region filter is planet-specific, so non-world entries step aside */}
          {!region && (
            <>
              <Command.Group heading={t('charactersGroup', lang)} className={groupClass}>
                {characters.map((c) => (
                  <Command.Item
                    key={`char-${c.id}`}
                    value={`${c.names.en} ${c.names.tr} ${c.id}`}
                    onSelect={() => go(`/holocron/character/${c.id}`)}
                    className={itemClass}
                  >
                    <span>{L(c.names, lang)}</span>
                    <span className="text-[10px] tracking-widest text-slate-400">
                      {L(c.species, lang)}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>

              <Command.Group heading={lang === 'tr' ? 'Yıldız Gemileri' : 'Starships'} className={groupClass}>
                {starships.map((s) => (
                  <Command.Item
                    key={`ship-${s.id}`}
                    value={`${s.names.en} ${s.names.tr} ${s.model} ${s.id}`}
                    onSelect={() => go(`/hangar?ship=${s.id}`)}
                    className={itemClass}
                  >
                    <span>{L(s.names, lang)}</span>
                    <span className="text-[10px] tracking-widest text-slate-400">{s.model}</span>
                  </Command.Item>
                ))}
              </Command.Group>

              <Command.Group heading={lang === 'tr' ? 'Savaşlar' : 'Battles'} className={groupClass}>
                {battles.map((b) => (
                  <Command.Item
                    key={`battle-${b.id}`}
                    value={`${b.names.en} ${b.names.tr} ${b.id} ${b.yearLabel}`}
                    onSelect={() => go(`/holocron?q=${encodeURIComponent(L(b.names, lang))}`)}
                    className={itemClass}
                  >
                    <span>{L(b.names, lang)}</span>
                    <span className="text-[10px] tracking-widest text-slate-400">{b.yearLabel}</span>
                  </Command.Item>
                ))}
              </Command.Group>

              <Command.Group heading={lang === 'tr' ? 'Türler' : 'Species'} className={groupClass}>
                {species.map((sp) => (
                  <Command.Item
                    key={`species-${sp.id}`}
                    value={`${sp.names.en} ${sp.names.tr} ${sp.id}`}
                    onSelect={() => go(`/holocron?q=${encodeURIComponent(L(sp.names, lang))}`)}
                    className={itemClass}
                  >
                    <span>{L(sp.names, lang)}</span>
                    <span className="text-[10px] tracking-widest text-slate-400">{L(sp.homeworldName, lang)}</span>
                  </Command.Item>
                ))}
              </Command.Group>

              <Command.Group heading={lang === 'tr' ? 'Droidler' : 'Droids'} className={groupClass}>
                {droids.map((d) => (
                  <Command.Item
                    key={`droid-${d.id}`}
                    value={`${d.names.en} ${d.names.tr} ${d.model} ${d.id}`}
                    onSelect={() => go(`/holocron?q=${encodeURIComponent(L(d.names, lang))}`)}
                    className={itemClass}
                  >
                    <span>{L(d.names, lang)}</span>
                    <span className="text-[10px] tracking-widest text-slate-400">{d.model}</span>
                  </Command.Item>
                ))}
              </Command.Group>

              <Command.Group heading={lang === 'tr' ? 'Cephanelik' : 'Arsenal'} className={groupClass}>
                {arsenal.map((a) => (
                  <Command.Item
                    key={`arsenal-${a.id}`}
                    value={`${a.names.en} ${a.names.tr} ${a.id}`}
                    onSelect={() => go(`/holocron?q=${encodeURIComponent(L(a.names, lang))}`)}
                    className={itemClass}
                  >
                    <span>{L(a.names, lang)}</span>
                    <span className="text-[10px] tracking-widest text-slate-400">{L(a.categoryName, lang)}</span>
                  </Command.Item>
                ))}
              </Command.Group>

              <Command.Group heading={lang === 'tr' ? 'Canavarlar & Fauna' : 'Bestiary'} className={groupClass}>
                {bestiary.map((bs) => (
                  <Command.Item
                    key={`bestiary-${bs.id}`}
                    value={`${bs.names.en} ${bs.names.tr} ${bs.id}`}
                    onSelect={() => go(`/holocron?q=${encodeURIComponent(L(bs.names, lang))}`)}
                    className={itemClass}
                  >
                    <span>{L(bs.names, lang)}</span>
                    <span className="text-[10px] tracking-widest text-slate-400">{L(bs.homeworld, lang)}</span>
                  </Command.Item>
                ))}
              </Command.Group>

              <Command.Group heading={lang === 'tr' ? 'Teşkilatlar' : 'Organizations'} className={groupClass}>
                {organizations.map((org) => (
                  <Command.Item
                    key={`org-${org.id}`}
                    value={`${org.names.en} ${org.names.tr} ${org.id}`}
                    onSelect={() => go(`/holocron?q=${encodeURIComponent(L(org.names, lang))}`)}
                    className={itemClass}
                  >
                    <span>{L(org.names, lang)}</span>
                    <span className="text-[10px] tracking-widest text-slate-400">{L(org.typeName, lang)}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            </>
          )}
        </Command.List>
      </Command>
    </ModalShell>
  )
}
