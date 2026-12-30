# Changelog

## 2026-12-30

- **Editorial Landing redesign & full 12-archetype planet render overhaul:**
  - Redesigned `Landing.tsx` into an asymmetric Astrogation Observatory front door with a
    quiet sticky top bar, an interactive 6-world astrolabe specimen stage (`Mustafar`,
    `Coruscant`, `Tatooine`, `Naboo`, `Hoth`, `Scarif`), a live 3-era transformation preview
    (`Clone Wars` / `Empire` / `New Republic` showing Alderaan, Ilum/Starkiller, Yavin 4,
    Hosnian Prime, Exegol), an asymmetric Archive Rooms showcase using real ship & battle
    artwork, and a featured worlds index. Skipped the 1.5s post-crawl dead wait when the
    visitor dismisses the intro.
  - Audited and overhauled planet rendering across all 12 archetypes + stations + rings in
    `planet-shaders.ts`, `effects.ts`, and `planet-engine.ts`: derived lava emission and
    ocean/ice specular masks directly from linear KTX2 albedo channels (fixing Mustafar
    channel alignment & bloom blowout and verdant/ocean glint), replaced blurry cloud blobs
    with shared domain-warped swirling cyclone bands (`CLOUD_PATTERN_GLSL`), eliminated the
    hard outer atmosphere edge and polar orange tint band in `ATMO_FRAG`, upgraded bump
    mapping to a 2.5-texel Sobel filter with Lommel-Seeliger wrap, tightened Coruscant night
    lights and scaled/lowered orbital traffic so ships never clip the camera, refined Naboo
    settlement clusters, rebuilt Exegol lightning as tangent forked storm-cell flashes,
    restored Peridea's purrgil bone ring visibility, rebuilt `Death Star II` in cold
    gunmetal plating with a concave normal-tilted superlaser dish and horizontal viewport
    strips, rebuilt `Glavis Ringworld` as an open-channel habitat showing its glowing inner
    cityscape, and replaced Alderaan's low-poly faceted icosahedra with smooth displaced
    basalt/slate asteroids with cooling core fractures.
  - Fixed a stray `0` rendered in `PlanetPanel` for zero-moon worlds (e.g. Crait) and kept
    the Photo Mode control bar single-row.

- **Phase 3 interaction & experience:** added Photo / Cinematic Mode (`H` key or camera
  button on `PlanetView`) that hides all HUD chrome, exposes a live Sun Angle / terminator
  slider (`PlanetEngine.setSunAngleDeg`) updating surface, clouds, atmosphere, rings,
  stations, and lens flare in real time, and exports a high-res PNG wallpaper stamped with
  the world's archival metadata. Added smooth spherical camera orbit-to-POI focus
  (`PlanetEngine.focusPoi`) with holographic leader lines when clicking surface pins or
  opening `?poi=` deep links. Added an interactive Era Shift callout in `PlanetPanel` for
  worlds that transform across eras (destruction, Starkiller Base, orbiting Death Stars).
  Added animated hyperspace pulse shaders along plotted courses and selected hyperlanes,
  astrogation compass spokes + outer rim ticks, priority-weighted label decluttering on
  `GalaxyView`, and skipped unused PMREM setup on `GalaxyEngine` for faster map boot.
  Refreshed `docs/screenshots/` to reflect Phases 1–3.

- **Phase 2 graphic design & UI cohesion:** replaced OS emojis across `TopBar`,
  `HolocronChrome`, `Hangar`, `Holocron`, `PlanetPanel`, and `Timeline` with a unified
  monochrome geometric SVG icon set (`HudIcon.tsx`). Replaced raw browser `<select>`
  chrome in `Holocron`, `Compare`, and `RoutePlanner` with `HudSelect` (keeping native
  `combobox` semantics). Consolidated `TopBar` into a single-row matte-glass HUD rail
  aligned with `HolocronChrome`. Added an orbital telemetry KPI strip and faction accent
  bar to `PlanetPanel`, redesigned `/compare`'s true-scale diameter display with real
  circular planet-card textures and architectural dimension brackets, upgraded
  `ShipBlueprint` into a gridded engineering schematic with LOA dimension lines, added
  coordinate/archetype dossier stamps to `Holocron` world cards, differentiated `Timeline`
  event categories with left accents and color-coded badges, and added a holographic
  observatory reticle + nebula glow to `Landing`. Raised `entry stylesheet` budget from
  115k to 125k (`first paint` stays at 437k / 450k).

- **Phase 1 render pipeline upgrade:** enabled `ACESFilmicToneMapping` (exposure 1.12),
  WebGL2 4× MSAA `HalfFloatType` render targets on `EffectComposer` (high tier), a
  procedural deep-space `PMREMGenerator` environment map for metallic PBR ships/satellites/
  Ringworld (removing the duplicate ambient light hack in `buildTraffic`), and a subtle
  linear-space optical vignette pass before `OutputPass`. Replaced `SystemEngine`'s flat
  sun meshes with animated 3D solar granulation + limb-darkening + volumetric corona
  shaders and lit `MeshStandardMaterial` moons. Refined `PLANET_FRAG` polar bump
  `cos(lat)` scaling + incandescent lava core roll-off, added terminator sunset scatter and
  self-shading to `CLOUD_FRAG`, fixed polar `AURORA_FRAG` seam/rim clipping, and added a
  classic anamorphic horizontal streak to `PlanetEngine`'s sun lens flare.

- Completed the remaining 7 Holocron battle artwork cards (`battle-of-christophsis`,
  `battle-of-utapau`, `battle-of-kashyyyk`, `liberation-of-lothal`,
  `battle-of-starkiller-base`, `battle-of-crait`, `battle-of-exegol`) via
  `app/scripts/build-battle-assets.mjs` in the unified 800×450 WebP tactical orbital
  engagement style; removed the hardcoded `SHIPPED_BATTLE_ART` allowlist in `Holocron.tsx`
  and added full 15-battle asset validation to `validate-assets.mjs`.

