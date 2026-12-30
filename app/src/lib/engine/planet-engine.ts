// PlanetEngine: the close-up "globe" view — one celestial body with archetype
// shader surface, atmosphere, clouds, rings, orbiting moons and its sun(s).
// Era-aware: destroyed worlds render as asteroid graveyards, Ilum gains its
// Starkiller trench, Death Stars appear in orbit only in their era.
// Rotation runs on simulated time; effect shaders run on wall-clock time.

import * as THREE from 'three'
import type { CelestialBody, EraId } from '../../types/lore'
import { rendersAsRubble, stationsForHost } from '../lore'
import { EngineBase, type BaseCallbacks } from './engine-base'
import {
  buildAuroras,
  buildAsteroidField,
  buildStationBody,
  buildLightningColumns,
  buildMistShell,
  buildSparks,
  buildTraffic,
  makeGlowTexture,
  type TrafficSystem,
} from './effects'
import { makeBodyMaterial, seedFrom } from './body-material'
import { getPlanetRotationHours } from '../../data/planet-rotations'
import {
  ATMO_FRAG,
  ATMO_VERT,
  CLOUD_FRAG,
  CLOUD_VERT,
  RING_FRAG,
  RING_VERT,
} from './planet-shaders'

export interface PoiScreenPos {
  id: string
  x: number
  y: number
  visible: boolean
}

export interface PlanetCallbacks extends BaseCallbacks {
  onPoiPositions?: (positions: PoiScreenPos[]) => void
}

const CLOUD_DENSITY: Record<string, number> = { temperate: 0.34, storm: 0.44, sickly: 0.32 }
const CLOUD_TINT: Record<string, string> = {
  temperate: '#f8fbff',
  storm: '#dde5f0',
  sickly: '#b8be8a',
}
const CLOUD_SPEED: Record<string, number> = { temperate: 0.0045, storm: 0.01, sickly: 0.0028 }

const CAM_DIR = new THREE.Vector3(0, 0.55, 3.1).normalize()
const CAM_NEAR = 3.15
/** arrival distance: the galaxy/system flight hands the camera over here, so
 *  the dive-in continues that approach instead of restarting from far away */
const CAM_FAR = 5.4
const INTRO_MS = 1000
const DEPART_MS = 620

function latLonToVec3(lat: number, lon: number, r: number): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - lat)
  const theta = THREE.MathUtils.degToRad(lon + 180)
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  )
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)
const easeInCubic = (t: number) => t * t * t

export class PlanetEngine extends EngineBase {
  private body!: CelestialBody
  private era: EraId = 'empire'
  private planetGroup = new THREE.Group()
  private planetMesh?: THREE.Mesh
  /** `size` is the body's own radius: moons and stations both cast eclipses */
  private moonOrbiters: { obj: THREE.Object3D; radius: number; periodDays: number; phase: number; size: number }[] = []
  private flare: { sprite: THREE.Sprite; along: number; size: number; aspect?: number; opacity: number }[] = []
  private sunDirs: { dir: THREE.Vector3; color: THREE.Color }[] = []
  private baseSunDirs: THREE.Vector3[] = []
  private sunSprites: THREE.Sprite[] = []
  private sunDirLight?: THREE.DirectionalLight
  private sunSyncedMats: THREE.ShaderMaterial[] = []
  private poiLocal: { id: string; pos: THREE.Vector3 }[] = []
  private poiCb?: (p: PoiScreenPos[]) => void
  private rotationHours = 24
  private isStation = false
  private asteroidUpdate?: (dt: number) => void
  private traffic?: TrafficSystem
  private lastWall = 0
  private lastSimSec = 0
  private spinAngle = 0
  private introStart = -1
  private departStart = -1
  private departFromDist = CAM_NEAR
  private poiFocus?: {
    poiId: string
    fromDir: THREE.Vector3
    fromDist: number
    toDist: number
    start: number
    ms: number
  }
  private onUserPointerDown = () => {
    this.poiFocus = undefined
  }

