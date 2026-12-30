// Unified monochrome 16x16 geometric SVG icon set for the Star Wars holotable
// HUD. Replaces OS emojis across navigation, archive headers and tools while
// keeping accessible button names purely text-driven (aria-hidden).

export type HudIconName =
  | 'galaxy'
  | 'archive'
  | 'tools'
  | 'territory'
  | 'search'
  | 'timeline'
  | 'compare'
  | 'force'
  | 'media'
  | 'hangar'
  | 'hyperspace'
  | 'lightsaber'
  | 'radio'
  | 'aurebesh'
  | 'badge'
  | 'bounty'
  | 'sabacc'
  | 'planet'
  | 'pin'
  | 'battle'
  | 'species'
  | 'droid'
  | 'arsenal'
  | 'bestiary'
  | 'org'
  | 'blueprint'
  | 'camera'
  | 'ruler'
  | 'chevron'
  | 'globe'
  | 'expand'
  | 'gear'
  | 'holocron'
  | 'download'
  | 'eye'
  | 'eyeOff'
  | 'sun'
  | 'sparkle'

const PATHS: Record<HudIconName, string> = {
  galaxy: 'M8 8m-1.6 0a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0 M2.5 9.5C3.5 5 11 2.5 13.5 6.5 M13.5 6.5C12.5 11 5 13.5 2.5 9.5',
  holocron: 'M8 2L13.5 5.2V10.8L8 14L2.5 10.8V5.2L8 2Z M8 2V8M8 8L13.5 5.2M8 8L2.5 5.2M8 8V14',
  archive: 'M3 4.5H13M3 8H13M3 11.5H9.5M2 2.5H14V13.5H2Z',
  tools: 'M4.5 11.5L10.5 5.5M9.5 3.5L12.5 6.5M3 13L5.5 10.5M4 4L6.5 6.5M9.5 9.5L12.5 12.5',
  territory: 'M8 2L13 5V11L8 14L3 11V5L8 2Z M8 5.5L10.5 7V10L8 11.5L5.5 10V7L8 5.5Z',
  search: 'M7 7m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0 M10.2 10.2L13.5 13.5',
  timeline: 'M4 2.5V13.5 M4 4.5H12.5 M4 8H10.5 M4 11.5H13 M2.8 4.5H5.2 M2.8 8H5.2 M2.8 11.5H5.2',
  compare: 'M8 3V13 M3.5 5.5H12.5 M3.5 5.5L2 9.5H5L3.5 5.5Z M12.5 5.5L11 9.5H14L12.5 5.5Z M5.5 13H10.5',
  force: 'M8 2L9.8 6.2L14 8L9.8 9.8L8 14L6.2 9.8L2 8L6.2 6.2L8 2Z',
  media: 'M2.5 3.5H13.5V12.5H2.5Z M5.5 3.5V12.5 M10.5 3.5V12.5 M2.5 6.5H5.5 M10.5 6.5H13.5 M2.5 9.5H5.5 M10.5 9.5H13.5',
  hangar: 'M8 2.5L13.5 11.5L8 9.5L2.5 11.5L8 2.5Z M8 9.5V13.5',
  hyperspace: 'M8 8L2.5 3 M8 8L13.5 3 M8 8L2.5 13 M8 8L13.5 13 M8 8L8 2 M8 8L14 8 M8 8L8 14 M8 8L2 8',
  lightsaber: 'M3.5 12.5L6.5 9.5 M5.5 10.5L13 3 M4 10L6 12',
  radio: 'M8 10.5m-1.2 0a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0 M5 7.5A4.2 4.2 0 0 1 11 7.5 M3 5.5A7 7 0 0 1 13 5.5 M8 11.7V14',
  aurebesh: 'M3 12.5L7.5 3.5L12 12.5 M4.5 9.5H13 M10.5 3.5H13.5',
  badge: 'M2.5 4H13.5V12H2.5Z M5.5 7.5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0 M9 6.5H12 M9 9H11.5 M4 10.2C4.5 9.2 6.5 9.2 7 10.2',
  bounty: 'M8 8m-4.5 0a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0 M8 1.5V4.5 M8 11.5V14.5 M1.5 8H4.5 M11.5 8H14.5 M8 8m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0',
  sabacc: 'M8 2L12.5 4.8V11.2L8 14L3.5 11.2V4.8L8 2Z M8 5.5L10 8L8 10.5L6 8L8 5.5Z',
  planet: 'M8 8m-3.6 0a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0 M2 10.2C4.5 11.5 11.5 7.5 14 5.8',
  pin: 'M8 14C8 14 12.2 9.8 12.2 6.6A4.2 4.2 0 1 0 3.8 6.6C3.8 9.8 8 14 8 14Z M8 6.6m-1.3 0a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0',
  battle: 'M3 3L13 13 M13 3L3 13 M5.5 13L3 10.5 M10.5 13L13 10.5',
  species: 'M4.5 2.5C4.5 6 11.5 6 11.5 9.5C11.5 11.5 9.5 13 4.5 13.5 M11.5 2.5C11.5 6 4.5 6 4.5 9.5C4.5 11.5 6.5 13 11.5 13.5 M5.5 5.2H10.5 M5.5 10.8H10.5',
  droid: 'M4.5 8A3.5 3.5 0 0 1 11.5 8V12.5H4.5V8Z M8 5.8m-0.8 0a0.8 0.8 0 1 0 1.6 0a0.8 0.8 0 1 0 -1.6 0 M3 10V13.5 M13 10V13.5 M4.5 8H11.5',
  arsenal: 'M8 2.2L12.8 4.2V8.2C12.8 11 10.6 12.8 8 13.8C5.4 12.8 3.2 11 3.2 8.2V4.2L8 2.2Z M8 5.5V10.5 M5.8 8H10.2',
  bestiary: 'M3.5 12L5.5 5.5 M7.2 12.5L8 4 M11 12.2L10.5 5 M13 11.5L12.5 7',
  org: 'M3 13H13 M4 13V6.5M8 13V6.5M12 13V6.5 M2.5 6.5L8 3L13.5 6.5H2.5Z',
  blueprint: 'M2.5 2.5H13.5V13.5H2.5Z M6 2.5V13.5 M10 2.5V13.5 M2.5 6H13.5 M2.5 10H13.5',
  camera: 'M2.5 5H5L6.2 3.5H9.8L11 5H13.5V12.5H2.5V5Z M8 8.7m-2.1 0a2.1 2.1 0 1 0 4.2 0a2.1 2.1 0 1 0 -4.2 0',
  ruler: 'M2.5 6H13.5V10H2.5Z M5 6V8 M8 6V8.5 M11 6V8',
  chevron: 'M4.5 6.5L8 10L11.5 6.5',
  globe: 'M8 8m-5.5 0a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0 -11 0 M2.5 8H13.5 M8 2.5C9.8 4.4 9.8 11.6 8 13.5 M8 2.5C6.2 4.4 6.2 11.6 8 13.5',
  expand: 'M2.5 6V2.5H6 M10 2.5H13.5V6 M13.5 10V13.5H10 M6 13.5H2.5V10',
  gear: 'M8 8m-2.2 0a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0 M8 2V3.8 M8 12.2V14 M2 8H3.8 M12.2 8H14 M3.8 3.8L5 5 M11 11L12.2 12.2 M12.2 3.8L11 5 M5 11L3.8 12.2',
  download: 'M8 2.5V10.5 M5 7.5L8 10.5L11 7.5 M3 13H13',
  eye: 'M2 8C3.5 5 5.6 3.8 8 3.8C10.4 3.8 12.5 5 14 8C12.5 11 10.4 12.2 8 12.2C5.6 12.2 3.5 11 2 8Z M8 8m-1.7 0a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0',
  eyeOff: 'M2.5 2.5L13.5 13.5 M6.4 4.1C6.9 3.9 7.4 3.8 8 3.8C10.4 3.8 12.5 5 14 8C13.4 9.2 12.6 10.2 11.7 10.9 M9.6 11.9C9.1 12.1 8.6 12.2 8 12.2C5.6 12.2 3.5 11 2 8C2.7 6.6 3.6 5.5 4.7 4.8',
  sun: 'M8 8m-2.6 0a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0 M8 1.8V3.4 M8 12.6V14.2 M1.8 8H3.4 M12.6 8H14.2 M3.6 3.6L4.7 4.7 M11.3 11.3L12.4 12.4 M12.4 3.6L11.3 4.7 M4.7 11.3L3.6 12.4',
  sparkle: 'M8 2L9.4 6.6L14 8L9.4 9.4L8 14L6.6 9.4L2 8L6.6 6.6L8 2Z M12.5 2.5V4.5 M11.5 3.5H13.5',
}

export default function HudIcon({
  name,
  className = 'h-3.5 w-3.5 shrink-0',
}: {
  name: HudIconName
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
