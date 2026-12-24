import { decode, toBlob } from './decode'

export type CameraIssue = 'denied' | 'missing' | 'busy' | 'insecure' | 'unsupported' | 'failed'
export interface CameraState {
  status: 'off' | 'starting' | 'live' | 'interrupted' | 'error'
  issue?: CameraIssue
  w: number
  h: number
  fps: number
  lenses: { id: string; label: string }[]
  lens: string | null
  torch: boolean
  zoom: { min: number; max: number; step: number } | null
  still: boolean
}

const OFF: CameraState = { status: 'off', w: 0, h: 0, fps: 0, lenses: [], lens: null, torch: false, zoom: null, still: false }

export function classify(e: unknown): CameraIssue {
  const n = (e as any)?.name
  if (n === 'NotAllowedError' || n === 'SecurityError') return 'denied'
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'missing'
  if (n === 'NotReadableError' || n === 'AbortError') return 'busy'
  return 'failed'
}

export const ISSUE_TEXT: Record<CameraIssue, { title: string; body: string }> = {
  denied: { title: 'Grain cannot see through the lens', body: 'Allow the camera in Settings, Apps, Safari, Camera. Then come back and tap Try again.' },
  missing: { title: 'No camera found', body: 'Import a photo to develop it instead.' },
  busy: { title: 'The camera is in use', body: 'Another app or tab is holding it. Close that, then tap Try again.' },
  insecure: { title: 'A secure connection is needed', body: 'Browsers only allow camera access over HTTPS.' },
  unsupported: { title: 'This browser has no camera access', body: 'Open Grain in Safari, or import a photo to develop it.' },
  failed: { title: 'The camera did not start', body: 'Tap Try again. If it keeps failing, close Grain and reopen it.' },
}

/** "Back Dual Wide Camera" etc. Virtual multi-lens devices are hidden when the individual lenses are listed. */
export function lensList(devices: { deviceId: string; label: string; kind: string }[], facing: 'environment' | 'user') {
  const back = devices.filter((d) => d.kind === 'videoinput' && d.label && (facing === 'user') === /front|facetime|user/i.test(d.label))
  if (facing === 'user' || back.length < 2) return []
  const named = back.map((d) => {
    const l = d.label.toLowerCase()
    const label = /ultra/.test(l) ? 'Ultra wide' : /tele/.test(l) ? 'Tele' : /dual|triple/.test(l) ? null : 'Wide'
    return { id: d.deviceId, label }
  }).filter((d): d is { id: string; label: string } => !!d.label)
  const seen = new Set<string>()
  const out = named.filter((d) => !seen.has(d.label) && seen.add(d.label))
  const order = ['Ultra wide', 'Wide', 'Tele']
  return out.length > 1 ? out.sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label)) : []
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const timeout = <T>(p: Promise<T>, ms: number) => Promise.race([p, wait(ms).then(() => { throw new Error('timeout') })])

export interface Still { blob: Blob; bitmap: ImageBitmap | HTMLCanvasElement; via: 'sensor' | 'frame' }

/** Owns the one camera stream. Nothing else calls getUserMedia for video: on iOS a second call mutes the first. */
export class CameraControl {
  readonly video: HTMLVideoElement
  state: CameraState = OFF
  private stream: MediaStream | null = null
  private want: { facing: 'environment' | 'user'; wide: boolean; lens?: string } | null = null
  private listeners = new Set<(s: CameraState) => void>()
  private token = 0
  private stillFailures = 0

  constructor() {
    this.video = document.createElement('video')
    this.video.muted = true
    this.video.playsInline = true
    this.video.setAttribute('playsinline', '')
    document.addEventListener('visibilitychange', this.onVisibility)
    window.addEventListener('pageshow', this.onVisibility)
  }

  on(f: (s: CameraState) => void) { this.listeners.add(f); return () => { this.listeners.delete(f) } }
  private set(p: Partial<CameraState>) { this.state = { ...this.state, ...p }; this.listeners.forEach((f) => f(this.state)) }
  get track() { return this.stream?.getVideoTracks()[0] ?? null }

  private onVisibility = () => {
    if (document.visibilityState !== 'visible' || !this.want) return
    // iOS mutes or ends the track in the background. Restart only if it did not come back by itself.
    setTimeout(() => {
      const t = this.track
      if (this.want && document.visibilityState === 'visible' && (!t || t.readyState === 'ended' || t.muted || this.video.paused)) void this.restart()
    }, 350)
  }

  restart() { return this.want ? this.start(this.want) : Promise.resolve() }

