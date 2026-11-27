import { useState } from 'react'
import { useApp } from '../state/app'
import Aurebesh from './Aurebesh'
import { sfx } from '../lib/audio'
import ModalShell from './ModalShell'
import { useLater } from '../hooks/useLater'

const AUREBESH_ALPHABET: [string, string][] = [
  ['A', 'Aurek'], ['B', 'Besh'], ['C', 'Cresh'], ['D', 'Dorn'],
  ['E', 'Esk'], ['F', 'Forn'], ['G', 'Grek'], ['H', 'Herf'],
  ['I', 'Isk'], ['J', 'Jenth'], ['K', 'Krill'], ['L', 'Leth'],
  ['M', 'Mern'], ['N', 'Nern'], ['O', 'Osk'], ['P', 'Peth'],
  ['Q', 'Qek'], ['R', 'Resh'], ['S', 'Senth'], ['T', 'Trill'],
  ['U', 'Usk'], ['V', 'Vev'], ['W', 'Wesk'], ['X', 'Xesh'],
  ['Y', 'Yirt'], ['Z', 'Zerek'],
]

export default function AurebeshTranslator({ onClose }: { onClose: () => void }) {
  const lang = useApp((s) => s.lang)
  const [text, setText] = useState('May the Force be with you')
  const [copied, setCopied] = useState(false)
  const [showChart, setShowChart] = useState(false)
  const later = useLater()

  const handleCopy = () => {
    sfx.playSelect()
    // the clipboard can refuse (permission, insecure context): only claim a copy that landed
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopied(true)
        later(() => setCopied(false), 2000)
      })
      .catch(() => {})
  }

  return (
    <ModalShell
      title={`🔤 ${lang === 'tr' ? 'AUREBESH ÇEVİRMENİ' : 'AUREBESH TRANSLATOR'}`}
      onClose={onClose}
      accent="star-gold"
      panelClassName="max-w-xl"
    >
      <div className="mt-4">
        <div className="mb-4">
          <label htmlFor="aurebesh-input" className="mb-1.5 block font-hud text-[11px] uppercase tracking-[0.25em] text-slate-400">
            {lang === 'tr' ? 'Metin Girin' : 'Enter Text'}
          </label>
          <input
            id="aurebesh-input"
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={lang === 'tr' ? 'Standart metin yazın...' : 'Type standard text...'}
            className="w-full rounded border border-white/10 bg-black/50 px-3 py-2 text-[14px] text-slate-100 outline-hidden transition-colors focus:border-holo-cyan/70"
          />
        </div>

        <div className="mb-4 rounded border border-holo-cyan/20 bg-black/60 p-4">
          <div className="mb-1 text-[10px] uppercase tracking-[0.25em] text-holo-cyan/70">
            {lang === 'tr' ? 'Aurebesh Çıktısı' : 'Aurebesh Output'}
          </div>
          <div className="min-h-12 overflow-x-auto py-2">
            <Aurebesh
              text={text || ' '}
              className="text-xl tracking-[0.25em] text-holo-cyan"
            />
          </div>
        </div>

        <div className="mb-4">
          <button
            type="button"
            onClick={() => {
              sfx.playHover()
              setShowChart((v) => !v)
            }}
            aria-expanded={showChart}
            className="font-hud text-[10.5px] uppercase tracking-wider text-slate-400 hover:text-holo-cyan transition-colors"
          >
            {showChart
              ? (lang === 'tr' ? '▾ Aurebesh Glif Tablosunu Gizle' : '▾ Hide Aurebesh Glyph Chart')
              : (lang === 'tr' ? '▸ 26 Harfli Aurebesh Glif Tablosu' : '▸ 26-Letter Aurebesh Glyph Chart')}
          </button>

          {showChart && (
            <div className="mt-2 grid grid-cols-6 gap-1.5 rounded border border-white/10 bg-black/40 p-2.5 sm:grid-cols-7">
              {AUREBESH_ALPHABET.map(([ch, glyphName]) => (
                <button
                  key={ch}
                  type="button"
                  title={`${ch} (${glyphName})`}
                  onClick={() => {
                    sfx.playHover()
                    setText((prev) => prev + ch.toLowerCase())
                  }}
                  className="flex flex-col items-center rounded border border-white/10 bg-black/50 px-1 py-1.5 transition-colors hover:border-holo-cyan/50 hover:bg-holo-cyan/10"
                >
                  <span className="font-aurebesh text-base text-holo-cyan leading-none">{ch}</span>
                  <span className="mt-1 font-hud text-[9px] text-slate-400">{ch} · {glyphName}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={handleCopy}
            className="rounded border border-holo-cyan/40 bg-holo-cyan/15 px-4 py-2 font-hud text-[11px] tracking-wider text-holo-cyan transition-colors hover:bg-holo-cyan/30"
          >
            {copied
              ? lang === 'tr'
                ? '✓ KOPYALANDI'
                : '✓ COPIED'
              : lang === 'tr'
                ? 'METNİ KOPYALA'
                : 'COPY TEXT'}
          </button>
        </div>
      </div>
    </ModalShell>
  )
}