  constructor(canvas: HTMLCanvasElement, cb: PlanetCallbacks) {
    super(canvas, cb)
    this.poiCb = cb.onPoiPositions
  }

  init(body: CelestialBody, era: EraId) {
    this.body = body
    this.era = era
    this.lastSimSec = this.cb.getSimTime() / 1000
    this.initGL(CAM_DIR.clone().multiplyScalar(this.reducedMotion ? CAM_NEAR : CAM_FAR), 0.55)
    this.controls.minDistance = 1.5
    this.controls.maxDistance = 14
    this.addStarfield(900)
    this.buildSuns()

    if (rendersAsRubble(body, era)) {
      this.buildGraveyard()
    } else if (body.kind === 'station') {
      this.buildStationBody()
    } else {
      this.buildPlanet()
      this.buildMoons()
      this.buildOrbitingStations()
      this.buildArchetypeEffects()
    }

    this.buildFlare()
    this.canvas.addEventListener('pointerdown', this.onUserPointerDown)
    if (!this.reducedMotion) this.introStart = performance.now()
    this.start()
  }

  override resetView() {
    this.introStart = -1
    this.departStart = -1
    this.poiFocus = undefined
    this.setSunAngleDeg(0)
    super.resetView(CAM_DIR.clone().multiplyScalar(CAM_NEAR), new THREE.Vector3())
  }

  /** Rotate the system's sun direction(s) around the vertical axis so the
   *  visitor can sweep the day/night terminator live in Photo Mode. */
  setSunAngleDeg(deg: number) {
    if (!this.baseSunDirs.length) return
    const rad = THREE.MathUtils.degToRad(deg)
    const up = new THREE.Vector3(0, 1, 0)
    this.baseSunDirs.forEach((base, i) => {
      const next = base.clone().applyAxisAngle(up, rad).normalize()
      this.sunDirs[i].dir.copy(next)
      if (this.sunSprites[i]) {
        this.sunSprites[i].position.copy(next.clone().multiplyScalar(240))
      }
    })
    if (this.sunDirLight && this.sunDirs[0]) {
      this.sunDirLight.position.copy(this.sunDirs[0].dir.clone().multiplyScalar(50))
    }
    const s1 = this.sunDirs[0]?.dir
    const s2 = (this.sunDirs[1] ?? this.sunDirs[0])?.dir
    if (s1) {
      for (const mat of this.sunSyncedMats) {
        if (mat.uniforms.uSun1Dir) (mat.uniforms.uSun1Dir.value as THREE.Vector3).copy(s1)
        if (s2 && mat.uniforms.uSun2Dir) (mat.uniforms.uSun2Dir.value as THREE.Vector3).copy(s2)
      }
    }
  }

  /** Smoothly orbit the camera to face a surface point of interest. */
  focusPoi(poiId: string) {
    const entry = this.poiLocal.find((p) => p.id === poiId)
    if (!entry) return
    this.introStart = -1
    this.departStart = -1
    const targetDist = 2.45
    if (this.reducedMotion) {
      this.planetGroup.updateMatrixWorld()
      const worldDir = entry.pos.clone().applyMatrix4(this.planetGroup.matrixWorld).normalize()
      this.camera.position.copy(worldDir.multiplyScalar(targetDist))
      this.controls.target.set(0, 0, 0)
      this.controls.update()
      return
    }
    this.poiFocus = {
      poiId,
      fromDir: this.camera.position.clone().normalize(),
      fromDist: this.camera.position.length(),
      toDist: Math.min(this.camera.position.length(), targetDist),
      start: performance.now(),
      ms: 760,
    }
  }

  /** Camera pull-back away from the world; returns its duration so the caller
   *  can time the route swap to the end of the move. */
  depart(): number {
    if (this.reducedMotion) return 0
    this.departFromDist = this.camera.position.length()
    this.departStart = performance.now()
    this.introStart = -1
    return DEPART_MS
  }

