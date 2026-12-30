// ShipBlueprint — SVG-based engineering schematic with coordinate drafting grid,
// scale dimension line, and labeled clickable hotspots.

import { useState } from 'react'
import { getBlueprint, type Hotspot } from '../lib/ship-blueprints'

type LangKey = 'en' | 'tr'

export default function ShipBlueprint({
  shipId,
  lang,
  lengthMeters,
  model,
}: {
  shipId: string
  lang: LangKey
  lengthMeters?: number
  model?: string
}) {
  const [activeHotspot, setActiveHotspot] = useState<Hotspot | null>(null)
  const spec = getBlueprint(shipId)

  if (!spec) {
    return (
      <div className="rounded-lg border border-white/10 bg-black/60 p-3 text-[11px] text-slate-400">
        {lang === 'tr'
          ? 'Bu gemi için arşivde şema yok.'
          : 'The archive holds no schematic for this ship.'}
      </div>
    )
  }

  return (
    <div className="relative rounded-lg border border-holo-cyan/20 bg-[#050a12]/90 p-3.5">
      {/* Blueprint header strip */}
      <div className="mb-2 flex items-center justify-between border-b border-white/8 pb-1.5 font-data text-[10px] uppercase tracking-[0.22em] text-slate-400">
        <span style={{ color: spec.color }}>
          {lang === 'tr' ? 'TEKNİK PAFTA' : 'SCHEMATIC'}
          {model ? ` // ${model}` : ''}
        </span>
        {lengthMeters ? (
          <span className="tabular-nums text-slate-300">
            LOA {lengthMeters.toLocaleString(lang)}m
          </span>
        ) : null}
      </div>

      {/* The schematic is decorative: its rings answer to the mouse only, and
          every one of them has a named button in the legend below, which is the
          control a keyboard or screen reader uses. */}
      <svg
        viewBox="0 0 220 216"
        className="mx-auto aspect-square h-auto w-full max-w-md"
        style={{ filter: `drop-shadow(0 0 12px ${spec.color}30)` }}
        aria-hidden="true"
        focusable="false"
      >
        {/* Minor & major drafting grid */}
        {[20, 40, 60, 80, 100, 120, 140, 160, 180, 200].map((v) => {
          const major = v % 40 === 0
          return (
            <g key={v}>
              <line
                x1={v}
                y1={12}
                x2={v}
                y2={192}
                stroke={spec.color}
                strokeOpacity={major ? '0.12' : '0.045'}
                strokeWidth={major ? '0.55' : '0.35'}
              />
              <line
                x1={12}
                y1={v - 8}
                x2={208}
                y2={v - 8}
                stroke={spec.color}
                strokeOpacity={major ? '0.12' : '0.045'}
                strokeWidth={major ? '0.55' : '0.35'}
              />
            </g>
          )
        })}

        {/* Corner registration brackets */}
        <g stroke={spec.color} strokeOpacity="0.45" strokeWidth="0.9" fill="none">
          <path d="M 12 22 L 12 12 L 22 12" />
          <path d="M 198 12 L 208 12 L 208 22" />
          <path d="M 12 182 L 12 192 L 22 192" />
          <path d="M 198 192 L 208 192 L 208 182" />
        </g>

        {/* Coordinate ticks */}
        {['A', 'B', 'C', 'D', 'E'].map((col, idx) => (
          <text
            key={col}
            x={30 + idx * 40}
            y={9}
            textAnchor="middle"
            fill={spec.color}
            fillOpacity="0.45"
            fontSize="4.5"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            {col}
          </text>
        ))}

        {/* Ship silhouette centered inside drafting area with clean margin */}
        <g transform="translate(18, 10) scale(0.92)">
          {spec.paths.map((d, i) => (
            <path
              key={i}
              d={d}
              fill={spec.color + '14'}
              stroke={spec.color}
              strokeWidth="1.25"
              strokeOpacity="0.82"
            />
          ))}

          {/* Active hotspot crosshair lines */}
          {activeHotspot && (
            <g stroke={spec.color} strokeOpacity="0.35" strokeWidth="0.5" strokeDasharray="2 2">
              <line x1={activeHotspot.cx} y1={10} x2={activeHotspot.cx} y2={188} />
              <line x1={2} y1={activeHotspot.cy} x2={198} y2={activeHotspot.cy} />
            </g>
          )}

          {/* Hotspot rings */}
          {spec.hotspots.map((h) => {
            const selected = activeHotspot?.id === h.id
            return (
              <g key={h.id}>
                {selected && (
                  <circle
                    cx={h.cx}
                    cy={h.cy}
                    r="11"
                    fill="none"
                    stroke={spec.color}
                    strokeWidth="0.7"
                    strokeDasharray="3 2"
                    strokeOpacity="0.85"
                  />
                )}
                <circle
                  cx={h.cx}
                  cy={h.cy}
                  r="6.5"
                  fill={selected ? spec.color + '40' : spec.color + '0a'}
                  stroke={spec.color}
                  strokeWidth="1"
                  strokeOpacity={selected ? '1' : '0.85'}
                  className="cursor-pointer"
                  onClick={() => setActiveHotspot(selected ? null : h)}
                />
                <circle
                  cx={h.cx}
                  cy={h.cy}
                  r="2"
                  fill={spec.color}
                  className="pointer-events-none"
                />
              </g>
            )
          })}
        </g>

        {/* Bottom technical dimension line */}
        {lengthMeters ? (
          <g stroke={spec.color} strokeOpacity="0.55" strokeWidth="0.6" fill={spec.color}>
            <line x1="28" y1="205" x2="192" y2="205" />
            <line x1="28" y1="201" x2="28" y2="209" />
            <line x1="192" y1="201" x2="192" y2="209" />
            <rect x="82" y="199" width="56" height="12" fill="#050a12" stroke="none" />
            <text
              x="110"
              y="207.5"
              textAnchor="middle"
              stroke="none"
              fillOpacity="0.85"
              fontSize="6"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              {lengthMeters.toLocaleString(lang)} m
            </text>
          </g>
        ) : null}
      </svg>

      {/* Hotspot tooltip */}
      <div aria-live="polite">
        {activeHotspot && (
          <div
            className="mt-2 rounded border bg-black/80 p-3"
            style={{ borderColor: spec.color + '45' }}
          >
            <div className="mb-1 font-hud text-[10px] font-bold uppercase tracking-wider" style={{ color: spec.color }}>
              {activeHotspot.label[lang]}
            </div>
            <p className="text-[11px] leading-relaxed text-slate-300">{activeHotspot.detail[lang]}</p>
          </div>
        )}
      </div>

      {/* Hotspot legend */}
      <div
        className="mt-2.5 flex flex-wrap gap-1.5 border-t border-white/8 pt-2.5"
        role="group"
        aria-label={lang === 'tr' ? 'Şema bölümleri' : 'Schematic components'}
      >
        {spec.hotspots.map((h) => {
          const selected = activeHotspot?.id === h.id
          return (
            <button
              key={h.id}
              onClick={() => setActiveHotspot(selected ? null : h)}
              aria-pressed={selected}
              className="rounded border px-2 py-0.5 font-hud text-[10px] tracking-wide transition-all"
              style={{
                color: selected ? spec.color : '#94a3b8',
                borderColor: selected ? spec.color + '66' : 'rgba(255,255,255,0.08)',
                background: selected ? spec.color + '18' : 'rgba(0,0,0,0.35)',
              }}
            >
              {h.label[lang]}
            </button>
          )
        })}
      </div>
    </div>
  )
}
