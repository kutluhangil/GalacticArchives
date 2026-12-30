// Styled native <select> wrapper: preserves 100% browser/mobile accessibility
// and Playwright `combobox` / `selectOption()` semantics while replacing raw OS
// dropdown chrome with the dark Star Wars HUD surface and monochrome chevron.

import type { SelectHTMLAttributes } from 'react'
import HudIcon from './HudIcon'

export default function HudSelect({
  className = '',
  wrapperClassName = '',
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { wrapperClassName?: string }) {
  return (
    <span className={`group relative inline-flex items-center ${wrapperClassName}`}>
      <select
        {...props}
        className={`appearance-none rounded border border-white/12 bg-panel/90 py-1.5 pl-3 pr-8 text-[12px] text-slate-200 outline-hidden transition-colors hover:border-holo-cyan/40 focus:border-holo-cyan/70 focus-visible:ring-1 focus-visible:ring-holo-cyan/50 ${className}`}
      >
        {children}
      </select>
      <span className="pointer-events-none absolute right-2.5 text-slate-400 transition-colors group-hover:text-holo-cyan">
        <HudIcon name="chevron" className="h-3.5 w-3.5" />
      </span>
    </span>
  )
}
