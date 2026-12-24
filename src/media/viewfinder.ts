import { cameraFor, ensureLut } from '../cameras/registry'
import { Engine } from '../engine/engine'
import { frameLayout, overlay } from '../engine/frames'
import { cropAspect, fitOutput, sourceMatrix } from '../engine/geometry'
import { resolveLook, type Look, type Recipe } from '../engine/recipe'
import { rng } from '../engine/rng'

export interface LiveStats { fps: number; ms: number; scale: number; w: number; h: number }

type Video = HTMLVideoElement & { requestVideoFrameCallback?: (f: () => void) => number; cancelVideoFrameCallback?: (n: number) => void }

/** Renders the camera (or a playing video) through the engine into a visible canvas, outside React. */
export class Viewfinder {
  readonly engine: Engine
  recipe: Recipe
  zoom = 1
  mirror = false
  /** Longest side in recording mode; null = fit the screen. */
  fixed: number | null = null
  screenShort = 720
  onStats?: (s: LiveStats) => void
  onError?: (e: unknown) => void
  /** Clean picture for "hold to compare". */
  bypass = false
  private look!: Look
  private lookFor: Recipe | null = null
  private over: HTMLCanvasElement | null = null
  private raf = 0
  private vfc = 0
  private running = false
  private frame = 1
  private lastDraw = 0
  private lastTick = 0
  private slow = 0
  private scale = 1
  private stats = { n: 0, t: 0, ms: 0 }
  private ghost: ImageBitmap | HTMLCanvasElement | null = null
  private ghostDirty = false
  private size: readonly [number, number] = [0, 0]

  constructor(canvas: HTMLCanvasElement, readonly video: Video, recipe: Recipe) {
    this.engine = new Engine(canvas)
    this.recipe = recipe
    this.engine.onRestored = () => { this.ghostDirty = !!this.ghost }
  }

  setRecipe(r: Recipe) { this.recipe = r }
  setGhost(g: ImageBitmap | HTMLCanvasElement | null) { this.ghost = g; this.ghostDirty = true }

  start() {
    if (this.running) return
    this.running = true
    this.lastTick = performance.now()
    this.schedule()
  }

  stop() {
    this.running = false
    cancelAnimationFrame(this.raf)
    if (this.vfc) this.video.cancelVideoFrameCallback?.(this.vfc)
  }

  private schedule() {
    if (!this.running) return
    // Draw only when the camera delivers a frame; a timer covers browsers that stall the callback.
    if (this.video.requestVideoFrameCallback) {
      let done = false
      const go = () => { if (done || !this.running) return; done = true; clearTimeout(t); this.tick() }
      const t = setTimeout(go, 120)
      this.vfc = this.video.requestVideoFrameCallback(go)
    } else this.raf = requestAnimationFrame(() => this.tick())
  }

  private tick() {
    const now = performance.now()
    const p = cameraFor(this.recipe)
    // Simulated frame rate: hold the previous frame, exactly like a slower shutter mechanism would.
    const gap = p.fps && p.fps < 28 ? 1000 / p.fps : 0
    if (this.video.readyState >= 2 && !this.engine.lost && now - this.lastDraw >= gap - 6) {
      this.lastDraw = now
      try {
        this.draw()
        this.measure(now, performance.now() - now)
      } catch (e) {
        this.stop()
        this.onError?.(e)
        return
      }
    }
    this.schedule()
  }

  private measure(now: number, cpu: number) {
    const dt = now - this.lastTick
    this.lastTick = now
    const s = this.stats
    s.n++; s.t += dt; s.ms += cpu
    const target = Math.max(1000 / 30, cameraFor(this.recipe).fps ? 1000 / cameraFor(this.recipe).fps! : 0)
    if (!this.fixed && dt < 400) {
      this.slow = Math.max(this.slow + (dt > target * 1.45 ? 1 : -0.35), 0)
      if (this.slow > 14 && this.scale > 0.5) { this.scale = Math.max(this.scale - 0.17, 0.5); this.slow = 0 }
    }
    if (s.t > 1000) {
      this.onStats?.({ fps: (s.n * 1000) / s.t, ms: s.ms / s.n, scale: this.scale, w: this.size[0], h: this.size[1] })
      this.stats = { n: 0, t: 0, ms: 0 }
    }
  }

  draw() {
    const v = this.video
    const e = this.engine
    const r = this.recipe
    const vw = v.videoWidth, vh = v.videoHeight
    if (!vw) return
    const profile = cameraFor(r)
    ensureLut(e, profile)
    if (this.lookFor !== r) { this.look = resolveLook(profile, r); this.lookFor = r }
    let aspect = cropAspect(r.crop, vw, vh)
    if (vw > vh && aspect < 1) aspect = 1 / aspect // phone held sideways
    const lay = frameLayout(r.frame, aspect)
    if (this.fixed) this.size = fitOutput(lay.aspect, 1080, this.fixed, 1920 * 1440)
    else {
      const [w, h] = fitOutput(lay.aspect, Math.min(this.screenShort, 1080) * this.scale, 1920, 2_100_000)
      if (Math.abs(w - this.size[0]) > 1 || Math.abs(h - this.size[1]) > 1) this.size = [w, h]
    }
    const [w, h] = this.size
    const f = ++this.frame
    const k = this.look
    let weave: [number, number] = [0, 0]
    let flicker = 1
    if (k.weave || k.flicker) {
      const rand = rng(f * 7919)
      const slow = Math.sin(f * 0.23) * 0.5 + Math.sin(f * 0.071 + 2) * 0.5
      weave = [((rand() - 0.5) * 0.0022 + slow * 0.0016) * k.weave, ((rand() - 0.5) * 0.0036 + slow * 0.001) * k.weave]
      flicker = 1 + (rand() - 0.5) * 0.16 * k.flicker
    }
    this.over = overlay({ frame: r.frame, stamp: r.stamp, at: r.stamp === 'camcorder' ? Date.now() : r.stampAt, seed: r.seed, w, h, win: lay.win }, this.over)
    const crop = { ...r.crop, zoom: r.crop.zoom * this.zoom * (k.weave ? 1.015 : 1), flip: r.crop.flip !== this.mirror }
    if (this.ghostDirty) {
      if (this.ghost) e.setSource(this.ghost, 1)
      else e.clearSecond()
      this.ghostDirty = false
    }
    e.setSource(v, 0)
    const g = this.ghost
    e.render(this.bypass ? { ...k, intensity: 0, grain: 0, leak: 0, dust: 0, tape: null } : k, {
      w, h, win: lay.win, over: this.over, mat: sourceMatrix(vw, vh, aspect, crop, weave),
      mat2: g ? sourceMatrix(g.width, g.height, aspect, crop) : undefined, double: g ? 1 : 0,
      seed: r.seed, frame: f, taps: 2, flicker,
    })
  }

  dispose() {
    this.stop()
    this.engine.dispose()
  }
}
