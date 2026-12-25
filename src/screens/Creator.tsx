import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useRef, useState } from 'react'
import { LIBRARY } from '../cameras'
import { importCube, newCameraId, saveCamera } from '../cameras/exchange'
import { cameraById, lutById } from '../cameras/registry'
import { SHAPES } from '../cameras/validate'
import { db } from '../db/db'
import { FRAMES } from '../engine/frames'
import { newRecipe } from '../engine/recipe'
import type { CameraProfile, ColorModel, Fx, Optics, RGB, StampStyle } from '../engine/types'
import { developNow, enqueue } from '../media/darkroom'
import { fail, say, useApp } from '../state/app'
import { useSettings } from '../state/settings'
import { CameraArt } from '../ui/CameraArt'
import { Chips, Sheet, useSeen } from '../ui/kit'
import { sampleSource, SCENES, sceneFor, setOwnSample, useSample } from '../ui/samples'

type Part = 'all' | 'color' | 'grain' | 'lens' | 'light'
const PARTS: { id: Part; name: string }[] = [{ id: 'all', name: 'Everything' }, { id: 'color', name: 'Only its colour' }, { id: 'grain', name: 'Only its grain' }, { id: 'lens', name: 'Only its lens' }, { id: 'light', name: 'Only its glow and leaks' }]
const SHAPE_NAME: Record<string, string> = { slr: 'SLR', tlr: 'Twin lens', super8: 'Super 8', digicam: 'Digicam', cine: 'Cine', medium: 'Medium format' }
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const mean = (v: number | RGB | undefined, d: number) => (v === undefined ? d : Array.isArray(v) ? (v[0] + v[1] + v[2]) / 3 : v)
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b)

function start(id?: string, from?: string): CameraProfile {
  if (id) return structuredClone(cameraById(id))
  const base = structuredClone(cameraById(from ?? 'porto400'))
  return {
    ...base, id: newCameraId(), family: 'custom', custom: true,
    name: from ? `${base.name} copy`.slice(0, 40) : 'My camera',
    inspired: from ? `Based on ${base.name}` : 'Made in Grain', note: from ? base.note : 'A camera of your own.',
  }
}

function Slide({ label, value, min, max, onChange, show }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; show?: (v: number) => string }) {
  const text = show ? show(value) : String(Math.round(((value - (min < 0 ? 0 : min)) / (max - (min < 0 ? 0 : min))) * 100))
  return <label className="slide"><span>{label}</span><input type="range" min={min} max={max} step={(max - min) / 200} value={value} aria-valuetext={text} onChange={(e) => onChange(Number(e.target.value))} /><output>{text}</output></label>
}

function Swatch({ c, on, onPick }: { c: CameraProfile; on: boolean; onPick: (c: CameraProfile) => void }) {
  const [ref, seen] = useSeen<HTMLButtonElement>('100px')
  const url = useSample(c, 'garden', 200, '1:1', seen)
  return <button ref={ref} aria-pressed={on} aria-label={c.name} onClick={() => onPick(c)}><div className="t">{url && <img src={url} alt="" />}</div><span>{c.name}</span></button>
}

