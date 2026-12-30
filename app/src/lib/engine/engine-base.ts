// Shared imperative three.js scaffolding for the planet/system views:
// renderer + bloom composer + starfield + RAF loop + resize + disposal.
// Same architectural pattern as the original globe-engine.ts.

import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { qualitySettings } from '../quality'
import { STAR_FRAG, STAR_VERT } from './planet-shaders'
import { applySurfaceTextures, type SurfaceTextureLease } from './planet-textures'

/** Subtle 1977–1983 optical-composite finishing pass: soft radial lens
 *  vignette applied in linear HDR space right before ACES tone mapping. */
const OPTICAL_VIGNETTE_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uStrength: { value: 0.18 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uStrength;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 p = vUv * 2.0 - 1.0;
      float r2 = dot(p, p);
      float vig = 1.0 - smoothstep(0.55, 2.15, r2) * uStrength;
      gl_FragColor = vec4(c.rgb * vig, c.a);
    }
  `,
}

export interface BaseCallbacks {
  /** simulated ms epoch — drives rotations and orbits */
  getSimTime: () => number
  onFps?: (fps: number) => void
  onAssetError?: (error: Error) => void
  onContextLost?: () => void
  onContextRestored?: () => void
}

/** A full-screen pass draws one quad, so warming its program only needs a quad
 *  under an orthographic camera. The attributes have to match three's own
 *  FullScreenQuad exactly — position and uv, no normal: a normal attribute adds
 *  `HAS_NORMAL` to the shader, which is a different program, so the warm-up
 *  would compile one set and the first frame would still compile the other. */
const QUAD_CAMERA = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
const QUAD_GEOMETRY = new THREE.BufferGeometry()
QUAD_GEOMETRY.setAttribute(
  'position',
  new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3),
)
QUAD_GEOMETRY.setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2))

/** The shader materials a post-processing pass owns. They are found by scanning
 *  the pass's own values rather than by field name: the bloom chain keeps some
 *  of them in an array and some behind names three has renamed between
 *  releases, and a warm-up that silently stopped finding them would look like
 *  it still worked. */
export function passMaterials(pass: object): THREE.ShaderMaterial[] {
  const found: THREE.ShaderMaterial[] = []
  for (const value of Object.values(pass)) {
    if (value instanceof THREE.ShaderMaterial) found.push(value)
    else if (Array.isArray(value)) {
      for (const item of value) if (item instanceof THREE.ShaderMaterial) found.push(item)
    }
  }
  return found
}

/** throwaway scene holding one quad per material, for compileAsync to walk */
function quadScene(materials: THREE.ShaderMaterial[]): THREE.Scene {
  const scene = new THREE.Scene()
  for (const material of materials) scene.add(new THREE.Mesh(QUAD_GEOMETRY, material))
  return scene
}

export abstract class EngineBase {
  protected renderer!: THREE.WebGLRenderer
  protected composer!: EffectComposer
  protected scene = new THREE.Scene()
  protected camera!: THREE.PerspectiveCamera
  protected controls!: OrbitControls
  protected canvas: HTMLCanvasElement
  protected cb: BaseCallbacks
  /** wall-clock seconds since start — drives effect shaders at constant rate
   *  regardless of sim-time speed (no strobing at 1h/s) */
  protected wallSec = 0
  /** materials whose uTime uniform should tick with wallSec */
  protected timedMats: THREE.ShaderMaterial[] = []
  protected reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  protected quality = qualitySettings()
  /** Subclasses with PBR materials (ships, moons, Ringworld) use the PMREM
   *  deep-space environment; pure shader scenes like GalaxyEngine skip it. */
  protected needsEnvironment = true
  private flight?: {
    getTarget: () => THREE.Vector3
    from: THREE.Vector3
    fromTarget: THREE.Vector3
    endDist: number
    start: number
    ms: number
  }
  private raf = 0
  private disposed = false
  private startWall = 0
  private fpsCount = 0
  private fpsLast = 0
  private resizeObs?: ResizeObserver
  private readonly textureAbort = new AbortController()
  private textureLeases: SurfaceTextureLease[] = []
  private ownedTextures: THREE.Texture[] = []
  private envRT?: THREE.WebGLRenderTarget
  private initialCamPos = new THREE.Vector3()
  private initialTarget = new THREE.Vector3()
  private contextLostHandler?: (e: Event) => void
  private contextRestoredHandler?: () => void

  constructor(canvas: HTMLCanvasElement, cb: BaseCallbacks) {
    this.canvas = canvas
    this.cb = cb
  }

  protected initGL(camPos: THREE.Vector3, bloomStrength: number) {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    })
    this.quality = qualitySettings()
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.quality.maxPixelRatio))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    // Filmic roll-off so HDR suns, lava channels and bloom compress cleanly
    // instead of clipping to flat saturated patches; OutputPass applies this
    // together with the sRGB encode on the final blit.
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 4000)
    this.camera.position.copy(camPos)
    this.initialCamPos.copy(camPos)

    this.controls = new OrbitControls(this.camera, this.canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.08
    this.controls.enablePan = false
    this.initialTarget.copy(this.controls.target)

    this.contextLostHandler = (e: Event) => {
      e.preventDefault()
      this.cb.onContextLost?.()
    }
    this.contextRestoredHandler = () => {
      this.cb.onContextRestored?.()
    }
    this.canvas.addEventListener('webglcontextlost', this.contextLostHandler)
    this.canvas.addEventListener('webglcontextrestored', this.contextRestoredHandler)

    if (this.needsEnvironment) this.buildSpaceEnvironment()

    const size = new THREE.Vector2()
    this.renderer.getSize(size)
    // Hardware MSAA on the composer target (WebGL2): without explicit samples
    // an EffectComposer turns off canvas antialiasing and leaves planet limbs,
    // orbit rings and ship silhouettes stepped.
    const renderTarget = new THREE.WebGLRenderTarget(
      Math.max(size.x, 1),
      Math.max(size.y, 1),
      {
        type: THREE.HalfFloatType,
        samples: this.renderer.capabilities.isWebGL2 ? this.quality.msaa : 0,
      },
    )
    // The composer stays even when bloom is off: `OutputPass` is what encodes
    // the frame to sRGB + ACES for every material, and the custom body/atmosphere
    // shaders carry no `colorspace_fragment` of their own.
    this.composer = new EffectComposer(this.renderer, renderTarget)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    if (this.quality.bloom) {
      // tight radius: a wide bloom smears city lights into a visible
      // rectangular halo from the pass's own downsample chain
      this.composer.addPass(new UnrealBloomPass(size, bloomStrength, 0.34, 0.88))
    }
    this.composer.addPass(new ShaderPass(OPTICAL_VIGNETTE_SHADER))
    this.composer.addPass(new OutputPass())

    this.resizeObs = new ResizeObserver(() => this.resize())
    this.resizeObs.observe(this.canvas.parentElement ?? this.canvas)
    this.resize()
  }

  /** Procedural deep-space HDR environment map so metallic PBR hulls
   *  (ambient ships, satellites, Ringworld) reflect real starlight & nebula
   *  tones instead of pitch black. Baked once per engine with zero assets. */
  private buildSpaceEnvironment() {
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer)
      pmrem.compileEquirectangularShader()
      const envScene = new THREE.Scene()
      envScene.background = new THREE.Color('#070b14')

      const sphereGeo = new THREE.SphereGeometry(1, 16, 12)
      const mats: THREE.Material[] = []
      const emitters: [THREE.Vector3, number, string, number][] = [
        // warm primary starlight reflection lobe
        [new THREE.Vector3(14, 5, 10), 4.5, '#ffefd0', 4.0],
        // cool galactic-band fill
        [new THREE.Vector3(-12, 8, -10), 9.0, '#6aa6ff', 1.15],
        // subtle deep rim bounce from below
        [new THREE.Vector3(2, -14, -6), 10.0, '#2a3e66', 0.75],
      ]
      for (const [pos, scale, hex, intensity] of emitters) {
        const mat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(hex).multiplyScalar(intensity),
        })
        mats.push(mat)
        const m = new THREE.Mesh(sphereGeo, mat)
        m.position.copy(pos)
        m.scale.setScalar(scale)
        envScene.add(m)
      }

      this.envRT = pmrem.fromScene(envScene, 0.04)
      this.scene.environment = this.envRT.texture
      this.scene.environmentIntensity = 0.9

      sphereGeo.dispose()
      for (const mat of mats) mat.dispose()
      pmrem.dispose()
    } catch {
      // Minimal headless WebGL fallbacks can skip PMREM without failing boot
    }
  }

  protected addStarfield(radius: number) {
    const N = this.quality.starCount
    const pos = new Float32Array(N * 3)
    const col = new Float32Array(N * 3)
    const size = new Float32Array(N)
    const phase = new Float32Array(N)
    const c = new THREE.Color()
    for (let i = 0; i < N; i++) {
      // 25% of stars biased toward a galactic band for depth
      const banded = i % 4 === 0
      const u = Math.random() * 2 - 1
      const theta = Math.random() * Math.PI * 2
      const y = banded ? u * 0.18 : u
      const r = Math.sqrt(Math.max(0, 1 - y * y))
      const p = new THREE.Vector3(r * Math.cos(theta), y, r * Math.sin(theta))
      if (banded) p.applyAxisAngle(new THREE.Vector3(1, 0, 0), 0.5)
      p.multiplyScalar(radius * (0.9 + Math.random() * 0.1))
      pos.set([p.x, p.y, p.z], i * 3)
      // real skies are mostly faint stars with a handful of bright ones; a flat
      // random spread is what makes a starfield read as scattered confetti
      const rank = Math.pow(Math.random(), 2.6)
      const hue = Math.random()
      c.setHSL(
        hue > 0.93 ? 0.06 : hue > 0.84 ? 0.11 : 0.58 + Math.random() * 0.07,
        hue > 0.84 ? 0.55 : 0.28,
        0.55 + rank * 0.4,
      )
      c.multiplyScalar(0.35 + rank * 0.65)
      col.set([c.r, c.g, c.b], i * 3)
      size[i] = 0.5 + rank * 2.3
      // ~1 in 3 stars twinkles; the rest hold steady (phase 0 -> constant term)
      phase[i] = Math.random() < 0.34 ? Math.random() : 0
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
    const mat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: {
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uTime: { value: 0 },
        uOpacity: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
    })
    const stars = new THREE.Points(geo, mat)
    stars.frustumCulled = false
    this.scene.add(stars)
    this.timedMats.push(mat)
  }

  /** Binds streamed KTX2 maps to an engine-owned material. The engine owns
   * both cancellation and cache leases, so navigation cannot write into a
   * disposed material or evict a texture that is still on screen. */
  protected loadSurfaceTextures(id: string, material: THREE.ShaderMaterial) {
    void applySurfaceTextures(id, material, this.renderer, this.textureAbort.signal)
      .then((lease) => {
        if (this.textureAbort.signal.aborted) lease.release()
        else this.textureLeases.push(lease)
      })
      .catch((error: unknown) => {
        if (this.textureAbort.signal.aborted) return
        const reported = error instanceof Error ? error : new Error(`Surface textures failed for ${id}: ${String(error)}`)
        if (this.cb.onAssetError) this.cb.onAssetError(reported)
        else console.error(reported)
      })
  }

  /** Camera approach: ease from wherever the viewer is to `endDist` away from
   *  a (possibly moving) target. Returns the flight duration in ms — 0 when
   *  reduced motion is on, so the caller navigates immediately instead.
   *  Orbit input is suspended for the duration. */
  flyTo(getTarget: () => THREE.Vector3, endDist: number, ms = 1250): number {
    if (this.reducedMotion) return 0
    this.flight = {
      getTarget,
      from: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      endDist,
      start: performance.now(),
      ms,
    }
    this.controls.enabled = false
    return ms
  }

  protected get flying(): boolean {
    return this.flight !== undefined
  }

  /** Runs after update() so a subclass's own camera work (system follow) does
   *  not fight the flight for the same frame. */
  private tickFlight() {
    const f = this.flight
    if (!f) return
    const target = f.getTarget()
    const k = Math.min((performance.now() - f.start) / f.ms, 1)
    // ease-in-out: leaves the overview gently, settles without overshoot
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
    const dir = f.from.clone().sub(target)
    if (dir.lengthSq() < 1e-8) dir.set(0, 0.4, 1)
    const arrival = target.clone().add(dir.normalize().multiplyScalar(f.endDist))
    this.camera.position.lerpVectors(f.from, arrival, e)
    this.controls.target.lerpVectors(f.fromTarget, target, e)
    this.camera.lookAt(this.controls.target)
    if (k >= 1) {
      this.flight = undefined
      this.controls.enabled = true
    }
  }

  /** Cancel an in-progress camera flight and restore orbit input. */
  cancelFlight() {
    this.flight = undefined
    this.controls.enabled = true
  }

  /** Zoom camera distance along current view ray (<1 zooms in, >1 zooms out). */
  zoomBy(factor: number) {
    if (this.disposed) return
    this.cancelFlight()
    const offset = this.camera.position.clone().sub(this.controls.target)
    const minD = Math.max(0.5, this.controls.minDistance)
    const maxD = Number.isFinite(this.controls.maxDistance) ? this.controls.maxDistance : 400
    const nextDist = THREE.MathUtils.clamp(offset.length() * factor, minD, maxD)
    if (offset.lengthSq() < 1e-8) offset.set(0, 0.4, 1)
    this.camera.position.copy(this.controls.target).add(offset.normalize().multiplyScalar(nextDist))
    this.controls.update()
  }

  /** Reset camera and target back to the view's default framing. */
  resetView(pos?: THREE.Vector3, target?: THREE.Vector3) {
    if (this.disposed) return
    this.cancelFlight()
    this.camera.position.copy(pos ?? this.initialCamPos)
    this.controls.target.copy(target ?? this.initialTarget)
    this.camera.lookAt(this.controls.target)
    this.controls.update()
  }

  /** Soft additive sun glow sprite (canvas radial gradient). */
  protected makeSunSprite(color: string, scale: number): THREE.Sprite {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 128
    const ctx = cv.getContext('2d')!
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.18, color)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    const tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace
    this.ownedTextures.push(tex)
    const mat = new THREE.SpriteMaterial({
      map: tex,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    })
    const sprite = new THREE.Sprite(mat)
    sprite.scale.setScalar(scale)
    return sprite
  }

  /** Compiling this scene's programs is what stalls the first frame — profiled
   *  at ~2s inside the driver, with JS accounting for barely a tenth of it.
   *  `compileAsync` hands that work to KHR_parallel_shader_compile where the
   *  browser has it, so the loop waits on a promise instead of the main thread
   *  freezing; without the extension three resolves once compilation is done
   *  and behaviour matches the old path. */
  start() {
    void this.warm().then(() => {
      if (!this.disposed) this.runLoop()
    })
  }

  /** Warms every program the first frame would otherwise compile. */
  private async warm() {
    // A program is keyed partly by what it draws into, so warming up against
    // the canvas while the composer then draws into its own linear target had
    // three compile every material a second time on the first frame — the
    // stall this call exists to remove. Compile against the buffer the frames
    // will actually use.
    this.renderer.setRenderTarget(this.composer.renderTarget1)
    await this.renderer.compileAsync(this.scene, this.camera)

    // The scene's own materials were only half of it: three compiles a
    // post-processing pass's program the first time that pass draws, which is
    // the first frame — the eight programs of the bloom chain plus the output
    // encode landed there, after this warm-up had finished. Warming them the
    // same way needs the same keying care: everything inside the chain draws
    // into a linear half-float buffer, and only the pass that ends the chain
    // draws to the canvas.
    // The pass that ends the chain is left out on purpose. `OutputPass`
    // chooses its own defines inside render() — the sRGB transfer and the tone
    // mapping it was configured with — so warming it beforehand compiles a
    // program the first frame immediately replaces, which is one compile added
    // rather than removed. Every pass before it keeps its defines fixed and
    // draws into a linear half-float buffer, which is what this warms.
    const last = this.composer.passes.filter((pass) => pass.enabled).at(-1)
    const buffered = this.composer.passes
      .filter((pass) => pass !== last)
      .flatMap((pass) => passMaterials(pass))
    if (buffered.length > 0) {
      this.renderer.setRenderTarget(this.composer.renderTarget1)
      await this.renderer.compileAsync(quadScene(buffered), QUAD_CAMERA)
    }
    this.renderer.setRenderTarget(null)
  }

  private runLoop() {
    this.fpsLast = performance.now()
    this.startWall = performance.now()
    const loop = () => {
      if (this.disposed) return
      this.raf = requestAnimationFrame(loop)
      this.wallSec = (performance.now() - this.startWall) / 1000
      for (const mat of this.timedMats) mat.uniforms.uTime.value = this.wallSec
      this.controls.update()
      this.update(this.cb.getSimTime())
      this.tickFlight()
      this.composer.render()
      this.fpsCount++
      const now = performance.now()
      if (now - this.fpsLast >= 1000) {
        this.cb.onFps?.((this.fpsCount * 1000) / (now - this.fpsLast))
        this.fpsCount = 0
        this.fpsLast = now
      }
    }
    loop()
  }

  protected abstract update(simMs: number): void

  /** A PNG data URL of the current frame. Rendering once more in the same
   *  synchronous call means the drawing buffer still holds the pixels when we
   *  read it, so this works without the perf cost of `preserveDrawingBuffer`.
   *  Used by the era crossfade to freeze the outgoing scene before it rebuilds. */
  snapshot(): string | null {
    if (this.disposed) return null
    try {
      this.composer.render()
      return this.renderer.domElement.toDataURL('image/png')
    } catch {
      return null
    }
  }

  private resize() {
    const el = this.canvas.parentElement ?? this.canvas
    const w = el.clientWidth
    const h = el.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.composer.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  dispose() {
    this.disposed = true
    this.textureAbort.abort()
    for (const lease of this.textureLeases) lease.release()
    this.textureLeases = []
    cancelAnimationFrame(this.raf)
    if (this.contextLostHandler) {
      this.canvas.removeEventListener('webglcontextlost', this.contextLostHandler)
    }
    if (this.contextRestoredHandler) {
      this.canvas.removeEventListener('webglcontextrestored', this.contextRestoredHandler)
    }
    this.resizeObs?.disconnect()
    this.controls.dispose()
    for (const tex of this.ownedTextures) tex.dispose()
    this.ownedTextures = []
    this.scene.environment = null
    this.envRT?.dispose()
    this.envRT = undefined
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose())
      else mat?.dispose()
    })
    this.composer.dispose()
    this.renderer.dispose()
  }
}