- Applied pending dependency and workflow updates (`react` 19.3.1, `react-router` 8.5.1,
  `three` 0.187.0, `vitest` 5.1.2, `eslint` 10.14.0, `@playwright/test` 1.64.1,
  `tauri-apps/tauri-action@v1`) and resolved all 4 `npm audit` advisories (`vite` 8.4.6,
  `cross-spawn`, `parse5`, `semver` → 0 vulnerabilities). Raised bundle ceilings in
  `check-bundle-budget.mjs` (`three` 665k → 675k, `first paint` 425k → 450k) to reflect
  `three@0.187` and `react@19.3` / `react-router@8.5`. `typescript` stays on `~5.9.3`
  because `typescript-eslint@8.72` declares `typescript >=4.8.4 <6.1.0`.

- Cleaned up stale documentation and config warnings: fixed broken `alt` attribute and
  removed outdated Vercel references in `README.md`, `NotFound.tsx`, `docs/roadmap.md`,
  `docs/senden-gerekenler.md`, and `docs/gorsel-uretim-promptlari.md`; switched
  `vite.config.ts` / `vitest.config.ts` to `import.meta.dirname` and explicit `.ts`
  extension to eliminate Vite `configLoader: 'native'` warnings.

## 2026-10-24

- Every top-bar tool panel was unusable with a mouse. `ModalShell` renders inside the header,
  which is `pointer-events-none`, and the overlay inherited it: clicks went straight through the
  panel to the map canvas. The keyboard test passed because it never clicked. The shell now opts
  back in, and two new e2e tests click inside a panel over the live galaxy map.

- Seven worlds (Cato Neimoidia, Chandrila, Corellia, Ferrix, Kijimi, Nal Hutta, Nar Shaddaa)
  downloaded a night map, up to 4K, that the shader never drew: only the ecumenopolis branch read
  it. Night maps now light any archetype, and populous worlds without one (`city-glow`) get
  procedural settlement lights that stay off painted oceans.

- Parallel albedo, night and moon loads each built their own `KTX2Loader` (and transcoder worker
  pool) in the gap of a dynamic import. The promise is memoised now; the "Multiple active KTX2
  loaders" warning is gone.

- `CockpitHUDModal` re-rendered the whole HUD every animation frame for a whole-metre readout; it
  ticks at 10 Hz now. Flash timeouts in seven panels could write state after the panel closed;
  they go through `useLater`, which cancels on unmount. The copy buttons only say "copied" when
  the clipboard accepted it.

- Planet rendering: the atmosphere shell is lit by the sun (bright day limb, dark night limb,
  sunset band at the terminator, forward-scattering halo when backlit; lava worlds glow from below).
  Clouds cast offset shadows on every cloudy world (the old verdant-only shadow vanished once the
  albedo map loaded). With an albedo map loaded, relief comes from the map's own luminance instead
  of unrelated noise, in a world-space tangent frame. Rings and the globe shadow each other, moons
  and orbiting stations cast eclipses, ice worlds glitter, the primary sun throws a sprite lens
  flare, and grazing light reddens near the terminator in place of the additive dawn band that
  painted a glowing stripe into the night side. Plain moons are lit and show a phase.

- New: Corellian Spike sabacc against a dealer droid, a Guild bounty board of four sourced canon
  contracts, a HoloNet headline band and ⚔ battle markers on the galaxy map, a Jedi/Sith path and
  tour at the end of the Holocron trial, and opt-in synthesised world ambience per archetype.

- Codex: battles 8 → 15 and timeline 8 → 16, each citing a canon Wookieepedia article
  (`codex records=83, cited articles=72`). The new battles have no painting yet; their cards show
  a themed plate until one lands (prompts in `docs/gorsel-uretim-promptlari.md`, section H).

- Dev dependencies: `npm audit` 9 → 0 (vite, zod, undici, vitest 5.0.5). The security-review
  workflow's action is pinned to a commit.

## 2026-09-14

- The pending major dependencies were taken, one at a time with the verify chain between them:
  vite 8, @vitejs/plugin-react 6, eslint 10, jest-dom 7, globals 17, @types/node 26, jsdom 30,
  three 0.186, react-router 8, tailwindcss 4, and the two GitHub Actions majors. vite 8 needed
  `kimi-plugin-inspect-react` removed (its peer range stops at vite 7 and it only fed an editor
  inspector), which also took ~32 kB of injected attributes out of the bundle. Tailwind 4 moved
  the theme into `src/index.css` and cost ~28 kB of stylesheet, so that budget is now 84,000;
  first paint is unchanged at 366,110 of 390,000. `typescript` 7 is the one that could not be
  taken: typescript-eslint 8.70 refuses to run under it.

- `react` and `react-dom` are pinned at exactly 19.2.8: 19.3.0 adds ~30 kB to the entry chunk.

## 2026-09-13

- Starting a guided tour could do nothing at all. The player is loaded on demand, and it was
  loaded by suspending on the import, which hands the mount to React's retry scheduling: on a page
  drawing the galaxy through a software rasteriser the module arrived and the player still never
  mounted — no error, no tour, the click apparently ignored. `TourPlayerHost` now resolves the
  import in an effect and mounts the player through ordinary state, so the chunk stays split and
  the mount stays in the app's hands.

- The first-frame warm-up covered the scene's own materials and nothing else, so the eight
  programs of the bloom chain still compiled on the first frame — the stall `compileAsync` exists
  to move off it. The warm-up now also compiles the post-processing passes, against the buffer they
  draw into and with the attributes they draw with (a quad with a normal is a different program).
  Measured by counting `linkProgram` calls: nine programs compiled at the first frame before, one
  after. The pass that ends the chain is left out on purpose — `OutputPass` picks its defines
  inside render(), so warming it beforehand adds a compile instead of removing one.

- The tab title came from the served HTML and then stayed there for the whole session: a reader
  who switched to English kept a Turkish title, and walking from Hoth to Tatooine kept Hoth's name
  above the record. Section names now live in one table (`src/data/sections.json`) that the app,
  the top bar's archive menu and the static-meta build all read, and `useDocumentTitle` holds the
  title on the current route and language. A record page supplies its own name and passes `null`
  while the record loads, so the served title stays up instead of flashing the bare site name.

