import { bakeLut, LUT_SIZE } from './color'
import type { Look } from './recipe'
import { rng } from './rng'
import { COMPOSE, DOWN, FILM, GLOW_SRC, STREAK, TAPE, UP, VERT } from './shaders'

type Source = HTMLVideoElement | HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas
type Uniform = number | ArrayLike<number> | WebGLTexture
interface Prog { p: WebGLProgram; u: Map<string, { loc: WebGLUniformLocation; type: number; unit: number }> }
interface Target { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number; half: boolean }

export interface RenderOpts {
  /** Canvas pixels. */
  w: number
  h: number
  /** Picture area inside the canvas, 0..1 (x, y, w, h). */
  win?: [number, number, number, number]
  mat: Float32Array
  mat2?: Float32Array
  /** 0 = single exposure. */
  double?: number
  over?: HTMLCanvasElement | null
  seed: number
  /** Changes per frame for moving grain; constant for stills. */
  frame: number
  /** Prefilter taps per axis for the glow downsample. */
  taps?: number
  flicker?: number
}

const GLOW = 480
const LEVELS = 5

export class EngineError extends Error {}

export class Engine {
  readonly gl: WebGL2RenderingContext
  readonly half: boolean
  lost = false
  onLost?: () => void
  onRestored?: () => void
  private progs = new Map<string, Prog>()
  private targets = new Map<string, Target>()
  private luts = new Map<string, WebGLTexture>()
  private src: (WebGLTexture | null)[] = [null, null]
  private over: WebGLTexture | null = null
  private overSrc: HTMLCanvasElement | null = null
  private overVersion = -1
  private grain!: WebGLTexture
  private black!: WebGLTexture
  private vbo!: WebGLBuffer

  constructor(readonly canvas: HTMLCanvasElement, opts: { preserve?: boolean } = {}) {
    const gl = canvas.getContext('webgl2', {
      alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve,
    })
    if (!gl) throw new EngineError('WebGL 2 is not available, so Grain cannot develop pictures on this device.')
    this.gl = gl
    this.half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
    this.init()
    canvas.addEventListener('webglcontextlost', this.lostHandler)
    canvas.addEventListener('webglcontextrestored', this.restoredHandler)
  }

  private lostHandler = (e: Event) => {
    e.preventDefault()
    this.lost = true
    this.onLost?.()
  }
  private restoredHandler = () => {
    this.progs.clear(); this.targets.clear(); this.luts.clear()
    this.src = [null, null]
    this.over = null
    this.overSrc = null
    this.gl.getExtension('EXT_color_buffer_float') || this.gl.getExtension('EXT_color_buffer_half_float')
    this.init()
    this.lost = false
    this.onRestored?.()
  }

  private init() {
    const gl = this.gl
    this.vbo = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.disable(gl.DITHER)
    this.black = this.texture(gl.LINEAR, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    this.grain = this.texture(gl.LINEAR, gl.REPEAT)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GRAIN_N, GRAIN_N, 0, gl.RGBA, gl.UNSIGNED_BYTE, grainTile())
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  }

