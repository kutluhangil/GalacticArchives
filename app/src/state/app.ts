// Global UI state: language, era, quality, view transition, clock mirrors.

import { create } from 'zustand'
import type { EraId } from '../types/lore'
import { simClock } from '../lib/sim-clock'
import { readStorage, writeStorage } from '../lib/storage'

export type Lang = 'en' | 'tr'
export type Quality = 'auto' | 'low' | 'high'
/** open -> closing -> closed -> opening -> open, driven by useFlyTo */
export type VeilPhase = 'open' | 'closing' | 'closed' | 'opening'

/** where an active tour came from: a hand-written itinerary, or a hyperlane
 *  flown end to end. Both play through the same player. */
export type TourSource = { kind: 'authored'; id: string } | { kind: 'lane'; id: string }

/** an active guided tour: which one, and how far along */
export interface TourState {
  source: TourSource
  step: number
  playing: boolean
}

interface AppState {
  lang: Lang
  era: EraId
  quality: Quality
  /** show Legends-continuity worlds on the galaxy map alongside canon */
  legends: boolean
  /** draw the canon hyperlane network across the galaxy disk */
  lanes: boolean
  /** show faction territory overlay on galaxy map */
  territory: boolean
  /** interface sound effects; the engine keeps the same value in storage */
  sfx: boolean
  /** looping per-world soundscape on planet pages; opt-in, unlike the clicks */
  ambience: boolean
  veil: VeilPhase
  tour: TourState | null
  clockSpeed: number
  clockPlaying: boolean
  setLang: (l: Lang) => void
  setEra: (e: EraId) => void
  setQuality: (q: Quality) => void
  setLegends: (v: boolean) => void
  setLanes: (v: boolean) => void
  setTerritory: (v: boolean) => void
  setSfx: (v: boolean) => void
  setAmbience: (v: boolean) => void
  setVeil: (v: VeilPhase) => void
  startTour: (source: TourSource) => void
  setTourStep: (step: number) => void
  toggleTourPlaying: () => void
  endTour: () => void
  setClockSpeed: (s: number) => void
  toggleClockPlaying: () => void
}

const storedLang = (readStorage('ga-lang') as Lang | null) ?? 'tr'
const storedEra = (readStorage('ga-era') as EraId | null) ?? 'empire'
const storedQuality = (readStorage('ga-quality') as Quality | null) ?? 'auto'
const storedLegends = readStorage('ga-legends') === '1'
// lanes are part of what the map is, so they are on until switched off
const storedLanes = readStorage('ga-lanes') !== '0'
const storedTerritory = readStorage('ga-territory') === '1'
// sound is part of the console feel, so it is on until switched off
const storedSfx = readStorage('ga-sfx') !== '0'
// a continuous sound nobody asked for is a reason to close the tab: off until chosen
const storedAmbience = readStorage('ga-ambience') === '1'
const rawSpeed = Number(readStorage('ga-clock-speed'))
const storedClockSpeed = Number.isFinite(rawSpeed) && rawSpeed > 0 ? rawSpeed : 1
const storedClockPlaying = readStorage('ga-clock-playing') !== '0'
// never boot into the Legends-only era with the layer off
const bootEra: EraId = storedEra === 'old-republic' && !storedLegends ? 'empire' : storedEra

simClock.setSpeed(storedClockSpeed)
if (!storedClockPlaying) simClock.pause()

export const useApp = create<AppState>((set, get) => ({
  lang: storedLang,
  era: bootEra,
  quality: storedQuality,
  legends: storedLegends,
  lanes: storedLanes,
  territory: storedTerritory,
  sfx: storedSfx,
  ambience: storedAmbience,
  veil: 'open',
  tour: null,
  clockSpeed: storedClockSpeed,
  clockPlaying: storedClockPlaying,
  setLang: (lang) => {
    writeStorage('ga-lang', lang)
    set({ lang })
  },
  setEra: (era) => {
    writeStorage('ga-era', era)
    set({ era })
  },
  setQuality: (quality) => {
    writeStorage('ga-quality', quality)
    set({ quality })
  },
  setLegends: (legends) => {
    writeStorage('ga-legends', legends ? '1' : '0')
    // the Old Republic era only exists with the layer on; leaving it selected
    // when the layer is switched off would strand the timeline on a hidden era
    if (!legends && get().era === 'old-republic') {
      writeStorage('ga-era', 'empire')
      set({ legends, era: 'empire' })
      return
    }
    set({ legends })
  },
  setLanes: (lanes) => {
    writeStorage('ga-lanes', lanes ? '1' : '0')
    set({ lanes })
  },
  setTerritory: (territory) => {
    writeStorage('ga-territory', territory ? '1' : '0')
    set({ territory })
  },
  setSfx: (sfxOn) => {
    // the audio engine reads this key when it is constructed, so a reload
    // respects the choice without the store having to reach it. Telling a
    // loaded engine is a dynamic import on purpose: the synthesiser is not
    // worth carrying in the first-paint chunk for a preference nobody may touch.
    writeStorage('ga-sfx', sfxOn ? '1' : '0')
    void import('../lib/audio').then((m) => m.sfx.setMuted(!sfxOn))
    set({ sfx: sfxOn })
  },
  setAmbience: (ambience) => {
    writeStorage('ga-ambience', ambience ? '1' : '0')
    set({ ambience })
  },
  setVeil: (veil) => set({ veil }),
  startTour: (source) => set({ tour: { source, step: 0, playing: true } }),
  setTourStep: (step) => {
    const tour = get().tour
    if (tour) set({ tour: { ...tour, step } })
  },
  toggleTourPlaying: () => {
    const tour = get().tour
    if (tour) set({ tour: { ...tour, playing: !tour.playing } })
  },
  endTour: () => set({ tour: null }),
  setClockSpeed: (s) => {
    simClock.setSpeed(s)
    writeStorage('ga-clock-speed', String(s))
    writeStorage('ga-clock-playing', '1')
    set({ clockSpeed: s, clockPlaying: true })
  },
  toggleClockPlaying: () => {
    const next = !get().clockPlaying
    if (next) simClock.resume()
    else simClock.pause()
    writeStorage('ga-clock-playing', next ? '1' : '0')
    set({ clockPlaying: next })
  },
}))
