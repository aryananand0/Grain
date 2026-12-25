import { useEffect, useState } from 'react'
import { LIBRARY } from '../cameras'
import { ensureLut } from '../cameras/registry'
import { storageInfo } from '../db/db'
import { Engine } from '../engine/engine'
import { newRecipe } from '../engine/recipe'
import { camera } from '../media/camera'
import { canRecord, isStandalone, VIDEO_TYPES } from '../media/capabilities'
import { darkroomEngine, developNow, enqueue } from '../media/darkroom'
import { toBlob } from '../media/decode'
import { fail, say, useApp } from '../state/app'
import { bytes, Sheet } from '../ui/kit'
import { sampleSource } from '../ui/samples'
import { liveStats } from './Camera'

type Row = [string, string]
const yes = (b: unknown) => (b ? 'Yes' : 'No')
/** Time from navigation to the app being usable, set once by main. */
export const boot = { ready: 0 }

async function facts(): Promise<Row[]> {
  const c = camera().state
  const st = await storageInfo()
  const e = darkroomEngine()
  const dbg = e.gl.getExtension('WEBGL_debug_renderer_info')
  const video = VIDEO_TYPES.filter((t) => { try { return MediaRecorder.isTypeSupported(t) } catch { return false } })
  const reg = await navigator.serviceWorker?.getRegistration?.().catch(() => undefined)
  return [
    ['Opened as an app', yes(isStandalone())],
    ['Works offline', yes(reg?.active)],
    ['Ready after', boot.ready ? `${Math.round(boot.ready)} ms` : 'Unknown'],
    ['Screen', `${screen.width} × ${screen.height}, viewport ${innerHeight}, app ${Math.round(document.querySelector('.app')?.getBoundingClientRect().height ?? 0)}`],
    ['Camera', c.status === 'live' ? `${c.w} × ${c.h} at ${Math.round(c.fps)} fps` : c.status === 'error' ? `Not available (${c.issue})` : 'Not running'],
    ['Separate lenses', c.lenses.length ? c.lenses.map((l) => l.label).join(', ') : 'None listed'],
    ['Torch', yes(c.torch)],
    ['Hardware zoom', c.zoom ? `${c.zoom.min} to ${c.zoom.max}` : 'No'],
    ['Still sensor', yes(c.still || typeof (window as any).ImageCapture?.prototype?.takePhoto === 'function')],
    ['Viewfinder', liveStats ? `${liveStats.fps.toFixed(1)} fps, ${liveStats.ms.toFixed(1)} ms, ${liveStats.w} × ${liveStats.h}` : 'Not measured yet'],
    ['Graphics', String(e.gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : e.gl.RENDERER))],
    ['Largest texture', `${e.gl.getParameter(e.gl.MAX_TEXTURE_SIZE)} px`],
    ['High-precision colour', yes(e.half)],
    ['Records filtered video', yes(canRecord())],
    ['Video formats', video.length ? video.join(', ') : 'None'],
    ['Share sheet', yes(navigator.canShare)],
    ['Storage', `${bytes(st.used)} of ${bytes(st.quota)}, ${st.persisted ? 'protected' : 'not protected'}`],
    ['Browser', navigator.userAgent],
  ]
}

/** Times real work on this device: a 12 megapixel develop, a camera switch, and a cold shader build. */
export async function benchmark(): Promise<Row[]> {
  const small = await sampleSource('pagoda')
  const big = document.createElement('canvas')
  big.width = 4032; big.height = 3024
  big.getContext('2d')!.drawImage(small.src as CanvasImageSource, 0, 0, 4032, 3024)
  const r = newRecipe({ camera: 'porto400', seed: 11, frame: 'none' })
  const median = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1]
  return enqueue(async () => {
    const full: number[] = []
    for (let i = 0; i < 3; i++) {
      const t = performance.now()
      await toBlob(developNow({ src: big, w: 4032, h: 3024 }, { ...r, seed: i }, { maxSide: 4096 }), 'image/jpeg', 0.95)
      full.push(performance.now() - t)
    }
    const e = darkroomEngine()
    const sw: number[] = []
    for (const c of LIBRARY.slice(0, 9)) {
      const id = { ...c, id: `bench-${c.id}`, color: { ...c.color, ev: (c.color.ev ?? 0) + Math.random() * 1e-4 } } // defeats the cache
      const t = performance.now()
      ensureLut(e, id)
      developNow(small, { ...r, camera: id.id, profile: id }, { maxSide: 1280 })
      e.finish()
      sw.push(performance.now() - t)
    }
    const cv = document.createElement('canvas')
    const t = performance.now()
    const cold = new Engine(cv)
    cold.compileAll()
    cold.finish()
    const shader = performance.now() - t
    cold.dispose()
    e.trim()
    big.width = big.height = 0
    return [['Develop 12 megapixels', `${Math.round(median(full))} ms`], ['Switch camera, uncached', `${Math.round(median(sw))} ms`], ['Build shaders', `${Math.round(shader)} ms`]] as Row[]
  })
}

export function DiagnosticsSheet({ open }: { open: boolean }) {
  const [rows, setRows] = useState<Row[]>([])
  const [bench, setBench] = useState<Row[] | null>(null)
  const [run, setRun] = useState(false)
  useEffect(() => { if (open) void facts().then(setRows).catch(fail) }, [open])
  const all = [...(bench ?? []), ...rows]
  return (
    <Sheet open={open} onClose={() => useApp.getState().open(null)} title="Device check" tall>
      <div className="scroll"><div className="pad" style={{ paddingBottom: 16 }}>
        <p className="dim small" style={{ paddingBottom: 8 }}>What this browser allows, measured here. Nothing is sent anywhere.</p>
        <table className="diag"><tbody>{all.map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}</tbody></table>
      </div></div>
      <div className="pad row" style={{ gap: 10, paddingTop: 10 }}>
        <button className="btn main grow" disabled={run} onClick={async () => { setRun(true); try { setBench(await benchmark()) } catch (e) { fail(e) } setRun(false) }}>{run ? 'Measuring…' : 'Measure speed'}</button>
        <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(all.map((r) => r.join(': ')).join('\n')); say('Report copied.') } catch { say('Copying was not allowed.', 'error') } }}>Copy report</button>
      </div>
    </Sheet>
  )
}