- Planet textures were cached without any ceiling: 90 worlds times three mip levels, up to
  ~1.5 MB per 4K albedo, all kept forever. Once the origin's storage quota filled, the browser
  started rejecting cache writes silently. They now live in their own bucket with a 64 MB budget
  and least-recently-used eviction — a hit re-inserts the entry so `Cache.keys()` order stays a
  recency order, and a store trims the oldest entries until the total is back under budget.
  Cache version `ga-v4`. `test/unit/service-worker.test.ts` runs the real `public/sw.js` against
  stub worker globals, so the eviction path is tested rather than described.

- Seven points of interest carried no source article, so the archive pinned places on a canon
  world that canon may never have written down. Five turned out to have an article and now cite
  it: Peridea's `noti-caravan` cites `Noti` (the article that names the caravan), `bone-ring`
  cites `Purrgil` (which states the planet's ring is the whales' bones), Scarif's `beach-landing`
  cites `Battle of Scarif` — the same pattern Crait's `salt-plain` already uses — and Shakari's
  `underworld-streets` cites `Unidentified city (Shakari)`, the article for the city Din Djarin
  and Zeb Orrelios walked into. Ryloth's `gutkurr-caves` claimed "Twi'lek shelters through every
  occupation, patrolled by gutkurrs"; canon has no such caves, so the pin now states what canon
  does say — the gutkurr hunting grounds, and the Separatists who caged them at Nabat — and cites
  `Gutkurr`. Two pins were removed: Alderaan's `castle-lands` exists only as a Legends article and
  cannot sit on a canon body, and Felucia's `fungal-plains` rests on no article at all. All 172
  remaining points of interest are cited; `validate-lore` warnings drop from 9 to 2, both of them
  deliberate (lane stops canon gives no grid cell for).
- The served page claimed a language nobody saw. `index.html` said `lang="en"` and every static
  page carried English tags, but language lives in `localStorage` (`src/state/app.ts`) with no
  stored value on a first visit, so what actually rendered — for a reader and for a crawler — was
  Turkish. The shell and every generated page now describe themselves in Turkish, share cards
  included (`toLocaleUpperCase('tr')`, so "İzole" does not become "IZOLE"), and state
  `og:locale: tr_TR` with `og:locale:alternate: en_US` for the English the same address offers.
  There is deliberately no `hreflang`: it needs one URL per language and this app has one URL per
  record, so an hreflang pair would point at two addresses that serve identical bytes.
- Every static page now carries JSON-LD: a `WebSite` node, a `WebPage` node, and a
  `BreadcrumbList`. A record is typed `Thing`, never `Place` or `Person` — those say the entity
  exists — with `sameAs` pointing at the Wookieepedia article it was written from. `/galaxy`,
  `/holocron` and `/compare` were in the sitemap while their canonical still named the front door;
  they are generated pages now, as is `/` itself. Meta descriptions are cut on a word boundary
  rather than mid-word ("İmparatorluk yürüyücüleri sırtı aşa" was shipping as a description).
  Known limit: the document title is set once by the served HTML and never updated in the browser,
  so switching to English leaves the Turkish title in the tab.
- The four archive routes, the tool panels and the relationship explorer had shipped for six weeks
  with no picture anywhere. `scripts/capture-screenshots.mjs` (`npm run screenshots`) drives the
  built app through Playwright and writes `docs/screenshots/`, so a frame is reproducible rather
  than staged by hand, and the README now shows the timeline, the watch guide, the Force vault, the
  hangar with a blueprint open, a tool panel over the map and the archive-connection graph. The two
  frames already in the repo that nothing referenced (the Tatoo system, Mustafar) now illustrate
  the three-tier hierarchy.
- Photographing the hangar turned up two defects. The blueprint's viewBox is square but its box was
  full-width and fixed-height, so the schematic was scaled down to that height and the panel was
  mostly empty; the box is square now. The lightsaber list printed "Form I - Form I: Shii-Cho" —
  the form number and then a name that already opens with it — so the prefix and its now-unread
  `formNumber` field are gone, with a test holding the label to one mention.
- The web app manifest described itself in English and declared no language. It carries the Turkish
  description and `lang`/`dir` now, matching what the app renders.
- README numbers were stale across the board: 196 unit / 16 e2e tests (291 / 37), 174 points of
  interest with 167 cited (172, all cited), 9 validation warnings (2), the first-paint and vendor
  chunk budgets, and a caption claiming the galaxy screenshot predates the hyperlane network — it
  does not, the lanes are in the frame.

## 2026-09-12

- A mistyped address used to be answered with the landing page. The router's catch-all was
  `<Navigate to="/" replace />` and `vercel.json` rewrote `/(.*)` to the shell, so `/not-a-record`
  returned the front door with a 200: the reader was told their address was fine while what they
  asked for vanished, and a crawler read every wrong URL as a healthy page. There is now a themed
  `NotFound` route that names the address it could not find and offers the galaxy and the Holocron
  as links rather than bouncing, and the rewrite list was narrowed to the app's own routes, so an
  unknown first load falls through to a generated `dist/404.html` — the SPA shell plus
  `robots: noindex`, which boots the same page under a real 404 status. Pre-rendered world pages
  still win on the filesystem before any rewrite, so `/planet/hoth` is untouched. The status-code
  half is Vercel's; `vite preview` has no such rule, so the suite asserts the page, and the
  integrity test that used to require the catch-all now forbids it.
- The service worker was storing every navigation response under `/` as the app shell — a
  pre-rendered world page, and now a 404, could become the offline shell for the whole app. Only
  the root navigation refreshes it, and only when the response is `ok`. Cache version `ga-v3`.
- Turkish uppercase: `toUpperCase()` renders "bir" as "BIR", losing the dotted İ. The 404 heading
  and the error boundary's heading now use `toLocaleUpperCase(lang)`.

