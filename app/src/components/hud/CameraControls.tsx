import type { Lang } from '../../state/app'

interface Props {
  lang: Lang
  onZoomIn: () => void
  onZoomOut: () => void
  onReset: () => void
  className?: string
}

export default function CameraControls({
  lang,
  onZoomIn,
  onZoomOut,
  onReset,
  className = 'right-4 top-20',
}: Props) {
  const tr = lang === 'tr'
  return (
    <div
      className={`pointer-events-auto absolute z-20 flex flex-col overflow-hidden rounded border border-white/10 bg-panel/85 backdrop-blur-md ${className}`}
    >
      <button
        type="button"
        onClick={onZoomIn}
        aria-label={tr ? 'Yakınlaştır' : 'Zoom in'}
        title={tr ? 'Yakınlaştır' : 'Zoom in'}
        className="px-2.5 py-1 text-[13px] text-slate-300 transition-colors hover:bg-white/5 hover:text-holo-cyan"
      >
        +
      </button>
      <button
        type="button"
        onClick={onZoomOut}
        aria-label={tr ? 'Uzaklaştır' : 'Zoom out'}
        title={tr ? 'Uzaklaştır' : 'Zoom out'}
        className="border-y border-white/10 px-2.5 py-1 text-[13px] text-slate-300 transition-colors hover:bg-white/5 hover:text-holo-cyan"
      >
        −
      </button>
      <button
        type="button"
        onClick={onReset}
        aria-label={tr ? 'Kamerayı sıfırla' : 'Reset camera'}
        title={tr ? 'Kamerayı sıfırla' : 'Reset camera'}
        className="px-2.5 py-1 text-[12px] text-slate-300 transition-colors hover:bg-white/5 hover:text-holo-cyan"
      >
        ⟲
      </button>
    </div>
  )
}
