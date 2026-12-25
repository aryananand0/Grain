import type { CameraProfile } from '../engine/types'
import { pickVideoType } from './capabilities'

export interface Clip { blob: Blob; mime: string; duration: number }

const RATE_KEY = 'grain-overshoot'
/**
 * Safari's encoder writes several times the bitrate it is asked for (2.7 times on a Mac), by a steady factor.
 * Each finished clip updates that factor, and the next recording asks for proportionally less.
 */
export const learnOvershoot = (known: number, asked: number, got: number) => {
  const now = got / asked
  return Math.min(6, Math.max(1, now > known ? now : known * 0.7 + now * 0.3))
}
const overshoot = () => { try { return Number(localStorage.getItem(RATE_KEY)) || 1 } catch { return 1 } }

/** Band-limits audio and adds hiss so tape and small-gauge cameras sound their age. */
function ageAudio(ctx: AudioContext, input: AudioNode, p: CameraProfile): AudioNode {
  const film = !p.tape
  const hp = new BiquadFilterNode(ctx, { type: 'highpass', frequency: film ? 220 : 90 })
  const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: film ? 3600 : p.id === 'minidv' ? 14000 : 8200 })
  const out = new GainNode(ctx, { gain: 1 })
  input.connect(hp).connect(lp).connect(out)
  const n = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const d = n.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const hiss = new AudioBufferSourceNode(ctx, { buffer: n, loop: true })
  hiss.connect(new BiquadFilterNode(ctx, { type: 'highpass', frequency: 2400 })).connect(new GainNode(ctx, { gain: film ? 0.008 : 0.005 })).connect(out)
  hiss.start()
  return out
}

/** Records a canvas, so the file contains the rendered look rather than the raw camera feed. */
export class CanvasRecorder {
  private rec: MediaRecorder | null = null
  private chunks: Blob[] = []
  private t0 = 0
  private asked = 0
  private ctx: AudioContext | null = null
  private mic: MediaStream | null = null
  private canvasStream: MediaStream | null = null
  mime = ''
  micIssue = false

  constructor(private canvas: HTMLCanvasElement) {}

  get elapsed() { return this.t0 ? (performance.now() - this.t0) / 1000 : 0 }

  async start(o: { fps: number; mbps: number; mic?: boolean; media?: HTMLMediaElement; profile: CameraProfile; tapeSound: boolean; /** Runs once sound is wired up, just before the first frame is recorded. */ before?: () => Promise<void> }) {
    const type = pickVideoType()
    if (!type || !this.canvas.captureStream) throw new Error('This browser cannot record filtered video.')
    this.canvasStream = this.canvas.captureStream(o.fps)
    const tracks = [...this.canvasStream.getVideoTracks()]
    const aged = o.tapeSound && o.profile.family === 'video'
    try {
      if (o.mic) this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } })
      if (this.mic || o.media) {
        if (this.mic && !aged) tracks.push(...this.mic.getAudioTracks())
        else {
          this.ctx = new AudioContext()
          void this.ctx.resume()
          const src = this.mic ? this.ctx.createMediaStreamSource(this.mic) : this.ctx.createMediaElementSource(o.media!)
          const dest = this.ctx.createMediaStreamDestination()
          ;(aged ? ageAudio(this.ctx, src, o.profile) : src).connect(dest)
          tracks.push(...dest.stream.getAudioTracks())
        }
      }
    } catch { this.micIssue = true /* record silently rather than lose the moment */ }
    this.asked = Math.round((o.mbps * 1e6) / overshoot())
    const opts = { mimeType: type, videoBitsPerSecond: this.asked, audioBitsPerSecond: 160_000 }
    const stream = new MediaStream(tracks)
    try { this.rec = new MediaRecorder(stream, opts) } catch { this.rec = new MediaRecorder(stream) }
    try { await o.before?.() } catch (e) { this.cleanup(); throw e }
    this.chunks = []
    this.rec.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data) }
    this.rec.start(1000)
    this.t0 = performance.now()
    this.mime = this.rec.mimeType || type
  }

  stop(): Promise<Clip> {
    return new Promise((ok, no) => {
      const r = this.rec
      if (!r) return no(new Error('Nothing is being recorded.'))
      const duration = this.elapsed
      const done = () => {
        const mime = (r.mimeType || this.mime).split(';')[0] || 'video/mp4'
        this.cleanup()
        const blob = new Blob(this.chunks, { type: mime })
        if (duration >= 1.5) try { localStorage.setItem(RATE_KEY, String(learnOvershoot(overshoot(), this.asked, (blob.size * 8) / duration))) } catch { /* only affects file size */ }
        if (blob.size) ok({ blob, mime, duration })
        else no(new Error('The recording came out empty. Try again.'))
      }
      if (r.state === 'inactive') return done()
      r.onstop = done
      r.onerror = () => { this.cleanup(); no(new Error('Recording stopped unexpectedly.')) }
      r.stop()
    })
  }

  private cleanup() {
    this.mic?.getTracks().forEach((t) => t.stop())
    this.canvasStream?.getTracks().forEach((t) => t.stop())
    void this.ctx?.close()
    this.mic = this.canvasStream = null
    this.ctx = null
    this.t0 = 0
    this.rec = null
  }
}