- The hangar drew three ships and faked the other seven. `ShipBlueprint` held silhouettes for the
  Millennium Falcon, an Imperial-class Star Destroyer and a T-65B X-wing; every other ship in
  `starships.json` fell through to a fallback that drew one generic triangle and captioned it
  "primary durasteel hull structure with deflector shield projector emitters" — a sentence true of
  no ship in particular, which is exactly the invented detail the rest of the archive refuses to
  ship. Slave I, the Venator, the Razor Crest, the Executor, the Ghost, the Tantive IV and the
  TIE interceptor now each carry their own silhouette and five annotated components written from
  what canon states about that ship: the Firespray's gyroscopic cockpit and seismic charges, the
  Venator's dorsal flight deck and twin command towers, the Executor's shield globes and the bridge
  an A-wing rode into, the Ghost's Phantom docking port, the CR90's eleven engines and the escape
  pod that carried the Death Star plans, the interceptor's cut-back wings and missing hyperdrive.
  The fallback is gone: a ship with no schematic now says so instead of drawing a lie. The table
  moved out of the component into `src/lib/ship-blueprints.ts` so the suite can read it without
  importing the view, and three new tests keep every ship in the data owning a schematic with
  bilingual hotspots inside the 200×200 viewBox. Each silhouette was screenshotted in a real
  browser and redrawn where it did not read — Slave I, the Venator and the Executor went back to
  the board once. 286 unit/component and 31 end-to-end tests pass.

- `npm audit` was reporting four advisories while three documents claimed zero, so the claim was
  the first thing to fix. `sharp` 0.35.3 → 0.35.4 closes the one **high** (GHSA-g89c-p67h-r497 and
  GHSA-2jg2-4ch7-h545 in the bundled libheif), and `vitest` with `@vitest/ui` 3.2.7 → 5.0.0 closes
  the three moderates — a path traversal through `@vitest/mocker`'s redirect mock whose fix lands
  only in 5.x, which is why the open Dependabot PR to 4.1.10 would not have helped: 4.1.10 sits
  inside the affected range. The minor/patch group Dependabot had been holding for a month went in
  with them (zustand, `@playwright/test` 1.63.0, two testing-library packages, three `@types`,
  `autoprefixer`, `eslint-plugin-react-refresh` 0.5.6, `postcss`, `typescript-eslint`). Playwright
  1.63 ships against a newer browser build, so `npx playwright install chromium` is now a
  prerequisite on a fresh checkout — without it all 31 end-to-end tests fail on a launch error that
  has nothing to do with the app. Verified green afterwards: 283 unit/component and 31 end-to-end
  tests, `validate-lore` 0 errors, `validate-assets` 0 errors, budget 0 errors, `npm audit` 0
  vulnerabilities. `docs/kalan-isler.md` and `docs/roadmap.md` now say so.

## 2026-08-29

- The call that exists to keep shader compilation off the first frame was warming up the wrong programs. A program is keyed partly by what it draws into, and `compileAsync` ran against the canvas while every frame is drawn into the composer's own linear target, so three compiled each material a second time on the first frame — the stall the call was added to remove. Warming against `composer.renderTarget1` cuts a planet route from 22 linked programs to 16 on the high tier and from 14 to 8 on the low one, measured by counting `linkProgram` in a real browser. Skipping the composer entirely when bloom is off was tried and reverted: it halved the low tier again but visibly darkened the lit surface, because the custom body and atmosphere shaders carry no `colorspace_fragment` and `OutputPass` is what encodes the frame to sRGB for all of them. That reason now sits in the code, where the next attempt will read it.
- Split the owner's own work out of the handover note into `docs/senden-gerekenler.md`: what a
  Developer ID certificate is for, how to produce the CSR and export the `.p12`, where the
  app-specific password and Team ID come from, and the five GitHub secrets they become — plus the
  `codesign`/`spctl` checks that prove the result. `docs/kalan-isler.md` keeps the status table and
  points at it, so the same instruction is not maintained in two places.
- Read the last open renderer item to the end and found most of it already closed. "Finish the
  megastructures (Starkiller etc.)" survived from an older note: Starkiller Base is not a missing
  station, it is the `ilum` record itself — the sacred kyber world the First Order hollowed out,
  which already swaps to its `starkiller-variant` surface in the New Republic era. What is actually
  open is a megastructure the archive does not hold at all, and that cannot be authored here: every
  body owes a 4K albedo master and a Holocron card, `validate:assets` fails without them, and
  generating that art is the owner's step. The roadmap line, the handover note and
  `senden-gerekenler.md` now say so, with the candidates and the exact filenames.

## 2026-08-28

- Closed the five advisories `npm audit` was reporting: `react-router` 7.18.1 → 7.18.2 (RSC-mode CSRF bypass), `postcss` 8.5.22 → 8.5.26 (arbitrary `.map` read through an attacker-controlled `sourceMappingURL`) and its `nanoid`, plus `js-yaml` and `brace-expansion` under ESLint. All five were semver-compatible, so only the lockfile moved. The hyperlane toggle end-to-end test also got the `test.slow()` the favourite-reload test already carries: it reloads `/galaxy`, paying the cold scene build twice, which took 26.7s of a 30s budget on a green run and timed out on the next one. 283 unit and 31 end-to-end tests pass, `npm audit` reports 0 vulnerabilities.
- Synced the three documents that had drifted from the code. `docs/roadmap.md` still carried the
  character↔world cross-graph as an open box after `archive-graph.ts`, `RelationshipExplorer` and
  `RelevantTours` shipped it, and both it and `docs/kalan-isler.md` still said the end-to-end suite
  could not be run. Section 3 of `docs/superpowers/specs/2026-08-25-archive-depth-design.md` now
  states what actually shipped: no `stories.json`/`stories.ts` was added, because `tours.json`
  already holds the sourced, bilingual, ordered-stop routes and TourPlayer already runs them — the
  missing piece was the exact stop-ID lookup (`tour-index.ts`), not a second route format. The
  megastructure line reads correctly too: the dispatcher exists and both engines call it, so what is
  open there is a sourced lore record, not renderer work.

## 2026-08-25