  private buildSuns() {
    const suns = this.body.suns?.length
      ? this.body.suns
      : [{ name: 'Sun', color: '#FFEFD0' }]
    // primary sun to the camera-side right — day face greets the viewer,
    // terminator sweeps the left limb; twin suns sit a few degrees apart
    suns.slice(0, 2).forEach((sun, i) => {
      const angle = 0.45 + i * 0.09
      const dir = new THREE.Vector3(Math.cos(angle), 0.22 + i * 0.05, Math.sin(angle) * 0.9).normalize()
      this.baseSunDirs.push(dir.clone())
      this.sunDirs.push({ dir, color: new THREE.Color(sun.color) })
      const sprite = this.makeSunSprite(sun.color, 26 - i * 8)
      sprite.position.copy(dir.clone().multiplyScalar(240))
      this.sunSprites.push(sprite)
      this.scene.add(sprite)
    })

    // Subtle cool starlight bounce + strong directional sunlight for PBR ships,
    // moons and stations (metallic speculars come from EngineBase's PMREM env)
    const ambientLight = new THREE.AmbientLight(0x8aa8d8, 0.24)
    this.scene.add(ambientLight)
    if (this.sunDirs.length > 0) {
      const sunLight = new THREE.DirectionalLight(this.sunDirs[0].color, 2.2)
      sunLight.position.copy(this.sunDirs[0].dir.clone().multiplyScalar(50))
      this.sunDirLight = sunLight
      this.scene.add(sunLight)
    }
  }

  private bodyMaterial(body: CelestialBody): THREE.ShaderMaterial {
    const mat = makeBodyMaterial(body, this.era, this.sunDirs)
    this.timedMats.push(mat)
    this.sunSyncedMats.push(mat)
    this.loadSurfaceTextures(body.id, mat)
    return mat
  }

