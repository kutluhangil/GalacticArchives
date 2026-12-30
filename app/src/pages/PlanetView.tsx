import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import type { CelestialBody, Poi } from '../types/lore'
import { PlanetEngine, type PoiScreenPos } from '../lib/engine/planet-engine'
import { simClock } from '../lib/sim-clock'
import { loadAllPlanets, loadBody, L } from '../lib/lore'
import { pushRecent } from '../lib/collections'
import { t } from '../lib/ui-strings'
import { useApp } from '../state/app'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import TopBar from '../components/hud/TopBar'
import PlanetPanel from '../components/hud/PlanetPanel'
import TimeBar from '../components/hud/TimeBar'
import CameraControls from '../components/hud/CameraControls'
import HudIcon from '../components/HudIcon'
import { useFlyTo } from '../components/useFlyTo'
import EraDissolve from '../components/EraDissolve'
import { useEraDissolve } from '../components/useEraDissolve'
import { KesselRun, Porg } from '../components/EasterEggs'
import RecordLoadOverlay from '../components/RecordLoadOverlay'
import WebGLUnavailable from '../components/WebGLUnavailable'
import { detectRenderCompatibility, type RenderCompatibility } from '../lib/render-compatibility'
import { sfx } from '../lib/audio'

export default function PlanetView() {
  const { id = 'tatooine' } = useParams()
  const [searchParams] = useSearchParams()
  const requestedPoi = searchParams.get('poi')
  const lang = useApp((s) => s.lang)
  const era = useApp((s) => s.era)
  const ambience = useApp((s) => s.ambience)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<PlanetEngine | null>(null)
  const pending = useRef<number | null>(null)
  const [loaded, setLoaded] = useState<{ id: string; body: CelestialBody; systemHost: string } | null>(null)
  const [poiPos, setPoiPos] = useState<PoiScreenPos[]>([])
  const [activePoi, setActivePoi] = useState<Poi | null>(null)
  const [pinnedPoiId, setPinnedPoiId] = useState<string | null>(null)
  const [photoMode, setPhotoMode] = useState(false)
  const [sunAngle, setSunAngle] = useState(0)
  const [fps, setFps] = useState(0)
  const [loadError, setLoadError] = useState<{ id: string; error: unknown } | null>(null)
  const [textureError, setTextureError] = useState<{ id: string; error: Error } | null>(null)
  const [renderCompatibility, setRenderCompatibility] = useState<RenderCompatibility>(detectRenderCompatibility)
  const jump = useFlyTo()
  const dissolve = useEraDissolve()
  // keyed by id, so a route change reads as "not loaded yet" without a reset
  const body = loaded?.id === id ? loaded.body : null
  const systemHost = loaded?.id === id ? loaded.systemHost : id
  useDocumentTitle(body ? L(body.names, lang) : null)

  // the soundscape follows the world on screen; the synthesiser only loads
  // once someone has switched ambience on
  const archetype = body?.renderRecipe.archetype
  useEffect(() => {
    if (!ambience || !archetype) return
    let stop: (() => void) | undefined
    let live = true
    void import('../lib/ambience').then((m) => {
      if (!live) return
      m.startAmbience(archetype)
      stop = m.stopAmbience
    })
    return () => {
      live = false
      stop?.()
    }
  }, [ambience, archetype])

  useEffect(() => {
    let cancelled = false
    loadBody(id).then(async (b) => {
      if (cancelled) return
      pushRecent(b.id)
      // moons & stations belong to a parent system route
      let host = id
      if (b.kind === 'moon' || b.kind === 'station') {
        if (b.orbitHost) {
          host = b.orbitHost
        } else {
          const all = await loadAllPlanets()
          const parent = all.find((p) => (p.moonsDetail ?? []).some((m) => m.id === b.id))
          if (parent) host = parent.id
        }
      }
      if (!cancelled) {
        setLoaded({ id, body: b, systemHost: host })
        const matched = requestedPoi ? (b.poi ?? []).find((p) => p.id === requestedPoi) ?? null : null
        setActivePoi(matched)
        setPinnedPoiId(matched?.id ?? null)
        setSunAngle(0)
      }
    }).catch((error: unknown) => {
      if (!cancelled) setLoadError({ id, error })
    })
    return () => {
      cancelled = true
    }
  }, [id, requestedPoi])

  useEffect(() => {
    if (!body || !canvasRef.current || !renderCompatibility.supported) return
    const canvas = canvasRef.current
    let engine: PlanetEngine | null = null
    // Building the scene blocks the main thread for a couple of seconds on a
    // cold route (shader compile, geometry, texture upload). Two frames put
    // that work after the panel's first paint, so the record is readable and
    // the HUD responds while the globe assembles.
    const frame = requestAnimationFrame(() => {
      const build = requestAnimationFrame(() => {
        try {
          engine = new PlanetEngine(canvas, {
            getSimTime: () => simClock.getTime(),
            onFps: setFps,
            onPoiPositions: setPoiPos,
            onAssetError: (error) => setTextureError({ id, error }),
            onContextLost: () => setRenderCompatibility({ supported: false, reason: 'context-creation-failed' }),
          })
          engine.init(body, era)
          engineRef.current = engine
          if (requestedPoi) engine.focusPoi(requestedPoi)
          dissolve.onBuild(body.id)
        } catch {
          setRenderCompatibility({ supported: false, reason: 'context-creation-failed' })
        }
      })
      pending.current = build
    })
    return () => {
      cancelAnimationFrame(frame)
      if (pending.current !== null) cancelAnimationFrame(pending.current)
      pending.current = null
      if (!engine) return
      dissolve.onTeardown(engine)
      engineRef.current = null
      engine.dispose()
    }
    // dissolve helpers are stable refs; excluding them keeps the rebuild keyed
    // strictly to body/era
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body, era, renderCompatibility])

  // Photo mode keyboard shortcuts: H toggles cinematic HUD-free view, Escape exits it
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return
      if (e.key === 'Escape' && photoMode) {
        setPhotoMode(false)
        return
      }
      if ((e.key === 'h' || e.key === 'H') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (document.querySelector('[role="dialog"]')) return
        setPhotoMode((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [photoMode])

  const handleSunAngle = useCallback((deg: number) => {
    setSunAngle(deg)
    engineRef.current?.setSunAngleDeg(deg)
  }, [])

  const saveWallpaper = useCallback(() => {
    if (!body || !engineRef.current) return
    const dataUrl = engineRef.current.snapshot()
    if (!dataUrl) return
    sfx.playSelect()
    const img = new Image()
    img.onload = () => {
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const ctx = cv.getContext('2d')
      if (!ctx) return
      ctx.drawImage(img, 0, 0)
      // Subtle editorial archival stamp in the lower-left corner
      const pad = Math.round(cv.height * 0.04)
      const titleSize = Math.max(18, Math.round(cv.height * 0.026))
      const subSize = Math.max(11, Math.round(cv.height * 0.013))
      ctx.save()
      ctx.shadowColor = 'rgba(0,0,0,0.85)'
      ctx.shadowBlur = 10
      ctx.fillStyle = 'rgba(241,245,249,0.92)'
      ctx.font = `600 ${titleSize}px "Libre Franklin", system-ui, sans-serif`
      const title = L(body.names, lang).toLocaleUpperCase(lang)
      ctx.fillText(title, pad, cv.height - pad - subSize - 6)
      ctx.fillStyle = 'rgba(102,217,255,0.8)'
      ctx.font = `500 ${subSize}px ui-monospace, SFMono-Regular, Menlo, monospace`
      const meta = [body.coordinates, body.system, 'GALACTIC ARCHIVES'].filter(Boolean).join(' // ')
      ctx.fillText(meta.toUpperCase(), pad, cv.height - pad)
      ctx.restore()
      const a = document.createElement('a')
      a.href = cv.toDataURL('image/png')
      a.download = `${body.id}-galactic-archives.png`
      a.click()
    }
    img.src = dataUrl
  }, [body, lang])

  // leaving a world is the dive in reverse: pull back, then swap views
  const departTo = (path: string) => jump(path, () => engineRef.current?.depart() ?? 0)

  const pois = body?.poi ?? []

  return (
    <div className="relative h-full w-full overflow-hidden bg-space">
      <canvas ref={canvasRef} className="h-full w-full" />
      {dissolve.snap && (
        <EraDissolve key={dissolve.snap} src={dissolve.snap} onDone={dissolve.clear} />
      )}
      {!photoMode && <TopBar />}
      {!photoMode && body && <PlanetPanel body={body} />}
      {!photoMode && <TimeBar />}

      {/* POI pins projected onto the globe */}
      {!photoMode && pois.map((poi) => {
        const pos = poiPos.find((p) => p.id === poi.id)
        if (!pos?.visible) return null
        const open = activePoi?.id === poi.id
        const pinned = pinnedPoiId === poi.id
        return (
          <button
            key={poi.id}
            type="button"
            style={{ left: pos.x, top: pos.y }}
            aria-expanded={open}
            aria-label={L(poi.names, lang)}
            onClick={() => {
              sfx.playSelect()
              if (pinned) {
                setPinnedPoiId(null)
                setActivePoi(null)
              } else {
                setPinnedPoiId(poi.id)
                setActivePoi(poi)
                engineRef.current?.focusPoi(poi.id)
              }
            }}
            onFocus={() => setActivePoi(poi)}
            onMouseEnter={() => {
              if (!pinnedPoiId) setActivePoi(poi)
            }}
            onMouseLeave={() => {
              if (!pinnedPoiId) setActivePoi((cur) => (cur?.id === poi.id ? null : cur))
            }}
            className="absolute z-10 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus:outline-hidden focus:ring-2 focus:ring-holo-cyan/70"
          >
            <span
              className={`block h-2.5 w-2.5 rounded-full border border-holo-cyan bg-holo-cyan/35 shadow-[0_0_10px_rgba(102,217,255,0.9)] transition-transform ${
                open ? 'scale-150 bg-holo-cyan' : 'hover:scale-150'
              }`}
            />
            {open && (
              <>
                <span
                  aria-hidden
                  className="pointer-events-none absolute left-5 top-1/2 h-px w-4 -translate-y-1/2 bg-holo-cyan/60"
                />
                <span className="absolute left-9 top-1/2 z-20 w-56 -translate-y-1/2 rounded border border-holo-cyan/35 bg-panel/95 p-2.5 text-left shadow-xl backdrop-blur-md">
                  <span className="block font-hud text-[11px] font-semibold uppercase tracking-wider text-holo-cyan">
                    {L(poi.names, lang)}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-slate-300">
                    {L(poi.blurb, lang)}
                  </span>
                </span>
              </>
            )}
          </button>
        )
      })}

      {/* Camera zoom & reset controls */}
      {!photoMode && (
        <CameraControls
          lang={lang}
          onZoomIn={() => engineRef.current?.zoomBy(0.8)}
          onZoomOut={() => engineRef.current?.zoomBy(1.25)}
          onReset={() => {
            setSunAngle(0)
            setPinnedPoiId(null)
            engineRef.current?.resetView()
          }}
        />
      )}

      {!photoMode && (
        <div className="pointer-events-auto absolute bottom-4 right-4 z-20 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              sfx.playHover()
              setPhotoMode(true)
            }}
            title={`${t('photoMode', lang)} (H)`}
            className="inline-flex items-center gap-1.5 rounded border border-white/10 bg-panel/80 px-2.5 py-1.5 text-[12px] tracking-wide text-slate-300 backdrop-blur-md transition-colors hover:border-holo-cyan/50 hover:text-holo-cyan"
          >
            <HudIcon name="camera" className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('photoMode', lang)}</span>
          </button>
          <button
            onClick={() => departTo(`/system/${systemHost}`)}
            className="rounded border border-white/10 bg-panel/80 px-3 py-1.5 text-[12px] tracking-wide text-slate-200 backdrop-blur-md transition-colors hover:border-holo-cyan/50 hover:text-holo-cyan"
          >
            ◇ {t('enterSystem', lang)}
          </button>
        </div>
      )}

      {/* Photo / Cinematic floating control bar */}
      {photoMode && body && (
        <div className="pointer-events-auto absolute bottom-5 left-1/2 z-20 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-nowrap items-center gap-2.5 overflow-x-auto whitespace-nowrap rounded-lg border border-holo-cyan/25 bg-panel/85 px-3 py-1.5 shadow-2xl backdrop-blur-md">
          <label className="flex items-center gap-2 text-[11px] text-slate-300">
            <HudIcon name="sun" className="h-3.5 w-3.5 text-star-gold" />
            <span className="font-hud text-[10px] uppercase tracking-[0.2em] text-slate-400">
              {t('sunAngle', lang)}
            </span>
            <input
              type="range"
              min={-180}
              max={180}
              step={1}
              value={sunAngle}
              onChange={(e) => handleSunAngle(Number(e.target.value))}
              aria-label={t('sunAngle', lang)}
              className="h-1 w-28 accent-holo-cyan sm:w-36"
            />
            <button
              type="button"
              onClick={() => handleSunAngle(0)}
              className="w-10 text-right font-data text-[11px] text-holo-cyan tabular-nums hover:underline"
              title="Reset 0°"
            >
              {sunAngle > 0 ? `+${sunAngle}°` : `${sunAngle}°`}
            </button>
          </label>
          <span className="h-4 w-px bg-white/10" aria-hidden />
          <button
            type="button"
            onClick={saveWallpaper}
            className="inline-flex items-center gap-1.5 rounded border border-holo-cyan/40 bg-holo-cyan/12 px-2.5 py-1 font-hud text-[10px] uppercase tracking-wider text-holo-cyan transition-colors hover:bg-holo-cyan/25"
          >
            <HudIcon name="download" className="h-3.5 w-3.5" />
            <span>{t('saveWallpaper', lang)}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.playHover()
              setPhotoMode(false)
            }}
            className="inline-flex items-center gap-1.5 rounded border border-white/12 bg-black/40 px-2.5 py-1 font-hud text-[10px] uppercase tracking-wider text-slate-200 transition-colors hover:border-white/30"
          >
            <HudIcon name="eye" className="h-3.5 w-3.5" />
            <span>{t('exitPhotoMode', lang)}</span>
            <kbd className="rounded bg-white/10 px-1 text-[9px] text-slate-400">H</kbd>
          </button>
        </div>
      )}

      {!photoMode && id === 'kessel' && <KesselRun />}
      {!photoMode && id === 'ahch-to' && <Porg />}

      {!photoMode && (
        <div className="pointer-events-none hidden absolute bottom-4 left-4 z-10 text-[10px] tracking-wider text-slate-400 sm:block">
          {t('dragHint', lang)} · {Math.round(fps)} fps
        </div>
      )}

      {!body && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-space">
          <RecordLoadOverlay error={loadError?.id === id ? loadError.error : undefined} lang={lang} />
        </div>
      )}

      {textureError?.id === id && body && (
        <div role="alert" className="absolute bottom-12 left-4 z-30 max-w-sm rounded border border-holo-red/40 bg-panel/95 p-3 text-xs text-slate-300 backdrop-blur-sm">
          <span className="font-semibold text-holo-red">{t('textureErrorTitle', lang)}</span>{' '}
          {textureError.error.message}
        </div>
      )}
      {!renderCompatibility.supported && (
        <WebGLUnavailable lang={lang} onRetry={() => setRenderCompatibility(detectRenderCompatibility())} />
      )}
    </div>
  )
}
