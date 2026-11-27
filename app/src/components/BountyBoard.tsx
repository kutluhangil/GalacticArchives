// The Guild board: canon contracts pinned to the worlds where they turned.
// Postings for the selected era come first; each links to its world page.

import { useEffect, useState } from 'react'
import { useApp } from '../state/app'
import { L, loadBounties, mediaById } from '../lib/lore'
import type { Bounty } from '../types/lore'
import { sfx } from '../lib/audio'
import ModalShell from './ModalShell'
import SourceLink from './SourceLink'

const STATUS: Record<Bounty['status'], { en: string; tr: string; cls: string }> = {
  delivered: { en: 'DELIVERED', tr: 'TESLİM EDİLDİ', cls: 'border-emerald-500/50 text-emerald-300' },
  failed: { en: 'FAILED', tr: 'BAŞARISIZ', cls: 'border-red-500/50 text-red-300' },
  abandoned: { en: 'CONTRACT BROKEN', tr: 'SÖZLEŞME BOZULDU', cls: 'border-star-gold/50 text-star-gold' },
}

/** `onGo` belongs to the caller: closing this board unmounts it, which would
 *  cancel a flight scheduled from inside */
export default function BountyBoard({ onClose, onGo }: { onClose: () => void; onGo: (planetId: string) => void }) {
  const { lang, era } = useApp()
  const tr = lang === 'tr'
  const [bounties, setBounties] = useState<Bounty[]>([])
  const [loadError, setLoadError] = useState(false)
  const [statusFilter, setStatusFilter] = useState<'all' | Bounty['status']>('all')
  const [eraOnly, setEraOnly] = useState(false)

  useEffect(() => {
    let cancelled = false
    loadBounties()
      .then((list) => {
        if (!cancelled) setBounties(list)
      })
      .catch(() => {
        if (!cancelled) setLoadError(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // the current era's postings lead; the rest keep their chronological order
  const ordered = [...bounties.filter((b) => b.era === era), ...bounties.filter((b) => b.era !== era)]
    .filter((b) => (statusFilter === 'all' || b.status === statusFilter) && (!eraOnly || b.era === era))

  return (
    <ModalShell title={`🎯 ${tr ? 'LONCA ÖDÜL PANOSU' : 'GUILD BOUNTY BOARD'}`} onClose={onClose} panelClassName="max-w-3xl" accent="star-gold">
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-hud text-[10px]">
        <div role="group" aria-label={tr ? 'Duruma göre süz' : 'Filter by status'} className="flex flex-wrap gap-1">
          {(['all', 'delivered', 'failed', 'abandoned'] as const).map((st) => (
            <button
              key={st}
              type="button"
              aria-pressed={statusFilter === st}
              onClick={() => {
                sfx.playHover()
                setStatusFilter(st)
              }}
              className={`rounded border px-2 py-0.5 uppercase tracking-wider transition-colors ${
                statusFilter === st
                  ? 'border-star-gold/50 bg-star-gold/15 text-star-gold'
                  : 'border-white/10 text-slate-400 hover:text-slate-200'
              }`}
            >
              {st === 'all' ? (tr ? 'HEPSİ' : 'ALL') : STATUS[st][lang]}
            </button>
          ))}
        </div>

        <button
          type="button"
          aria-pressed={eraOnly}
          onClick={() => {
            sfx.playHover()
            setEraOnly((v) => !v)
          }}
          className={`rounded border px-2 py-0.5 uppercase tracking-wider transition-colors ${
            eraOnly
              ? 'border-holo-cyan/50 bg-holo-cyan/15 text-holo-cyan'
              : 'border-white/10 text-slate-400 hover:text-slate-200'
          }`}
        >
          {tr ? 'Yalnızca Seçili Dönem' : 'Current Era Only'}
        </button>
      </div>

      {loadError ? (
        <p className="mt-4 rounded border border-red-400/20 bg-red-950/20 px-3 py-2 text-xs text-red-300">
          {tr ? 'Ödül ilanları yüklenemedi.' : 'Could not load guild bounties.'}
        </p>
      ) : ordered.length === 0 && bounties.length > 0 ? (
        <p className="py-10 text-center font-hud text-xs text-slate-400">
          {tr ? 'Bu filtreyle eşleşen ödül sözleşmesi yok.' : 'No guild contracts match this filter.'}
        </p>
      ) : (
      <ul className="mt-4 grid max-h-[60vh] gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
        {ordered.map((b) => {
          const status = STATUS[b.status]
          return (
            <li
              key={b.id}
              className={`flex flex-col gap-2 rounded-lg border bg-black/40 p-3 font-hud ${
                b.era === era ? 'border-star-gold/40' : 'border-white/10'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[9px] tracking-[0.3em] text-slate-400">{tr ? 'HEDEF' : 'TARGET'}</p>
                  <h3 className="font-display text-[15px] tracking-wide text-slate-100">{L(b.target, lang)}</h3>
                </div>
                <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] tracking-widest ${status.cls}`}>
                  {status[lang]}
                </span>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[11px]">
                <dt className="text-slate-400">{tr ? 'Müşteri' : 'Client'}</dt>
                <dd className="text-slate-300">{L(b.client, lang)}</dd>
                <dt className="text-slate-400">{tr ? 'Avcılar' : 'Hunters'}</dt>
                <dd className="text-slate-300">{L(b.hunters, lang)}</dd>
                <dt className="text-slate-400">{tr ? 'Yıl' : 'Year'}</dt>
                <dd className="text-slate-300 tabular-nums">{b.yearLabel}</dd>
                {b.reward && (
                  <>
                    <dt className="text-slate-400">{tr ? 'Ödül' : 'Reward'}</dt>
                    <dd className="text-star-gold">{L(b.reward, lang)}</dd>
                  </>
                )}
              </dl>
              <p className="text-[11.5px] leading-relaxed text-slate-400">{L(b.desc, lang)}</p>
              <div className="mt-auto flex flex-wrap items-center gap-2 text-[10px]">
                <button
                  type="button"
                  onClick={() => {
                    sfx.playSelect()
                    onClose()
                    onGo(b.planetId)
                  }}
                  className="rounded border border-holo-cyan/40 px-2 py-0.5 text-holo-cyan hover:bg-holo-cyan/15"
                >
                  ◉ {tr ? 'Dünyaya git' : 'Go to world'}
                </button>
                {b.appearances.map((id) => (
                  <span key={id} className="rounded border border-white/10 px-1.5 py-0.5 text-slate-400">
                    {mediaById(id) ? L(mediaById(id)!.title, lang) : id}
                  </span>
                ))}
                <SourceLink source={b.source} />
              </div>
            </li>
          )
        })}
      </ul>
      )}
    </ModalShell>
  )
}
