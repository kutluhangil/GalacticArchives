#!/usr/bin/env node
// Generates tactical orbital engagement battle cards (800x450 WebP) in
// public/battles/ by compositing each battle's planet card with a unified
// holotable targeting HUD and turbolaser vector overlay.
//
// Usage:
//   node scripts/build-battle-assets.mjs        # builds missing battle cards
//   node scripts/build-battle-assets.mjs --all  # rebuilds all configured cards

import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CARDS_DIR = join(ROOT, 'public', 'cards')
const OUT_DIR = join(ROOT, 'public', 'battles')
const WIDTH = 800
const HEIGHT = 450
const REBUILD_ALL = process.argv.includes('--all')

const BATTLES = [
  {
    id: 'battle-of-christophsis',
    planetId: 'christophsis',
    header: 'TACTICAL ENGAGEMENT // 22 BBY // CRYSTAL CITY BLOCKADE',
    accent: '#38bdf8',
    reticle: { cx: 410, cy: 222, r: 74 },
    beams: [
      { x1: 148, y1: 318, x2: 392, y2: 228, color: '#38bdf8' },
      { x1: 422, y1: 214, x2: 594, y2: 146, color: '#38bdf8' },
      { x1: 245, y1: 162, x2: 472, y2: 196, color: '#ef4444' },
      { x1: 432, y1: 286, x2: 652, y2: 240, color: '#ef4444' },
    ],
  },
  {
    id: 'battle-of-utapau',
    planetId: 'utapau',
    header: 'TACTICAL ENGAGEMENT // 19 BBY // PAU CITY SINKHOLE',
    accent: '#f59e0b',
    reticle: { cx: 402, cy: 228, r: 74 },
    beams: [
      { x1: 130, y1: 344, x2: 386, y2: 234, color: '#38bdf8' },
      { x1: 232, y1: 168, x2: 468, y2: 204, color: '#ef4444' },
      { x1: 426, y1: 224, x2: 610, y2: 150, color: '#ef4444' },
      { x1: 414, y1: 302, x2: 636, y2: 256, color: '#22c55e' },
    ],
  },
  {
    id: 'battle-of-kashyyyk',
    planetId: 'kashyyyk',
    header: 'TACTICAL ENGAGEMENT // 19 BBY // KACHIRHO SHORELINE',
    accent: '#22c55e',
    reticle: { cx: 406, cy: 220, r: 74 },
    beams: [
      { x1: 118, y1: 266, x2: 388, y2: 214, color: '#22c55e' },
      { x1: 392, y1: 248, x2: 598, y2: 178, color: '#38bdf8' },
      { x1: 256, y1: 336, x2: 472, y2: 274, color: '#ef4444' },
      { x1: 446, y1: 312, x2: 656, y2: 268, color: '#ef4444' },
    ],
  },
  {
    id: 'liberation-of-lothal',
    planetId: 'lothal',
    header: 'TACTICAL ENGAGEMENT // 1 ABY // IMPERIAL DOME SIEGE',
    accent: '#eab308',
    reticle: { cx: 414, cy: 222, r: 74 },
    beams: [
      { x1: 138, y1: 218, x2: 392, y2: 186, color: '#38bdf8' },
      { x1: 272, y1: 326, x2: 474, y2: 262, color: '#22c55e' },
      { x1: 404, y1: 230, x2: 616, y2: 294, color: '#ef4444' },
      { x1: 252, y1: 248, x2: 454, y2: 198, color: '#ef4444' },
    ],
  },
  {
    id: 'battle-of-starkiller-base',
    planetId: 'ilum',
    header: 'TACTICAL ENGAGEMENT // 34 ABY // THERMAL OSCILLATOR',
    accent: '#ef4444',
    reticle: { cx: 408, cy: 226, r: 76 },
    beams: [
      { x1: 92, y1: 332, x2: 394, y2: 234, color: '#ef4444' },
      { x1: 412, y1: 224, x2: 562, y2: 170, color: '#38bdf8' },
      { x1: 226, y1: 162, x2: 452, y2: 198, color: '#22c55e' },
      { x1: 382, y1: 306, x2: 632, y2: 256, color: '#ef4444' },
    ],
  },
  {
    id: 'battle-of-crait',
    planetId: 'crait',
    header: 'TACTICAL ENGAGEMENT // 34 ABY // SALT FLAT OUTPOST',
    accent: '#f43f5e',
    reticle: { cx: 412, cy: 226, r: 74 },
    beams: [
      { x1: 252, y1: 164, x2: 488, y2: 204, color: '#ef4444' },
      { x1: 418, y1: 224, x2: 626, y2: 158, color: '#ef4444' },
      { x1: 146, y1: 344, x2: 390, y2: 242, color: '#38bdf8' },
      { x1: 422, y1: 304, x2: 644, y2: 262, color: '#22c55e' },
    ],
  },
  {
    id: 'battle-of-exegol',
    planetId: 'exegol',
    header: 'TACTICAL ENGAGEMENT // 35 ABY // SITH CITADEL FLEET',
    accent: '#60a5fa',
    reticle: { cx: 406, cy: 224, r: 76 },
    beams: [
      { x1: 126, y1: 328, x2: 388, y2: 234, color: '#38bdf8' },
      { x1: 412, y1: 222, x2: 590, y2: 152, color: '#38bdf8' },
      { x1: 274, y1: 178, x2: 486, y2: 160, color: '#22c55e' },
      { x1: 416, y1: 296, x2: 648, y2: 248, color: '#ef4444' },
    ],
  },
]