- Added an immutable, validated ArchiveGraph across all 88 bodies, 33 characters and timeline events; Holocron records now expose source-backed, keyboard-accessible world/figure/event connections, direct event anchors, source links and explicit unverified POIs. The renderer checks WebGL before Three.js starts and keeps a readable fallback with retry; guided tours can be saved locally and launch from matching world records. Canonical Anakin Skywalker references now back Darth Vader appearances in both timeline and watch-guide data. Added graph, compatibility, saved-tour and route-index coverage plus a character-to-world Playwright flow (283 Vitest and 31 Playwright scenarios passing at verification time).
- Repaired the desktop/dev address contract, invalid body deep-links, station rendering, KTX2 texture ownership and error reporting, all-detail static SEO, and texture-source provenance; added regression coverage and refreshed the release-status documentation.

## 2026-08-05

- Compare rose to the system level: a fourth mode where each column is a star system rather than a world. It states the suns by name and colour, the moon figure canon gives, the moons the archive can name, the stations standing in the selected era, and the primary's diameter, region, sector and allegiance. Canon gives the 81 worlds 81 distinct system names, so a system is not a record of its own — `systemFacts` reads it off the primary body and reports nothing where the record states nothing, which is why Nal Hutta shows a named moon and no count. The schematic above each column is SVG, not a `SystemEngine` scene: four live systems would have cost four WebGL contexts for a picture whose job is to be read at a glance, and every figure it draws is written out in the table below it. The mode now rides in the URL beside the set (`?mode=systems&ids=`), so a system comparison is as shareable as a planet one and switching tabs no longer leaves the previous mode's ids behind. 269 unit and component tests, up from 259, and 30 end-to-end, up from 29.
- The archive's long runs stopped charging a Tab stop per record. The galaxy's keyboard mirror listed all 81 worlds and all 23 lanes as tab stops, so reaching anything under the map meant a hundred presses, and the Holocron's card grids added as many again. Each run now keeps one tabbable entry and the arrow keys move it (`useRovingFocus`): in the grids, down and up hold the column while left and right walk the cards, `Home` and `End` reach the ends, and a filter that swaps the grid hands the resting spot back to the first card. Row geometry only exists where layout does, so the grid walk is asserted in a real browser and the row arithmetic in a unit test. 259 unit and component tests, up from 252, and 29 end-to-end, up from 27.
- First paint came down off its ceiling: 399,500 bytes of a 400,000 budget, with no room for the next feature. The guided-tour player was riding on every first paint while having work to do on almost none of them — through `lib/lore` it carried the station, era, region, faction and production tables, plus the authored itineraries and the lane tour loader. It now loads the first time a tour starts, the same trade the ⌘K palette already made. Entry chunk 346 kB → 308 kB, first paint 399,500 → 361,270 bytes, and the budget ceilings dropped to 330 kB and 390,000 so the win cannot quietly leak back.
- The sector became an axis the archive can actually search. Canon draws no sector borders — 60 sectors across the 71 worlds that name one, most holding a single world — so a polygon layer would have meant inventing geometry. Instead the Holocron gained a counted sector filter (including the worlds canon leaves unplaced) and ⌘K searches sector names, so "Arkanis sector" gathers Tatooine, Geonosis and Trask. Three worlds carried `"None"` or `"N/A"` in that field, which would have shipped as a sector named None; the field is omitted where canon states nothing and `validate-lore` rejects the placeholders.
- The last fabricated field in the transmissions is gone. Each recording printed a precise-looking `audioFrequency` — "1420.405 MHz (Encrypted HoloNet)", "R2-D2 Memory Core 0x9F" — beside a sourced transcript, so invented telemetry read as canon detail. The field is now `channelLabel`: it names the medium the recording travelled on, the player marks it as the archive's own wording, and `validate-lore` rejects a frequency, a hex address or a channel number in it so the fabricated precision cannot come back.
- The two secondary lore widgets caught up with the tool panels. The Holocron quiz drew its own overlay — no dialog role, no Escape, no focus trap — and marked right and wrong answers in border colour alone; it now uses the shared shell and states each verdict in text. The ship blueprint's hotspots lived on bare SVG circles a keyboard could never reach: the schematic is decorative now, and its legend buttons carry the pressed state and announce the opened component. 245 unit and component tests, up from 238.
- The archive's provenance rule now reaches the codex: all 64 starship, battle, Force power, timeline, watch-guide and transmission records cite the Wookieepedia article they were written from, the same way every world and character already did. `scripts/fetch-codex.mjs` resolves each citation against the MediaWiki API and commits the evidence as `test/fixtures/codex-digest.json`; `validate-lore` fails on a record with no citation, a citation Wookieepedia does not have, an in-universe record pointing at a real-world article, and a Legends-only article presented as canon. The Holocron surfaces link the article under each record, which is what the CC BY-SA attribution attaches to.
- Data honesty in the same pass: "Force absorb" and "Tutaminis" were one canon concept written twice (the first redirects to the second), so the duplicate is gone — 15 powers, not 16. Tutaminis and Force storm are documented by Wookieepedia only in Legends and now carry the same gold Legends marking the worlds use. Obi-Wan's Order 66 warning printed a rewritten transcript in quotation marks; it now prints the canon wording from the cited article, and every transcript states whether it is quoted or reconstructed by this archive.
- The four lore routes now produce static pages and sitemap entries of their own (166 → 170 URLs); a crawler used to see only the shell's site-wide title for `/timeline`, `/force`, `/watch-guide` and `/hangar`. The top bar's five tool panels became lazy imports, cutting the chunk that rides on every route from 51.7 kB to 16.9 kB, and the budget now watches that chunk by name.
- Interface sound has a home: the choice persists in `localStorage` and lives as a switch in the settings menu beside Legends and hyperlanes, instead of a header chip that reset to on with every reload.
- Made the new surfaces usable without a mouse. The five tool panels were bare overlay divs — no dialog role, no label, no Escape, and Tab walked straight out of the panel into the map behind it; they now share one shell that labels the dialog by its own heading, moves focus in, keeps Tab inside, closes on Escape or a backdrop click, and hands focus back to whatever opened it. The Hangar, Force Vault and Watch Guide carried no `aria-`/`role=` at all: each has a main landmark, labelled filter groups, pressed state on every filter, and the ship list reads as a listbox. Coverage followed: 238 unit and component tests (up from 202) and 26 end-to-end (up from 16), including the four routes, the citation links and the dialog keyboard path.
- Fixed a bug that had been eating the archive: the four lore routes wrapped their content in `min-h-screen` while `#root` is a fixed-height, overflow-hidden box, so the wrapper grew past the root and everything below the first screen was clipped and unreachable — no scrollbar, no way down. They use the same `h-full` scroll container the rest of the app does, and two end-to-end tests now assert the chronology reaches its last event, because jsdom has no layout and the unit suite cannot see this class of bug at all.
- The chronology reads as a chronology now: events sit in era sections with sticky era headings, a rail on the left tracks which era the reader is inside and jumps to any of them, and the record level with the middle of the viewport marks itself. The active record is measured on scroll rather than through an IntersectionObserver — eight events make the measurement trivial, and observers get throttled in a tab the browser considers hidden, which is exactly when a reader returns to find the rail pointing at the wrong era. Category badges are bilingual instead of printing the raw id.
- Compare holds up to four columns instead of a fixed pair, which the archive's own worlds argued for — three Death Star-adjacent bodies, four desert worlds. The whole set rides in the URL as `?ids=`, so a four-way comparison is as shareable as a two-way one was, and links written as `?a=&b=` still resolve. Every column shares one scale, each gets its own tint, the table scrolls sideways rather than crushing, and four is the ceiling because each planet column builds its own WebGL scene.
- Added a weekly canon watch: Wookieepedia keeps moving, and the archive validates against committed snapshots, so a renamed or redirected article would leave CI green while the citations went stale. Every Monday the workflow refetches all 60 cited codex articles against the live API and opens (or comments on) an issue with the diff. It never edits data on its own — which way to resolve a rename is an authoring decision.
- Fixed the red CI, which had been failing since the lore pages landed. `Math.random()` ran during render to jitter the transmission waveform (`react-hooks/purity`); the pulse is a CSS keyframe now, so the render is pure. The entry stylesheet had outgrown its budget — the growth is wanted, so the budget moves rather than the check being dropped. And the end-to-end favourite test could not reach the star button: thirteen top-bar chips wrapped the header onto a second row that covered the planet panel. The four archive routes and five modal tools now live in two menus, so the header holds one row again.