/** Redraws the draft at most once per queue turn, always with the newest settings. */
function Preview({ draft, scene, plain }: { draft: CameraProfile; scene: string; plain: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const want = useRef({ draft, scene, plain })
  const queued = useRef(false)
  want.current = { draft, scene, plain }
  useEffect(() => {
    if (queued.current) return
    queued.current = true
    const go = async () => {
      const pic = await sampleSource(want.current.scene)
      await enqueue(() => {
        queued.current = false
        const { draft: d, plain: p } = want.current
        const out = ref.current
        if (!out) return
        const c = developNow(pic, newRecipe({ camera: d.id, profile: d, seed: 4207, intensity: p ? 0 : 1, frame: p ? 'none' : d.frame ?? 'none', stamp: p ? 'none' : d.stamp ?? 'none', crop: { aspect: d.aspect ?? '1:1', x: 0, y: 0, zoom: 1, rot: 0, angle: 0, flip: false } }), { maxSide: 900, bare: p })
        out.width = c.width; out.height = c.height
        out.getContext('2d')!.drawImage(c, 0, 0)
      })
    }
    go().catch((e) => { queued.current = false; fail(e) })
  }, [draft, scene, plain])
  return <canvas ref={ref} aria-label="Preview of your camera" />
}

export function CreatorSheet({ open, id, from }: { open: boolean; id?: string; from?: string }) {
  return <Sheet open={open} onClose={() => useApp.getState().open(null)} tall title={id ? 'Edit camera' : 'Make a camera'}>{open && <Bench key={`${id}|${from}`} id={id} from={from} />}</Sheet>
}

function Bench({ id, from }: { id?: string; from?: string }) {
  const [d, setD] = useState(() => start(id, from))
  const [base, setBase] = useState(from ?? '')
  const [part, setPart] = useState<Part>('all')
  const [scene, setScene] = useState(() => sceneFor(d))
  const [own, setOwn] = useState<string | null>(null)
  const [plain, setPlain] = useState(false)
  const [saving, setSaving] = useState(false)
  const luts = useLiveQuery(() => db.luts.toArray().then((l) => l.map(({ id, name }) => ({ id, name }))), []) ?? []
  const cube = useRef<HTMLInputElement>(null)
  const photo = useRef<HTMLInputElement>(null)
  const up = (p: Partial<CameraProfile>) => setD((x) => ({ ...x, ...p }))
  const color = (p: Partial<ColorModel>) => setD((x) => ({ ...x, color: { ...x.color, ...p } }))
  const optics = (p: Partial<Optics>) => setD((x) => ({ ...x, optics: { ...x.optics, ...p } }))
  const fx = (p: Partial<Fx>) => setD((x) => ({ ...x, fx: { ...x.fx, ...p } }))
  const c = d.color, o = d.optics ?? {}, f = d.fx ?? {}

  const use = (b: CameraProfile) => {
    const s = structuredClone(b)
    setBase(b.id)
    if (part === 'all') up({ color: s.color, grain: s.grain, optics: s.optics, fx: s.fx, tape: s.tape, fps: s.fps, frame: s.frame, aspect: s.aspect, stamp: s.stamp, suits: s.suits, lutId: s.lutId, lutMix: s.lutMix, body: s.body, inspired: `Based on ${b.name}` })
    if (part === 'color') up({ color: s.color, suits: s.suits, lutId: s.lutId, lutMix: s.lutMix })
    if (part === 'grain') up({ grain: s.grain })
    if (part === 'lens') up({ optics: s.optics })
    if (part === 'light') up({ fx: s.fx })
  }

  const con = mean(c.contrast, 1)
  const bal = c.balance ?? [1, 1, 1]
  const warm = clamp(Math.log2(bal[0] / bal[2]) / 1.2, -1, 1)
  const green = clamp(Math.log2(bal[1] / Math.sqrt(bal[0] * bal[2])) / 0.5, -1, 1)
  const setBal = (w: number, g: number) => { const r = 2 ** (w * 0.6), b = 2 ** (-w * 0.6), gg = 2 ** (g * 0.5); const n = 0.2126 * r + 0.7152 * gg + 0.0722 * b; color({ balance: [r / n, gg / n, b / n] }) }
  const black = mean(c.black, 0)
  const tint = (k: 'shadowTint' | 'highTint', name: string) => {
    const [h, s] = c[k] ?? [k === 'shadowTint' ? 230 : 80, 0]
    return (<>
      <Slide label={`${name} tint`} value={s} min={0} max={0.06} onChange={(v) => color({ [k]: [h, v] })} />
      {s > 0 && <label className="slide hue"><span>{name} hue</span><input type="range" min={0} max={360} value={h} onChange={(e) => color({ [k]: [Number(e.target.value), s] })} aria-valuetext={`${Math.round(h)} degrees`} /><i style={{ background: `oklch(0.7 0.13 ${h})` }} /></label>}
    </>)
  }
  const bases = useMemo(() => LIBRARY, [])
  const valid = d.name.trim().length > 0

  const save = async () => {
    setSaving(true)
    try {
      const saved = await saveCamera({ ...d, name: d.name.trim() })
      say(id ? `Saved ${saved.name}.` : `${saved.name} is in your cameras.`)
      if (!id) useSettings.getState().pickCamera(saved.id)
      useApp.getState().open({ kind: 'camera', id: saved.id })
    } catch (e) { fail(e); setSaving(false) }
  }

  return (<>
    <div className="bench">
      <button className="shown" aria-label="Hold to see the original" onPointerDown={() => setPlain(true)} onPointerUp={() => setPlain(false)} onPointerLeave={() => setPlain(false)} onPointerCancel={() => setPlain(false)}><Preview draft={d} scene={scene} plain={plain} /></button>
      <div className="scenes col" role="group" aria-label="Sample pictures">
        {['garden', 'street', 'night', 'lake'].map((id) => SCENES.find((s) => s.id === id)!).map((s) => <button key={s.id} aria-label={s.name} aria-pressed={scene === s.id} onClick={() => setScene(s.id)}><img src={`/samples/${s.id}.jpg`} alt="" /></button>)}
        <button aria-pressed={!!own && scene === own} onClick={() => (own && scene !== own ? setScene(own) : photo.current?.click())}>Your photo</button>
      </div>
    </div>
    <div className="scroll">
      <div className="group"><h3>Name</h3><div className="pad"><input className="field" type="text" value={d.name} maxLength={40} aria-label="Camera name" enterKeyHint="done" onChange={(e) => up({ name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} /></div></div>

      <div className="group"><h3>Start from</h3>
        <Chips label="What to take" value={part} onChange={setPart} options={PARTS} />
        <div className="looks" style={{ marginTop: 12 }}>{bases.map((b) => <Swatch key={b.id} c={b} on={b.id === base} onPick={use} />)}</div>
      </div>

      <div className="group"><h3>Colour</h3>
        <Slide label="Film speed" value={c.ev ?? 0} min={-1.5} max={1.5} onChange={(ev) => color({ ev })} show={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`} />
        <Slide label="Contrast" value={con} min={0.6} max={1.8} onChange={(v) => color({ contrast: Array.isArray(c.contrast) ? c.contrast.map((x) => clamp((x * v) / con, 0.3, 2.5)) as RGB : v })} />
        <Slide label="Shadow roll-off" value={c.toe ?? 1.8} min={0.9} max={4} onChange={(toe) => color({ toe })} />
        <Slide label="Highlight roll-off" value={c.shoulder ?? 2} min={0.9} max={4} onChange={(shoulder) => color({ shoulder })} />
        <Slide label="Faded blacks" value={black} min={0} max={0.2} onChange={(v) => { const b = c.black ?? [0, 0, 0]; color({ black: b.map((x) => clamp(x - black + v, 0, 0.3)) as RGB }) }} />
        {!c.mono && <Slide label="Saturation" value={c.sat ?? 1} min={0} max={2} onChange={(sat) => color({ sat })} />}
        {!c.mono && <Slide label="Colour density" value={c.density ?? 0} min={0} max={0.8} onChange={(density) => color({ density })} />}
        <Slide label="Warmth" value={warm} min={-1} max={1} onChange={(v) => setBal(v, green)} />
        <Slide label="Green" value={green} min={-1} max={1} onChange={(v) => setBal(warm, v)} />
        {tint('shadowTint', 'Shadow')}
        {tint('highTint', 'Highlight')}
        <label className="slide"><span>Black and white</span><span /><input type="checkbox" checked={!!c.mono} onChange={(e) => color({ mono: e.target.checked ? [0.3, 0.55, 0.15] : undefined })} /></label>
      </div>

      <div className="group"><h3>Imported LUT</h3>
        <p className="pad small dim" style={{ paddingBottom: 8 }}>A .cube file is applied after the film colour.</p>
        <div className="chips" role="radiogroup" aria-label="LUT">
          <button className="chip" role="radio" aria-checked={!d.lutId} onClick={() => up({ lutId: undefined })}>None</button>
          {luts.map((l) => <button key={l.id} className="chip" role="radio" aria-checked={d.lutId === l.id} onClick={() => up({ lutId: l.id, lutMix: d.lutMix ?? 1 })}>{l.name}</button>)}
          <button className="chip" onClick={() => cube.current?.click()}>Add .cube file</button>
        </div>
        {d.lutId && lutById(d.lutId) && <Slide label="LUT strength" value={d.lutMix ?? 1} min={0} max={1} onChange={(lutMix) => up({ lutMix })} />}
      </div>

      <div className="group"><h3>Grain</h3>
        <Slide label="Amount" value={d.grain.amount} min={0} max={1.2} onChange={(amount) => up({ grain: { ...d.grain, amount } })} />
        <Slide label="Size" value={d.grain.size} min={0.5} max={2.6} onChange={(size) => up({ grain: { ...d.grain, size } })} />
        <Slide label="Colour" value={d.grain.color} min={0} max={1} onChange={(v) => up({ grain: { ...d.grain, color: v } })} />
      </div>

      <div className="group"><h3>Lens</h3>
        <Slide label="Softness" value={o.soft ?? 0} min={0} max={1} onChange={(soft) => optics({ soft })} />
        <Slide label="Soft corners" value={o.softEdge ?? 0} min={0} max={1} onChange={(softEdge) => optics({ softEdge })} />
        <Slide label="Dark corners" value={o.vignette ?? 0} min={0} max={1} onChange={(vignette) => optics({ vignette })} />
        <Slide label="Colour fringes" value={o.ca ?? 0} min={0} max={1} onChange={(ca) => optics({ ca })} />
        <Slide label="Bend" value={o.distort ?? 0} min={-0.4} max={0.4} onChange={(distort) => optics({ distort })} show={(v) => String(Math.round(v * 250))} />
        <Slide label="Flash fall-off" value={o.flash ?? 0} min={0} max={1} onChange={(flash) => optics({ flash })} />
      </div>

      <div className="group"><h3>Light on film</h3>
        <Slide label="Halation" value={f.halation ?? 0} min={0} max={1.2} onChange={(halation) => fx({ halation })} />
        <Slide label="Bloom" value={f.bloom ?? 0} min={0} max={1} onChange={(bloom) => fx({ bloom })} />
        <Slide label="Mist" value={f.diffuse ?? 0} min={0} max={1} onChange={(diffuse) => fx({ diffuse })} />
        <Slide label="Light leaks" value={f.leak ?? 0} min={0} max={1} onChange={(leak) => fx({ leak })} />
        <Slide label="Dust" value={f.dust ?? 0} min={0} max={1} onChange={(dust) => fx({ dust })} />
        <Slide label="Scratches" value={f.scratch ?? 0} min={0} max={1} onChange={(scratch) => fx({ scratch })} />
        <Slide label="Gate weave" value={f.weave ?? 0} min={0} max={1.5} onChange={(weave) => fx({ weave })} />
      </div>

      <div className="group"><h3>Border</h3><Chips label="Border" value={d.frame ?? 'none'} onChange={(frame) => up({ frame })} options={FRAMES.map((x) => ({ id: x.id, name: x.name }))} /></div>
      <div className="group"><h3>Date stamp</h3><Chips<StampStyle> label="Date stamp" value={d.stamp ?? 'none'} onChange={(stamp) => up({ stamp })} options={[{ id: 'none', name: 'None' }, { id: 'led', name: 'Quartz date' }, { id: 'led-mdy', name: 'Quartz, month first' }, { id: 'digicam', name: 'Digicam' }, { id: 'camcorder', name: 'Camcorder' }]} /></div>

      <div className="group"><h3>Body</h3>
        <div className="row pad" style={{ gap: 14, paddingBottom: 12 }}>
          <div style={{ width: 150, flex: 'none' }}><CameraArt body={d.body} /></div>
          <div className="row" style={{ gap: 10 }}>{(['shell', 'grip', 'accent'] as const).map((k) => <input key={k} type="color" aria-label={`${cap(k)} colour`} value={d.body[k]} onChange={(e) => up({ body: { ...d.body, [k]: e.target.value } })} />)}</div>
        </div>
        <Chips label="Body shape" value={d.body.shape} onChange={(shape) => up({ body: { ...d.body, shape } })} options={SHAPES.map((s) => ({ id: s, name: SHAPE_NAME[s] ?? cap(s) }))} />
      </div>
      <div style={{ height: 18 }} />
    </div>
    <div className="pad row" style={{ gap: 10, paddingTop: 10 }}>
      <button className="btn" onClick={() => useApp.getState().open(null)}>Cancel</button>
      <button className="btn main grow" disabled={!valid || saving} onClick={save}>{id ? 'Save changes' : 'Save camera'}</button>
    </div>
    {/* No accept filter: iOS has no file type for .cube and would grey every file out. */}
    <input ref={cube} type="file" hidden data-testid="cube" onChange={async (e) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (!file) return
      try { const lutId = await importCube(file.name, await file.text()); up({ lutId, lutMix: 1 }); say('LUT added.') } catch (x) { fail(x) }
    }} />
    <input ref={photo} type="file" accept="image/*" hidden onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) try { const k = await setOwnSample(file); setOwn(k); setScene(k) } catch (x) { fail(x) } }} />
  </>)
}
