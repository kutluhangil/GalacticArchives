// Shared frame for the document side of the archive: scrollable page, brand
// bar, language toggle, source attribution. Uses the same matte-glass HUD rail
// and monochrome SVG icon language as the 3D TopBar.

import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { sectionName } from '../lib/sections'
import { t } from '../lib/ui-strings'
import { useApp } from '../state/app'
import HudIcon from './HudIcon'

export default function HolocronChrome({ children }: { children: ReactNode }) {
  const { lang, setLang } = useApp()
  const { pathname } = useLocation()
  const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

  const navLink = (to: string, icon: Parameters<typeof HudIcon>[0]['name'], label: string, hideMobile = false) => {
    const active = pathname === to || (to !== '/' && pathname.startsWith(`${to}/`))
    return (
      <Link
        to={to}
        className={`${hideMobile ? 'hidden sm:inline-flex' : 'inline-flex'} items-center gap-1.5 rounded px-2 py-1 font-hud text-[11px] tracking-wide transition-colors ${
          active
            ? 'bg-holo-cyan/15 text-holo-cyan'
            : 'text-slate-300 hover:bg-white/5 hover:text-holo-cyan'
        }`}
      >
        <HudIcon name={icon} className="h-3.5 w-3.5 opacity-80" />
        <span>{label}</span>
      </Link>
    )
  }

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden bg-space">
      <header className="sticky top-0 z-20 border-b border-white/8 bg-space/90 backdrop-blur-md">
        <div
          className={`mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6 ${
            isTauri ? 'pl-20' : ''
          }`}
        >
          <Link
            to="/"
            className="font-display text-[15px] font-bold tracking-[0.32em] text-star-gold"
          >
            {t('brand', lang)}
          </Link>
          <div className="flex items-center gap-2">
            <nav className="flex items-center gap-0.5 rounded-lg border border-white/10 bg-panel/80 px-1 py-0.5">
              {navLink('/galaxy', 'galaxy', t('galaxy', lang))}
              {navLink('/holocron', 'holocron', t('holocron', lang))}
              {navLink('/timeline', 'timeline', sectionName('/timeline', lang), true)}
              {navLink('/hangar', 'hangar', sectionName('/hangar', lang), true)}
              {navLink('/compare', 'compare', sectionName('/compare', lang), true)}
            </nav>
            <button
              onClick={() => setLang(lang === 'tr' ? 'en' : 'tr')}
              className="rounded-lg border border-white/10 bg-panel/80 px-2 py-1 font-hud text-[11px] font-semibold tracking-wider text-slate-200 transition-colors hover:border-holo-cyan/40 hover:text-holo-cyan"
            >
              {lang === 'tr' ? 'EN' : 'TR'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-6 py-10">{children}</main>

      <footer className="mx-auto w-full max-w-5xl px-6 pb-12">
        <p className="border-t border-white/5 pt-5 font-hud text-[11px] leading-relaxed text-slate-400">
          {t('sources', lang)}
          <br />
          {t('disclaimer', lang)}
        </p>
      </footer>
    </div>
  )
}