## 2026-08-02

- Planet surfaces now ship as ETC1S KTX2 rather than WebP: a 4K albedo costs the GPU about 11 MB instead of the 43 MB an RGBA upload took, and the transcode happens off the main thread. The pipeline runs `ktx2-encoder` inside Node instead of shelling out to `toktx`, so any checkout produces the same tiers, and the Basis transcoder finally ships under `public/basis/` — that directory never existed, so the KTX2 path the loader already had would have 404'd. Asset validation reads KTX2 headers for size, mipmap chain and supercompression; the service worker caches the transcoder alongside the textures.
- Profiled the two-second freeze when a world opens and found it is not where the roadmap assumed: JavaScript accounts for ~300 ms of it and the driver for the rest, so slicing the scene build across frames would have bought nothing. The engine now warms up through `renderer.compileAsync`, which hands program compilation to the browser where `KHR_parallel_shader_compile` exists. Headless SwiftShader has no such extension, so CI cannot show the gain; bloom was measured to cost 0.54s of the remaining freeze.
- Three new guided tours: Rogue One's five worlds, the four stops that turn Andor into a rebellion, and the worlds the Sith marked. Six tours in total, each bilingual.
- Retook all six documentation screenshots on a real GPU: the galaxy map shows the hyperlane network, the Holocron shows the generated cards, and the frame counter reads honestly instead of `0 fps`.
- Tidied the repository: every document now lives under `docs/` behind an index, with only `README.md`, `CHANGELOG.md` and `LICENSE` left at the root. `docs/kalan-isler.md` replaces the two overlapping handover notes and states what is done, what needs the owner (Developer ID signing) and what is still mine. Deleted the superseded `PLAN.md`, `design.md`, `HANDOFF.md`, `SENDEN-GEREKENLER.md`, the Vite template `app/README.md`, the Kimi leftover `app/info.md` and the 15 stale working shots under `screenshots/`; the visual-prompt inventory and the roadmap now read as finished where the work is finished.
- Fixed the red CI: a world's panel now paints before its globe is built. Building the planet scene blocks the main thread for ~2s locally and far longer on a two-core runner, and a blocked thread answers no queries, so the three deep-link end-to-end tests timed out at the default 5s. The scene build moved behind the panel's first paint (the record is readable ~325ms sooner), and the WebGL-route assertions got the same 20s window the galaxy tests already used. CI also writes the Playwright HTML report and keeps `test-results`, so the next failure ships its traces instead of an empty artifact.
- Fixed the Vercel production deployment: the project had no Root Directory set, so `npm run build` ran from the repo root and died with `ENOENT /vercel/path0/package.json` on every deploy since 2026-07-31, leaving the live site stuck on an old build. Root Directory is now `app`, the deploy is green again and serves the same bundle as a local build. Recorded the requirement in the README stack summary and gitignored the local `.vercel` link directory.

## 2026-08-01

- Audited the complete authored code, data, tests, configuration and visual prompt inventory; documented architecture and verified risks, added strict dimension/seam/manifest validation for the 224-asset production scope, connected generated Holocron cards and faceless hologram portraits to the Landing/archive surfaces with offline caching, and made the generated brand masters drive PWA/OG/README presentation.

## 2026-07-31