  private texture(filter: number, wrap: number) {
    const gl = this.gl
    const t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, t)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]])
      gl.texParameteri(gl.TEXTURE_2D, k, v)
    return t
  }

  /** Compiles a pass once. Exposed so tests and diagnostics can check every shader. */
  program(name: string, frag: string): Prog {
    const hit = this.progs.get(name)
    if (hit) return hit
    const gl = this.gl
    const make = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, this.half ? src : src.replace('precision highp float;', '#define LDR\nprecision highp float;'))
      gl.compileShader(s)
      return s
    }
    const v = make(gl.VERTEX_SHADER, VERT)
    const f = make(gl.FRAGMENT_SHADER, frag)
    const p = gl.createProgram()!
    gl.attachShader(p, v)
    gl.attachShader(p, f)
    gl.bindAttribLocation(p, 0, 'aPos')
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
      throw new EngineError(`${name}: ${gl.getShaderInfoLog(f) || gl.getShaderInfoLog(v) || gl.getProgramInfoLog(p)}`)
    gl.deleteShader(v)
    gl.deleteShader(f)
    const u: Prog['u'] = new Map()
    let unit = 0
    const n = gl.isContextLost() ? 0 : gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS)
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(p, i)!
      const sampler = a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_3D
      u.set(a.name, { loc: gl.getUniformLocation(p, a.name)!, type: a.type, unit: sampler ? unit++ : -1 })
    }
    const prog = { p, u }
    this.progs.set(name, prog)
    return prog
  }

  compileAll() {
    for (const [n, s] of Object.entries({ glow: GLOW_SRC, down: DOWN, up: UP, streak: STREAK, film: FILM, tape: TAPE, compose: COMPOSE })) this.program(n, s)
  }

  private target(name: string, w: number, h: number, half: boolean): Target {
    const gl = this.gl
    let t = this.targets.get(name)
    if (t && t.w === w && t.h === h) return t
    if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb) }
    const tex = this.texture(gl.LINEAR, gl.CLAMP_TO_EDGE)
    if (half && this.half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null)
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    const fb = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    t = { tex, fb, w, h, half }
    this.targets.set(name, t)
    return t
  }

  private draw(prog: Prog, to: Target | null, values: Record<string, Uniform>) {
    const gl = this.gl
    gl.useProgram(prog.p)
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null)
    gl.viewport(0, 0, to ? to.w : this.canvas.width, to ? to.h : this.canvas.height)
    const all: Record<string, Uniform> = { uFlip: to ? 1 : -1, ...values }
    for (const k in all) {
      const u = prog.u.get(k)
      if (!u) continue
      const v = all[k] as any
      switch (u.type) {
        case gl.FLOAT: gl.uniform1f(u.loc, v); break
        case gl.INT: gl.uniform1i(u.loc, v); break
        case gl.UNSIGNED_INT: gl.uniform1ui(u.loc, v >>> 0); break
        case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break
        case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break
        case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.loc, false, v); break
        default:
          gl.activeTexture(gl.TEXTURE0 + u.unit)
          gl.bindTexture(u.type === gl.SAMPLER_3D ? gl.TEXTURE_3D : gl.TEXTURE_2D, v)
          gl.uniform1i(u.loc, u.unit)
      }
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  /** `shrink` averages pixels when the picture comes out much smaller than its source; without it fine detail breaks up. */
  setSource(s: Source, slot = 0, shrink = false) {
    const gl = this.gl
    if (this.lost) return
    if (!this.src[slot]) this.src[slot] = this.texture(gl.LINEAR, gl.CLAMP_TO_EDGE)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.src[slot])
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s)
    if (shrink) gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, shrink ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
  }

  hasLut = (key: string) => this.luts.has(key)

  setLut(key: string, data: Float32Array<ArrayBuffer>, n = LUT_SIZE) {
    const gl = this.gl
    if (this.luts.has(key)) return
    if (this.luts.size > 28) {
      const [old, tex] = this.luts.entries().next().value!
      gl.deleteTexture(tex)
      this.luts.delete(old)
    }
    const t = gl.createTexture()!
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_3D, t)
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE)
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    while (gl.getError());
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA16F, n, n, n, 0, gl.RGBA, gl.FLOAT, data)
    if (gl.getError()) // 8-bit nodes still interpolate smoothly; grain hides the difference
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, n, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, Uint8Array.from(data, (v) => Math.round(v * 255)))
    this.luts.set(key, t)
  }

  render(k: Look, r: RenderOpts) {
    const gl = this.gl
    if (this.lost || gl.isContextLost()) return false
    const src = this.src[0]
    if (!src) return false
    if (this.canvas.width !== r.w || this.canvas.height !== r.h) { this.canvas.width = r.w; this.canvas.height = r.h }
    let lut = this.luts.get(k.lutKey)
    if (!lut) { this.setLut('neutral', bakeLut(null)); lut = this.luts.get('neutral')! }

    const win = r.win ?? [0, 0, 1, 1]
    const iw = Math.max(Math.round(r.w * win[2]), 2)
    const ih = Math.max(Math.round(r.h * win[3]), 2)
    const short = Math.min(iw, ih)
    const asp = [iw / short, ih / short]
    const fl = r.flicker ?? 1
    const scene: Record<string, Uniform> = {
      uSrc: src, uSrc2: this.src[1] ?? this.black, uMat: r.mat, uMat2: r.mat2 ?? r.mat, uAsp: asp, uDouble: this.src[1] ? r.double ?? 0 : 0,
      uDistort: k.distort, uFisheye: k.fisheye, uVignette: k.vignette, uFlash: k.flash, uGain: k.gain.map((g) => g * fl),
    }

    // Glow runs at a fixed size so halation and bloom have the same radius in the preview and a 12 MP export.
    let tight: WebGLTexture = this.black, wide = tight, streak = tight
    const streaks = k.star > 0 || k.ana > 0 || k.smear > 0
    if (k.bloom || k.diffuse || k.hal || k.hl || k.sh || streaks) {
      const gw = Math.round(GLOW * asp[0]), gh = Math.round(GLOW * asp[1])
      const base = this.target('g0', gw, gh, true)
      const taps = r.taps ?? 2
      this.draw(this.program('glow', GLOW_SRC), base, { ...scene, uPx: [1 / gw, 1 / gh], uTaps: taps, uHalThr: 0.95 })
      const down = this.program('down', DOWN), up = this.program('up', UP)
      const d: Target[] = [base]
      for (let i = 1; i <= LEVELS; i++) {
        const t = this.target('d' + i, Math.max(gw >> i, 2), Math.max(gh >> i, 2), true)
        this.draw(down, t, { uTex: d[i - 1].tex, uPx: [1 / d[i - 1].w, 1 / d[i - 1].h] })
        d.push(t)
      }
      const chain = (name: string, from: number, to: number, mix: number) => {
        let cur = d[from]
        for (let i = from - 1; i >= to; i--) {
          const t = this.target(name + i, d[i].w, d[i].h, true)
          this.draw(up, t, { uTex: cur.tex, uFine: d[i].tex, uPx: [1 / cur.w, 1 / cur.h], uMix: mix })
          cur = t
        }
        return cur.tex
      }
      tight = chain('t', 3, 1, 0.75)
      wide = chain('w', LEVELS, 1, 0.82)
      if (streaks) streak = this.streaks(k, d[1], wide, asp)
    }

    const plain = !r.over && win[2] === 1 && win[3] === 1
    const filmTo = k.tape || !plain ? this.target('film', iw, ih, false) : null
    this.draw(this.program('film', FILM), filmTo, {
      ...scene, uGlowT: tight, uGlowW: wide, uStreak: streak, uGrain: this.grain, uLut: lut, uLutN: LUT_SIZE,
      uIntensity: k.intensity, uSeed: r.seed, uFrame: r.frame,
      uCa: k.ca, uSoft: k.soft, uSoftEdge: k.softEdge, uSharp: k.sharp, uRad: k.radius, uPrism: k.prism,
      uHl: k.hl, uSh: k.sh, uContrast: k.contrast, uWhites: k.whites, uBlacks: k.blacks, uFade: k.fade, uSat: k.sat, uVib: k.vib,
      uBloom: k.bloom, uDiffuse: k.diffuse, uHal: k.hal, uHalTint: k.halTint, uStreakAmt: streaks ? 1 : 0,
      uLeak: k.leak, uLeakOdds: k.leakOdds, uLeakHue: k.leakHue, uDust: k.dust, uScratch: k.scratch,
      uGrainAmt: k.grain, uGrainCells: 1000 / Math.max(k.grainSize, 0.3), uGrainCol: k.grainCol, uGrainResp: k.grainResp,
      uChroma: k.chroma, uBits: k.bits, uGel: k.gel, uGelA: k.gelA, uGelB: k.gelB, uGelDir: [0.82, 0.57],
    })
    let img = filmTo
    if (k.tape) {
      const to = plain ? null : this.target('tape', iw, ih, false)
      const t = k.tape
      this.draw(this.program('tape', TAPE), to, {
        uTex: img!.tex, uFrame: r.frame, uLines: t.lines, uLinePx: ih / t.lines, uLuma: t.luma, uChromaBw: t.chroma, uBleed: t.bleed, uJit: t.jitter, uTrack: t.tracking,
        uNoise: t.noise, uHead: t.headSwitch, uDrop: t.dropout, uScan: t.scanline, uRing: t.ring,
      })
      img = to
    }
    if (!plain) {
      if (r.over) this.setOverlay(r.over)
      this.draw(this.program('compose', COMPOSE), null, { uTex: img!.tex, uOver: this.over ?? this.black, uWin: win, uHasOver: r.over ? 1 : 0 })
    }
    return true
  }

  private streaks(k: Look, from: Target, local: WebGLTexture, asp: number[]) {
    const gl = this.gl
    const p = this.program('streak', STREAK)
    const a = this.target('s0', from.w, from.h, true)
    const sum = this.target('s1', from.w, from.h, true)
    gl.bindFramebuffer(gl.FRAMEBUFFER, sum.fb)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const line = (ang: number, near: number, far: number, fall: number, thr: number, tint: number[]) => {
      const dir = (n: number) => [(Math.cos(ang) * n) / asp[0], (Math.sin(ang) * n) / asp[1]]
      this.draw(p, a, { uTex: from.tex, uLocal: local, uDir: dir(near), uFall: 0.04, uThr: thr, uTint: [1, 1, 1] })
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      this.draw(p, sum, { uTex: a.tex, uLocal: this.black, uDir: dir(far), uFall: fall, uThr: 0, uTint: tint })
      gl.disable(gl.BLEND)
    }
    if (k.star) for (let i = 0; i < 3; i++) line(0.35 + (i * Math.PI) / 3, 0.0035, 0.026, 0.42, 2.6, [6.5 * k.star, 6.1 * k.star, 5.4 * k.star])
    if (k.ana) line(0, 0.008, 0.07, 0.24, 2.4, [1.1 * k.ana, 3.4 * k.ana, 9 * k.ana])
    if (k.smear) line(Math.PI / 2, 0.012, 0.11, 0.05, 3, [1.7 * k.smear, 1.2 * k.smear, 2 * k.smear])
    return sum.tex
  }

  private setOverlay(c: HTMLCanvasElement) {
    const version = Number(c.dataset.version ?? 0)
    if (this.overSrc === c && this.overVersion === version && this.over) return
    const gl = this.gl
    if (!this.over) this.over = this.texture(gl.LINEAR, gl.CLAMP_TO_EDGE)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.over)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    this.overSrc = c
    this.overVersion = version
  }

  /** Blocks until the GPU is done. Diagnostics and tests only; never in the live path. */
  finish() {
    const px = new Uint8Array(4)
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null)
    this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, px)
  }

  /** Releases full-resolution buffers after an export. */
  trim() {
    const gl = this.gl
    for (const n of ['film', 'tape']) {
      const t = this.targets.get(n)
      if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); this.targets.delete(n) }
    }
    for (let i = 0; i < 2; i++) if (this.src[i]) { gl.deleteTexture(this.src[i]); this.src[i] = null }
    if (this.over) { gl.deleteTexture(this.over); this.over = null; this.overSrc = null }
    this.canvas.width = this.canvas.height = 2
  }

  clearSecond() {
    if (this.src[1]) { this.gl.deleteTexture(this.src[1]); this.src[1] = null }
  }

  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this.lostHandler)
    this.canvas.removeEventListener('webglcontextrestored', this.restoredHandler)
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

const GRAIN_N = 512
let tile: Uint8Array | null = null
/** Tileable band-limited noise: each grain spans a few texels so it stays organic when enlarged. */
function grainTile() {
  if (tile) return tile
  const n = GRAIN_N
  const rand = rng(1839)
  const out = new Uint8Array(n * n * 4)
  const k = [0.06, 0.24, 0.4, 0.24, 0.06]
  for (let ch = 0; ch < 4; ch++) {
    const a = new Float32Array(n * n)
    const b = new Float32Array(n * n)
    for (let i = 0; i < a.length; i++) a[i] = rand() + rand() - 1
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let s = 0
      for (let i = -2; i <= 2; i++) s += a[y * n + ((x + i + n) % n)] * k[i + 2]
      b[y * n + x] = s
    }
    let sum = 0
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let s = 0
      for (let i = -2; i <= 2; i++) s += b[((y + i + n) % n) * n + x] * k[i + 2]
      a[y * n + x] = s
      sum += s * s
    }
    const g = 0.2 / Math.sqrt(sum / a.length)
    for (let i = 0; i < a.length; i++) out[i * 4 + ch] = Math.min(Math.max((a[i] * g + 0.5) * 255, 0), 255)
  }
  return (tile = out)
}