  async start(want: { facing: 'environment' | 'user'; wide: boolean; lens?: string }) {
    const token = ++this.token
    this.want = want
    if (!window.isSecureContext) return this.set({ ...OFF, status: 'error', issue: 'insecure' })
    if (!navigator.mediaDevices?.getUserMedia) return this.set({ ...OFF, status: 'error', issue: 'unsupported' })
    this.release()
    this.set({ status: 'starting', issue: undefined })
    const size = want.wide ? { width: { ideal: 1920 }, height: { ideal: 1080 } } : { width: { ideal: 1920 }, height: { ideal: 1440 } }
    const base = { ...size, frameRate: { ideal: 30, max: 30 } }
    const facing = { facingMode: { ideal: want.facing } }
    const tries: MediaTrackConstraints[] = [...(want.lens ? [{ ...base, deviceId: { exact: want.lens } }] : []), { ...base, ...facing }, facing]
    let err: unknown
    for (const video of tries) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video, audio: false })
        if (token !== this.token) { s.getTracks().forEach((t) => t.stop()); return }
        this.stream = s
        break
      } catch (e) { err = e; if (classify(e) === 'denied') break }
    }
    if (token !== this.token) return
    if (!this.stream) return this.set({ ...OFF, status: 'error', issue: classify(err) })
    const t = this.track!
    t.addEventListener('ended', () => { if (this.track === t) this.set({ status: 'interrupted' }) })
    t.addEventListener('mute', () => { if (this.track === t) this.set({ status: 'interrupted' }) })
    t.addEventListener('unmute', () => { if (this.track === t) { this.set({ status: 'live' }); void this.video.play().catch(() => {}) } })
    this.video.srcObject = this.stream
    try { await timeout(this.video.play(), 4000) } catch { /* autoplay may resolve late; frames still arrive */ }
    if (token !== this.token) return
    if (!this.video.videoWidth) await Promise.race([new Promise((r) => this.video.addEventListener('loadeddata', r, { once: true })), wait(2500)])
    const caps: any = t.getCapabilities?.() ?? {}
    const st: any = t.getSettings?.() ?? {}
    const devices = await navigator.mediaDevices.enumerateDevices().catch(() => [])
    if (token !== this.token) return
    this.set({
      status: 'live', w: this.video.videoWidth, h: this.video.videoHeight, fps: st.frameRate ?? 0,
      lenses: lensList(devices, want.facing), lens: st.deviceId ?? null,
      torch: caps.torch === true || (Array.isArray(caps.torch) && caps.torch.includes(true)),
      zoom: caps.zoom && caps.zoom.max > caps.zoom.min ? { min: caps.zoom.min, max: caps.zoom.max, step: caps.zoom.step || 0.1 } : null,
      still: typeof (window as any).ImageCapture?.prototype?.takePhoto === 'function',
    })
  }

  private release() {
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    this.video.srcObject = null
  }

  stop() {
    this.token++
    this.want = null
    this.release()
    this.set(OFF)
  }

  private async apply(c: Record<string, unknown>) {
    try { await this.track?.applyConstraints({ advanced: [c as MediaTrackConstraintSet] }); return true } catch { return false }
  }
  setTorch(on: boolean) { return this.state.torch ? this.apply({ torch: on }) : Promise.resolve(false) }
  setZoom(z: number) { return this.state.zoom ? this.apply({ zoom: Math.min(Math.max(z, this.state.zoom.min), this.state.zoom.max) }) : Promise.resolve(false) }

  /** Copies the current preview frame; instant and always available. */
  grab(max = Infinity): HTMLCanvasElement {
    const { videoWidth: w, videoHeight: h } = this.video
    if (!w) throw new Error('The camera has not produced a picture yet. Try again in a moment.')
    const k = Math.min(1, max / Math.max(w, h))
    const c = document.createElement('canvas')
    c.width = Math.round(w * k)
    c.height = Math.round(h * k)
    c.getContext('2d')!.drawImage(this.video, 0, 0, c.width, c.height)
    return c
  }

  /** Sensor still when the browser provides one, otherwise the preview frame grabbed at the moment of the press. */
  async still(sensor: boolean): Promise<Still> {
    const frame = this.grab()
    if (sensor && this.state.still && this.track && this.stillFailures < 2) {
      try {
        const IC = (window as any).ImageCapture
        const blob: Blob = await timeout(new IC(this.track).takePhoto(), 2500)
        const bitmap = await decode(blob)
        if (bitmap.width * bitmap.height > frame.width * frame.height * 1.05) {
          this.stillFailures = 0
          return { blob, bitmap, via: 'sensor' }
        }
      } catch { this.stillFailures++ }
      // takePhoto can leave the preview paused on iOS.
      if (this.video.paused) void this.video.play().catch(() => {})
    }
    return { blob: await toBlob(frame, 'image/jpeg', 0.96), bitmap: frame, via: 'frame' }
  }
}

let one: CameraControl | null = null
export const camera = () => (one ??= new CameraControl())