- Charted the hyperlane network: 23 canon trade routes with 308 stops (276 distinct, 29 of them junctions) now draw as real lanes across the galaxy disk, switchable from the settings menu. Stops and their travel order come from each lane's `{{TradeRoute}}` infobox on Wookieepedia and every stop's grid cell from its own article, so a lane's shape follows the same placement rule the worlds do; 16 worlds in the archive sit on it. Lanes with fewer than two placeable stops, or that touch nothing else, were left out rather than drawn as islands.
- Added a course plotter to the galaxy map: pick two stops and it walks the shortest charted way between them (Dijkstra over the lane graph), reporting jumps, parsecs and lane changes with the full leg-by-leg itinerary; worlds on the course link to their record, and the map highlights the course while the other lanes step back.
- Distances are canon-scaled rather than invented: one Standard Galactic Grid square is 15 parsecs (Wookieepedia: Parsec). Where two stops share a square the leg reads "same grid square" instead of a misleading 0.
- Added the two-step route pipeline (`scripts/fetch-routes.mjs` → `scripts/sync-routes.mjs`) with the same discipline as the source pipeline: lane prose is authored in the repo and carried across regenerations, the fetched evidence is committed as `test/fixtures/route-digest.json`, and `validate-lore` fails on an uncited lane, a stop that drifts from the digest or from its world file, a lane with one stop, or a network that breaks into more than one piece. Stops canon names but states no grid cell for are reported by name, not silently dropped.
- Split the Standard Galactic Grid helpers out of the galaxy engine into `src/lib/galaxy-grid.ts` so the planner can measure the map without loading three.js, and pinned the lane data to its own bundle chunk so its growth stays visible to the budget.

- Points of interest went from 86 across 32 bodies to 154 across 78 of 88, each new one written from its own Wookieepedia article: Nasma Klain on Aldhani, Palmo Plaza on Ghorman, the Narkina 5 factory floor, Wren Stronghold, Ahto City, the Valley of the Dark Lords, and so on. 136 of the 154 now cite the article they came from, linked from the Holocron; the 18 that do not are descriptive places with no article of their own, and lore validation lists them by name.
- Data honesty: an empty fact row now says which kind of empty it is. Every body and character carries the Wookieepedia article it was sourced from (all 88 bodies and 33 characters, up from 34 worlds), and the panel distinguishes four states — sourced value, value this archive summarised itself (marked), "not stated in canon" when the article defines none, and silence when the gap is ours. `unverified` is derived from the fetched infobox by `scripts/sync-sources.mjs`, never asserted by hand, and `validate-lore` fails if the two drift apart.
- Removed em-dash placeholder stats (Endor, Yavin) and a zero diameter; Endor's canon diameter (48,951 km) was wrong as 0. Filled the eight fields canon states but the archive lacked (Atollon, Cantonica, Cato Neimoidia, Malachor, Saleucami, Serenno, Sorgan, Umbara). Lore validation now runs at zero warnings.
- Fixed the stale "34 worlds" claim in the page description and share cards; it is 81, and an integrity test now ties the number to the file count.
- Added a test shield: 116 Vitest unit/component tests (lore era gating and lazy body loading, galaxy grid placement, collections, sim clock, quality tiers, tours, app store, PlanetPanel/SettingsMenu/ErrorBoundary), 18 configuration-integrity assertions (Vite base, CSP and deploy headers, SPA rewrite, manifest, no third-party asset hosts) and 10 Playwright end-to-end tests against the production build.
- Added a build-output budget (`npm run budget`): three, entry, stylesheet and KTX2 chunk sizes, the first-paint payload, and the guarantee that neither three nor the KTX2 transcoder loads on first paint.
- Added `npm run verify` (typecheck → lint → lore validation → tests → build → budget → e2e) and wired the same chain into CI.

## 2026-07-24

- Fixed a crash opening any of eleven worlds without a stats block (Umbara, Moraband, Cato Neimoidia, Aldhani, Daiyu, Krownest, Mimban, Numidian Prime, Savareen, Seatos, Wobani): the panel read `stats.diameterKm` unguarded. `stats` is now optional in the type and every read is guarded, so those panels simply omit the missing rows; validate-lore warns on a missing stats block to track the content gap.
- Added chunk-load resilience: a failed dynamic import (typically a new deploy replacing hashed chunks under an open tab) triggers a one-time auto-reload, guarded by a cooldown so a genuine failure still surfaces the error panel.
- Mobile-first hardening: the era selector (now up to four chips with Old Republic) scrolls horizontally instead of pushing the page wide on narrow screens, and the Compare and Holocron views clamp horizontal overflow. Verified the galaxy has zero horizontal page overflow.
- Performance: split KTX2Loader into its own on-demand chunk (three chunk 634 → 622 kB) and prefetch the galaxy route during the idle landing crawl so entering the atlas is instant.
- Added an `old-republic` era for the Legends layer: the era selector shows an "Old Republic" chip only while Legends is on, giving the KotOR-era worlds a home on the timeline; canon worlds read neutral there, and the timeline falls back to Empire if Legends is switched off while it is selected.
- Migrated routing to react-router's data router (`createBrowserRouter`), which enables real view transitions on the Holocron: character card → detail portrait now shares a `holo-<id>` morph and pages cross-fade, with a reduced-motion guard. The galaxy/planet camera-flight navigation is unchanged.
- Made the galaxy map keyboard- and screen-reader-accessible: a stable, sorted `<nav>` mirrors every visible world (visually hidden until focused), while the on-canvas labels became mouse-only.
- Legends worlds now carry a dashed gold ring on the galaxy map so the layer reads as a distinct overlay.
- Added a one-time onboarding hint pointing at the era selector and the Legends toggle, and a region filter to the ⌘K command palette.
- Added a top-level ErrorBoundary (themed fallback instead of a white screen), a strict Content-Security-Policy and hardening headers (web + Tauri), a LICENSE and Dependabot config.
- Added a CI pipeline (typecheck, lint, offline lore validation, build) and removed 44 unused template dependencies (runtime deps 50 → 9).

## 2026-07-23