  private buildPlanet() {
    const recipe = this.body.renderRecipe
    const seed = seedFrom(this.body.id)
    this.rotationHours = getPlanetRotationHours(this.body.id)
    if (!this.isStation) {
      this.planetGroup.rotation.z = 0.12 // realistic natural axial tilt
    }

    const segments = this.quality.planetSegments
    const geo = new THREE.SphereGeometry(1, segments, segments)
    const surface = this.bodyMaterial(this.body)
    this.planetMesh = new THREE.Mesh(geo, surface)
    this.planetGroup.add(this.planetMesh)
    this.scene.add(this.planetGroup)
    this.registerPois(1.015)
    const [s1, s2] = [this.sunDirs[0], this.sunDirs[1] ?? this.sunDirs[0]]
    const hasSun2 = this.sunDirs.length > 1 ? 1 : 0
    const effects = recipe.effects ?? []

    // atmosphere shell
    if (recipe.atmosphere) {
      const atmoMat = new THREE.ShaderMaterial({
        vertexShader: ATMO_VERT,
        fragmentShader: ATMO_FRAG,
        uniforms: {
          uColor: { value: new THREE.Color(recipe.atmosphere.color) },
          uDensity: { value: recipe.atmosphere.density },
          uTime: { value: 0 },
          uSun1Dir: { value: s1.dir },
          uSun1Color: { value: s1.color },
          uSun2Dir: { value: s2.dir },
          uHasSun2: { value: hasSun2 },
          // lava worlds light their own sky from below on the night side
          uGlow: {
            value:
              recipe.archetype === 'lava' || effects.includes('lava-glow')
                ? new THREE.Color('#ff5a1f').multiplyScalar(0.55)
                : new THREE.Color(0, 0, 0),
          },
        },
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
      })
      this.timedMats.push(atmoMat)
      this.sunSyncedMats.push(atmoMat)
      this.planetGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.065, 64, 64), atmoMat))
    }

    // cloud layer — fog worlds tint their deck toward the atmosphere so the
    // canopy reads as haze rather than bright terrestrial cloud
    const cloudsKind = recipe.textures?.clouds
    if (cloudsKind) {
      const tint =
        recipe.archetype === 'swamp-fog' && recipe.atmosphere
          ? new THREE.Color(recipe.atmosphere.color).multiplyScalar(0.55)
          : new THREE.Color(CLOUD_TINT[cloudsKind] ?? '#ffffff')
      const cloudMat = new THREE.ShaderMaterial({
        vertexShader: CLOUD_VERT,
        fragmentShader: CLOUD_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uSeed: { value: seed + 3.7 },
          uDensity: { value: CLOUD_DENSITY[cloudsKind] ?? 0.45 },
          uSpeed: { value: CLOUD_SPEED[cloudsKind] ?? 0.0045 },
          uTint: { value: tint },
          uSun1Dir: { value: s1.dir },
          uSun1Color: { value: s1.color },
          uSun2Dir: { value: s2.dir },
          uSun2Color: { value: s2.color },
          uHasSun2: { value: this.sunDirs.length > 1 ? 1 : 0 },
        },
        transparent: true,
        depthWrite: false,
      })
      this.timedMats.push(cloudMat)
      this.sunSyncedMats.push(cloudMat)
      this.planetGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.014, 96, 96), cloudMat))
      // the surface casts the deck's shadow from the same field
      surface.uniforms.uCloudCover.value = cloudMat.uniforms.uDensity.value
      surface.uniforms.uCloudSpeed.value = cloudMat.uniforms.uSpeed.value
      surface.uniforms.uCloudSeed.value = cloudMat.uniforms.uSeed.value
    }

    // rings
    if (recipe.rings) {
      const { innerRadius, outerRadius, tilt, kind } = recipe.rings
      const ringGeo = new THREE.RingGeometry(innerRadius, outerRadius, 180, 1)
      // remap uv.x to radial 0..1 for the shader
      const uv = ringGeo.attributes.uv as THREE.BufferAttribute
      const pos = ringGeo.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < uv.count; i++) {
        const x = pos.getX(i)
        const y = pos.getY(i)
        const r = (Math.hypot(x, y) - innerRadius) / (outerRadius - innerRadius)
        uv.setXY(i, r, 0.5)
      }
      const ringMat = new THREE.ShaderMaterial({
        vertexShader: RING_VERT,
        fragmentShader: RING_FRAG,
        uniforms: {
          uColor: { value: new THREE.Color(kind === 'bone' ? '#d8d0c0' : '#b09878') },
          uSeed: { value: seed },
          uBone: { value: kind === 'bone' ? 1 : 0 },
          uSun1Dir: { value: s1.dir },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
      const ring = new THREE.Mesh(ringGeo, ringMat)
      this.sunSyncedMats.push(ringMat)
      ring.rotation.x = Math.PI / 2 + THREE.MathUtils.degToRad(tilt)
      this.scene.add(ring)
      // and the ring shadows the globe
      surface.uniforms.uRingRadii.value.set(innerRadius, outerRadius)
      surface.uniforms.uRingNormal.value.set(0, 0, 1).applyEuler(ring.rotation)
      surface.uniforms.uRingBone.value = kind === 'bone' ? 1 : 0
    }
  }

  private registerPois(radius: number) {
    this.poiLocal = (this.body.poi ?? []).map((p) => ({
      id: p.id,
      pos: latLonToVec3(p.lat, p.lon, radius),
    }))
  }

  /** the viewed body IS a station (Death Star pages) */
  private buildStationBody() {
    const ds = buildStationBody(this.body, 1, seedFrom(this.body.id))
    const s1 = this.sunDirs[0]
    for (const m of ds.materials) {
      ;(m.uniforms.uSun1Dir.value as THREE.Vector3).copy(s1.dir)
      ;(m.uniforms.uSun1Color.value as THREE.Color).copy(s1.color)
    }
    this.timedMats.push(...ds.materials)
    this.sunSyncedMats.push(...ds.materials)
    this.planetGroup.add(ds.object)
    this.scene.add(this.planetGroup)
    this.isStation = true
    this.registerPois(1.015)
  }

  /** destroyed world: asteroid graveyard instead of a globe */
  private buildGraveyard() {
    const s1 = this.sunDirs[0]
    const field = buildAsteroidField(650, 0.7, 2.3, s1.dir, s1.color)
    this.sunSyncedMats.push(...field.materials)
    this.scene.add(field.object)
    this.asteroidUpdate = field.update
  }

  private buildMoons() {
    const detail = this.body.moonsDetail ?? []
    const plainNames = this.body.moons ?? []
    // detailed moons render with their real recipes; leftovers get muted rock
    const total = Math.min(Math.max(detail.length, plainNames.length, this.body.stats?.moonCount ?? 0), 4)
    for (let i = 0; i < total; i++) {
      const det = detail[i]
      const size = det ? 0.13 : 0.045 + (i % 3) * 0.02
      let mesh: THREE.Mesh
      if (det) {
        mesh = new THREE.Mesh(
          new THREE.SphereGeometry(size, 48, 48),
          this.bodyMaterial(det),
        )
      } else {
        mesh = new THREE.Mesh(
          new THREE.SphereGeometry(size, 24, 24),
          // lit, so the moon shows a phase instead of a flat grey disc
          new THREE.MeshStandardMaterial({ color: new THREE.Color('#9a938c'), roughness: 1, metalness: 0 }),
        )
      }
      this.scene.add(mesh)
      const radius = 2.1 + i * 0.75
      this.moonOrbiters.push({
        obj: mesh,
        radius,
        periodDays: 4 + i * 6,
        phase: (i * Math.PI * 2) / Math.max(total, 1) + seedFrom(this.body.id),
        size,
      })
      this.addOrbitLine(radius)
    }
  }

  /** Death Stars & co. in orbit, era-gated */
  private buildOrbitingStations() {
    const stations = stationsForHost(this.body.id, this.era)
    stations.forEach((station, i) => {
      const ds = buildStationBody(station, 0.2, seedFrom(station.id))
      const s1 = this.sunDirs[0]
      for (const m of ds.materials) {
        ;(m.uniforms.uSun1Dir.value as THREE.Vector3).copy(s1.dir)
        ;(m.uniforms.uSun1Color.value as THREE.Color).copy(s1.color)
      }
      this.timedMats.push(...ds.materials)
      this.sunSyncedMats.push(...ds.materials)
      this.scene.add(ds.object)
      const radius = 3.1 + i * 0.6
      this.moonOrbiters.push({
        obj: ds.object,
        radius,
        periodDays: 18 + i * 7,
        phase: 1.1 + i,
        size: 0.2,
      })
      this.addOrbitLine(radius)
    })
  }

  private addOrbitLine(radius: number) {
    const pts: THREE.Vector3[] = []
    for (let a = 0; a <= 128; a++) {
      const t = (a / 128) * Math.PI * 2
      pts.push(new THREE.Vector3(Math.cos(t) * radius, 0, Math.sin(t) * radius))
    }
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x2a3648, transparent: true, opacity: 0.35 }),
    )
    this.scene.add(line)
  }

  /** Lens flare for the primary sun: a subtle horizontal anamorphic streak at
   *  the sun plus optical ghosts along the screen axis, faded when the globe
   *  or screen edge hides the sun. Plain sprites, zero extra render passes. */
  private buildFlare() {
    const sun = '#' + this.sunDirs[0].color.getHexString()
    // along: 1 = on the sun, 0 = screen centre, negative = mirrored past it
    const ghosts: [number, number, string, number, number?][] = [
      [1.0, 0.042, sun, 0.26, 9.5], // classic 1977–1983 anamorphic streak
      [0.62, 0.05, sun, 0.26],
      [0.25, 0.022, '#9fe8ff', 0.2],
      [-0.18, 0.06, '#66d9ff', 0.12],
      [-0.5, 0.11, '#9f7bff', 0.08],
      [-0.85, 0.035, sun, 0.18],
    ]
    for (const [along, size, color, opacity, aspect] of ghosts) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: makeGlowTexture(color),
          blending: THREE.AdditiveBlending,
          depthTest: false,
          depthWrite: false,
          transparent: true,
          opacity: 0,
        }),
      )
      sprite.renderOrder = 10
      this.scene.add(sprite)
      this.flare.push({ sprite, along, size, aspect, opacity })
    }
  }

  private updateFlare() {
    if (!this.flare.length) return
    const dir = this.sunDirs[0].dir
    const cam = this.camera.position
    const ndc = FLARE_NDC.copy(dir).multiplyScalar(240).project(this.camera)
    // the globe (unit sphere at the origin) between camera and sun eclipses it
    const b = cam.dot(dir)
    const disc = b * b - (cam.lengthSq() - 1)
    const occluded = b < 0 ? THREE.MathUtils.smoothstep(disc, 0, 0.12) : 0
    const edge = 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(ndc.x), Math.abs(ndc.y)), 1, 1.4)
    const visible = ndc.z < 1 ? edge * (1 - occluded) : 0
    const depth = 2
    const screenH = 2 * depth * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    for (const g of this.flare) {
      const p = FLARE_P.set(ndc.x * g.along, ndc.y * g.along, 0.5).unproject(this.camera)
      g.sprite.position.copy(cam).add(p.sub(cam).normalize().multiplyScalar(depth))
      const h = g.size * screenH
      g.sprite.scale.set(h * (g.aspect ?? 1), h, 1)
      ;(g.sprite.material as THREE.SpriteMaterial).opacity = g.opacity * visible
    }
  }

  /** eclipse casters for the surface shader: moons and orbiting stations */
  private updateEclipses() {
    const mat = this.planetMesh?.material as THREE.ShaderMaterial | undefined
    if (!mat) return
    const casters = this.moonOrbiters.slice(0, 4)
    casters.forEach((m, i) => {
      const p = m.obj.position
      ;(mat.uniforms.uMoons.value as THREE.Vector4[])[i].set(p.x, p.y, p.z, m.size)
    })
    mat.uniforms.uMoonCount.value = casters.length
  }

  /** liveliness pass: per-archetype ambient effects */
  private buildArchetypeEffects() {
    const recipe = this.body.renderRecipe
    const effects = recipe.effects ?? []
    const seed = seedFrom(this.body.id)

    if (recipe.archetype === 'ice') {
      const kyber = effects.includes('kyber-glint')
      const aurora = buildAuroras(
        1,
        kyber ? '#9fd0ff' : '#66ffc2',
        kyber ? '#c9a7ff' : '#66D9FF',
      )
      this.timedMats.push(...aurora.materials)
      this.planetGroup.add(aurora.object)
    }

    if (recipe.archetype === 'lava') {
      const count = effects.includes('ash-particles') ? 110 : 60
      const sparks = buildSparks(count, this.renderer.getPixelRatio())
      this.timedMats.push(...sparks.materials)
      this.planetGroup.add(sparks.object)
    }

    if (effects.includes('red-mist')) {
      const mist = buildMistShell(1.1, '#d0402e', seed)
      this.timedMats.push(...mist.materials)
      this.planetGroup.add(mist.object)
    }

    if (recipe.archetype === 'dark-storm') {
      const bolts = buildLightningColumns(8, 1)
      this.timedMats.push(...bolts.materials)
      this.planetGroup.add(bolts.object)
    }

    if (effects.includes('traffic')) {
      const count = this.body.id === 'coruscant' ? 16 : 10
      this.traffic = buildTraffic(count, 1.15, this.body.id)
      this.scene.add(this.traffic.group)
    }
  }

  protected update(simMs: number) {
    const simSec = simMs / 1000
    const simDt = Math.max(0, simSec - this.lastSimSec)
    this.lastSimSec = simSec
    const dt = Math.max(0, Math.min(this.wallSec - this.lastWall, 0.1))
    this.lastWall = this.wallSec

    // Planets rotate with visible real-time prograde spin calibrated to canon rotation hours,
    // pausing when the sim clock pauses and scaling smoothly with clock speed without strobing.
    const timeRatio = simDt <= 1e-6 ? 0 : dt > 1e-5 ? simDt / dt : 1
    const timeScale = timeRatio === 0 ? 0 : Math.min(1 + Math.log10(Math.max(1, timeRatio)) * 1.5, 8)
    const baseSpeed = this.isStation ? 0.03 : (24 / this.rotationHours) * 0.035
    this.spinAngle = (this.spinAngle + dt * baseSpeed * timeScale) % (Math.PI * 2)
    this.planetGroup.rotation.y = this.spinAngle

    for (const m of this.moonOrbiters) {
      const ang = m.phase + ((simSec / 86400) / m.periodDays) * Math.PI * 2
      m.obj.position.set(Math.cos(ang) * m.radius, 0, Math.sin(ang) * m.radius)
    }

    this.updateEclipses()
    this.asteroidUpdate?.(dt)
    this.traffic?.update(this.wallSec, ORIGIN)
    this.updateFlare()

    // smooth camera orbit to a selected POI
    if (this.poiFocus) {
      const entry = this.poiLocal.find((p) => p.id === this.poiFocus!.poiId)
      if (!entry) {
        this.poiFocus = undefined
      } else {
        const t = Math.min((performance.now() - this.poiFocus.start) / this.poiFocus.ms, 1)
        const e = easeOutCubic(t)
        this.planetGroup.updateMatrixWorld()
        const toDir = entry.pos.clone().applyMatrix4(this.planetGroup.matrixWorld).normalize()
        // slightly elevate above the equator if needed so framing stays balanced
        const dir = this.poiFocus.fromDir.clone().lerp(toDir, e).normalize()
        const dist = THREE.MathUtils.lerp(this.poiFocus.fromDist, this.poiFocus.toDist, e)
        this.camera.position.copy(dir.multiplyScalar(dist))
        this.camera.lookAt(0, 0, 0)
        if (t >= 1) this.poiFocus = undefined
      }
    } else if (this.introStart >= 0) {
      const t = (performance.now() - this.introStart) / INTRO_MS
      if (t >= 1) {
        this.introStart = -1
      } else {
        const d = THREE.MathUtils.lerp(CAM_FAR, CAM_NEAR, easeOutCubic(t))
        this.camera.position.normalize().multiplyScalar(d)
      }
    } else if (this.departStart >= 0) {
      const t = (performance.now() - this.departStart) / DEPART_MS
      const d = THREE.MathUtils.lerp(this.departFromDist, this.departFromDist * 2.6, easeInCubic(Math.min(t, 1)))
      this.camera.position.normalize().multiplyScalar(d)
    }

    if (this.poiCb && this.poiLocal.length && (this.planetMesh || this.isStation)) {
      const half = { w: this.canvas.clientWidth / 2, h: this.canvas.clientHeight / 2 }
      const camDir = new THREE.Vector3()
      this.camera.getWorldPosition(camDir)
      const out: PoiScreenPos[] = this.poiLocal.map(({ id, pos }) => {
        const world = pos.clone().applyMatrix4(this.planetGroup.matrixWorld)
        const toCam = camDir.clone().sub(world).normalize()
        const normal = world.clone().normalize()
        const facing = normal.dot(toCam) > 0.12
        const proj = world.clone().project(this.camera)
        return {
          id,
          x: proj.x * half.w + half.w,
          y: -proj.y * half.h + half.h,
          visible: facing && proj.z < 1,
        }
      })
      this.poiCb(out)
    }
  }

  override dispose() {
    this.canvas.removeEventListener('pointerdown', this.onUserPointerDown)
    super.dispose()
  }
}

const ORIGIN = new THREE.Vector3()
// per-frame scratch for the flare, so the render loop allocates nothing
const FLARE_NDC = new THREE.Vector3()
const FLARE_P = new THREE.Vector3()