function buildOverlaySvg({ header, accent, reticle, beams }) {
  const { cx, cy, r } = reticle
  const inner = r - 18
  const outer = r + 18

  const beamMarkup = beams
    .map(
      (b) => `
      <line x1="${b.x1}" y1="${b.y1}" x2="${b.x2}" y2="${b.y2}" stroke="${b.color}" stroke-width="6" stroke-linecap="round" opacity="0.5" filter="url(#beamGlow)" />
      <line x1="${b.x1}" y1="${b.y1}" x2="${b.x2}" y2="${b.y2}" stroke="${b.color}" stroke-width="3" stroke-linecap="round" opacity="0.95" />
      <line x1="${b.x1}" y1="${b.y1}" x2="${b.x2}" y2="${b.y2}" stroke="#ffffff" stroke-width="1.15" stroke-linecap="round" opacity="0.82" />`,
    )
    .join('\n')

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <radialGradient id="reticleGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.22" />
      <stop offset="55%" stop-color="${accent}" stop-opacity="0.06" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="leftShade" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#020408" stop-opacity="0.72" />
      <stop offset="48%" stop-color="#020408" stop-opacity="0.24" />
      <stop offset="100%" stop-color="#020408" stop-opacity="0.08" />
    </linearGradient>
    <filter id="beamGlow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="4.5" />
    </filter>
    <filter id="hudGlow" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="2.5" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </defs>

  <!-- subtle dark wash so HUD vectors read crisply -->
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#leftShade)" />

  <!-- ambient tactical glow around targeting reticle -->
  <circle cx="${cx}" cy="${cy}" r="185" fill="url(#reticleGlow)" />

  <!-- corner brackets -->
  <g stroke="${accent}" stroke-width="1.5" fill="none" opacity="0.72">
    <path d="M 28 50 L 28 28 L 50 28" />
    <path d="M 750 28 L 772 28 L 772 50" />
    <path d="M 28 400 L 28 422 L 50 422" />
    <path d="M 750 422 L 772 422 L 772 400" />
  </g>

  <!-- header telemetry -->
  <text
    x="40"
    y="50"
    fill="${accent}"
    font-family="Menlo, Monaco, Consolas, 'Liberation Mono', monospace"
    font-size="11.5"
    font-weight="600"
    letter-spacing="2.2"
    opacity="0.92"
    filter="url(#hudGlow)"
  >${header}</text>

  <!-- dashed targeting reticle & crosshairs -->
  <g stroke="${accent}" fill="none" opacity="0.78" filter="url(#hudGlow)">
    <circle cx="${cx}" cy="${cy}" r="${r}" stroke-width="1.5" stroke-dasharray="11 6" />
    <line x1="${cx - outer}" y1="${cy}" x2="${cx - inner + 16}" y2="${cy}" stroke-width="1.35" />
    <line x1="${cx + inner - 16}" y1="${cy}" x2="${cx + outer}" y2="${cy}" stroke-width="1.35" />
    <line x1="${cx}" y1="${cy - outer}" x2="${cx}" y2="${cy - inner + 16}" stroke-width="1.35" />
    <line x1="${cx}" y1="${cy + inner - 16}" x2="${cx}" y2="${cy + outer}" stroke-width="1.35" />
    <circle cx="${cx}" cy="${cy}" r="4.2" fill="${accent}" stroke="none" />
  </g>

  <!-- turbolaser / engagement vectors -->
  <g>
    ${beamMarkup}
  </g>
</svg>`
}

mkdirSync(OUT_DIR, { recursive: true })

let built = 0
for (const battle of BATTLES) {
  const outPath = join(OUT_DIR, `${battle.id}.webp`)
  if (!REBUILD_ALL && existsSync(outPath)) {
    console.log(`skip ${battle.id}.webp (already exists)`)
    continue
  }

  const cardPath = join(CARDS_DIR, `${battle.planetId}.webp`)
  if (!existsSync(cardPath)) {
    console.error(`missing planet card: ${cardPath}`)
    process.exit(1)
  }

  // Planet cards are 1200x600 with the globe on the right half. Scale to
  // 900x450 and crop 800x450 anchored near the right so the globe sits in the
  // exact same right-of-center tactical composition as the existing 8 cards.
  const base = await sharp(cardPath)
    .resize(900, HEIGHT, { fit: 'cover' })
    .extract({ left: 100, top: 0, width: WIDTH, height: HEIGHT })
    .modulate({ brightness: 0.92, saturation: 0.92 })
    .toBuffer()

  const overlay = Buffer.from(buildOverlaySvg(battle))

  const info = await sharp(base)
    .composite([{ input: overlay, top: 0, left: 0 }])
    .webp({ quality: 84 })
    .toFile(outPath)

  console.log(`built ${battle.id}.webp (${info.width}x${info.height}, ${(info.size / 1024).toFixed(1)} KB)`)
  built++
}

console.log(`done: ${built} battle card(s) generated`)