- Added the Legends layer (PLAN 2.3): seven Legends-continuity worlds (Korriban, Dromund Kaas, Taris, Manaan, Csilla, Lehon, Ossus) sourced from the `/Legends` Wookieepedia articles and validated for coordinates and diameters, tagged `continuity: "legends"` and gated behind a new "Legends worlds" toggle in the settings menu; when off they are hidden from the galaxy map, ⌘K search and Compare picker. Korriban/Dromund Kaas get hand-placed positions so they do not stack on canon Moraband at grid R-5, and Legends worlds carry a gold LEGENDS badge on their panel. Added the three source games (KotOR, KotOR II, The Old Republic) to the media list.
- Mobile baseline pass: `touch-action: none` on the globe canvas so one-finger drag rotates (and pinch zooms) instead of scrolling the page; the top bar now wraps its nav and era controls instead of overflowing off-screen; the planet panel caps its height and scrolls internally so its lower content stays reachable on short viewports.
- Replaced the black era-change flash with a real cross-dissolve: the outgoing frame is frozen and faded out over the rebuilt scene in the planet, system and compare views (galaxy already recolours in place). Removed the old `EraFade` veil.
- Added a Star Wars-style opening crawl to the landing page: blue prologue line, then the yellow title and lore text climbing into perspective, skippable by button or Escape and suppressed under reduced motion.
- Enabled the Aurebesh decoration layer: shipped `public/fonts/aurebesh.woff2`, so planet names now carry their Aurebesh transliteration.
- Pinned three.js to its own `three` vendor chunk (was mislabelled `TopBar`); the TopBar chunk now reflects its real 47 kB content.
- Removed stray root files `leo-live.zip` and `bIDpBkG.png` (5 MB of unrelated leftovers) from the repo.
- Added `docs/gemini-image-prompts.md`: Gemini prompts for planet texture maps, Holocron card art and hologram portraits.
- Fixed the black screen after flying to a world from the galaxy map: the transition veil now lifts itself instead of relying on timers owned by the view that unmounts on the route swap.
- Removed all audio: synthesized SFX, the music slot system and the sound settings are gone.
- Replaced the hyperspace flash between views with a continuous camera approach (galaxy and system engines fly to the clicked body, the arriving view continues the dive).
- Galaxy map nodes now render as real archetype-shaded worlds with a faction halo instead of flat sprites.
- Deleted the leftover LEO LIVE satellite tracker: `/legacy` route, globe engine, TLE data and Earth textures (-3.5 MB from the deploy).
- Rebuilt the galaxy disk: log-spiral arms with inter-arm field stars, unresolved nebula haze, dust lanes and a barred bulge, all as three point clouds instead of ~1300 sprites.
- Star rendering reworked: gaussian point sprites with a power-law brightness spread, so starfields stop reading as uniform confetti.
- Planet surfaces gained relief shading: a per-archetype height field is sampled for its gradient and perturbs the normal, so dunes, ridges and crater rims catch the terminator.
- Coruscant's day face now shows megablock canyons and plazas instead of flat grey.
- Added the texture pipeline (`scripts/process-textures.mjs`) and the runtime loader that blends generated albedo/night maps over the procedural shader when a manifest exists.
- Added favorites and recently-visited lists (localStorage) with a top-bar menu and a star on the planet panel.
- Added guided tours (Skywalker Saga, Clone Wars, Way of the Mandalore) with a narrated player that drives the route itself.
- Added `/compare`: two live globes, a to-scale diameter strip and a stat table, linkable through the query string.
- Added the optional Aurebesh decoration layer; it turns on when an OFL-licensed `public/fonts/aurebesh.woff2` is present.
- Added the static SEO surface: per-world OG cards drawn from each planet's palette, per-route meta pages, sitemap.xml and robots.txt, all generated post-build.
- Added PWA support: web manifest, generated icons and an app-shell service worker (network-first navigations, cache-first hashed assets).
- Removed the orphaned satellite propagator worker left over from LEO LIVE.
- Added the Tier A expansion: 40 more worlds (Ghorman, Aldhani, Narkina 5, Chandrila, Malachor, Tython, Trask, Batuu, Kijimi, Hosnian Prime, At Attin, Glavis Ringworld and the rest), all cross-checked against the Wookieepedia digest — 74 bodies total, 0 validation errors.
- Galaxy labels declutter themselves: nearer worlds claim their box and colliding labels drop out.
- Galaxy node globes skip relief shading (uRelief) and use a coarser sphere, keeping the 74-world map at 77 fps.
- Reworked the route loaders to derive "loading" from an id-keyed result instead of resetting state inside effects; the Kessel Run stopwatch now runs in an effect. Lint is clean.
- Added the macOS desktop build (Tauri v2): `npm run desktop` produces an unsigned 12 MB .dmg; the packaged app defaults to the high quality tier and skips service-worker registration.
- Verified PLAN §8's leak budget: 50 planet transitions grow the JS heap 6.5% (target <10%).
- Shipped v1.1 to production and added `SENDEN-GEREKENLER.md`, listing the assets, accounts and decisions still needed from the owner alongside the known gaps.
- Added the project README with fresh production screenshots under `docs/screenshots/`; the old `screenshots/` shots predate the galaxy rewrite.
- Points of interest now cover 86 of 88 bodies (174 places, 167 cited): the eight bodies that had none were filled from their Wookieepedia locations category, and 12 previously uncited pins found their article.
- Fixed eleven pins that cited the wrong continuity — a canon world citing a Legends-only place or the reverse (Yoda's Hut, the Petranaki Arena, Lawquane's Farm, Csaplar, the Great Jedi Library and others).
- Added the points-of-interest research pipeline (`scripts/fetch-poi.mjs` + `scripts/slim-poi.mjs`) and its committed snapshot; `validate-lore` now rejects a citation that Wookieepedia does not have or that belongs to a different continuity than the body it sits on.
- Hyperlanes can now be selected on the map: clicking one opens its panel at `/galaxy?lane=<id>`, dims the rest of the network, and lists every stop with the grid square canon puts it in.
- Six of the 23 charted lanes can be flown end to end as a guided tour, generated from each world's own description rather than written by hand; the other lanes call almost entirely at worlds this archive holds no record for, and the panel says so instead of offering an empty flight.
- Added `docs/gorsel-uretim-promptlari.md`: copy-paste image prompts for every visual the project still lacks — 84 planet albedo maps, 12 night maps, 4 station surfaces, 88 Holocron cards, 33 character holo-busts and 3 brand assets, all cross-checked against the 88 body ids and 33 character ids in the data.
- Rewrote the README against the current repo: 88 bodies, 174 points of interest, the 23-lane hyperspace network, the test and CI shield, the measured bundle budget, and the open items including the one failing e2e test.
