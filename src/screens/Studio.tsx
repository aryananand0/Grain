import { useLiveQuery } from 'dexie-react-hooks'
import { Check, FlipHorizontal2, LayoutGrid, Redo2, RotateCcw, RotateCw, Shuffle, Undo2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FAMILIES, LIBRARY } from '../cameras'
import { allCameras, cameraById, cameraFor, plainRecipe } from '../cameras/registry'
import { addItem, db, getBlob, saveRecipe, type Item } from '../db/db'
import { FRAMES } from '../engine/frames'
import { NO_CROP, type AdjustKey, type Recipe } from '../engine/recipe'
import { newSeed } from '../engine/rng'
import type { CameraProfile } from '../engine/types'
import { toBlob } from '../media/decode'
import { developNow, enqueue, freePic, loadPic, thumbFor, THUMB, type Pic } from '../media/darkroom'
import { importPhoto } from '../media/shoot'
import { analyse, reason, suggest, type Analysis } from '../media/suggest'
import { importVideo, openVideo, processVideo, updateWiggle } from '../media/video'
import { Viewfinder } from '../media/viewfinder'
import { busy, fail, say, useApp } from '../state/app'
import { liveRecipe, PHOTO_ASPECTS, useSettings } from '../state/settings'
import { CameraArt } from '../ui/CameraArt'
import { GearPanel } from '../ui/GearPanel'
import { Chips, Dial, Sheet, useBlobUrl, useSeen } from '../ui/kit'

type Tab = 'film' | 'light' | 'effects' | 'lens' | 'frame' | 'crop'
const LIGHT: [AdjustKey, string][] = [['exposure', 'Exposure'], ['contrast', 'Contrast'], ['highlights', 'Highlights'], ['shadows', 'Shadows'], ['whites', 'Whites'], ['blacks', 'Blacks'], ['temperature', 'Warmth'], ['tint', 'Tint'], ['saturation', 'Saturation'], ['vibrance', 'Vibrance'], ['fade', 'Fade'], ['sharpness', 'Sharpness']]
const EFFECTS: [AdjustKey, string][] = [['grain', 'Grain'], ['halation', 'Halation'], ['bloom', 'Bloom'], ['vignette', 'Vignette'], ['leak', 'Light leak'], ['dust', 'Dust']]

/** The parts of a recipe that make sense on another picture. Crop, seed and date stay with their own photo. */
export const lookOf = ({ camera, profile, intensity, adjust, gear, gel, frame, stamp }: Recipe) => ({ camera, profile, intensity, adjust, gear, gel, frame, stamp })

export function ImportButton({ label = 'Import', className = 'btn main', onDone }: { label?: string; className?: string; onDone?: (items: Item[]) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const [n, setN] = useState<[number, number] | null>(null)
  return (<>
    <button className={className} disabled={!!n} onClick={() => ref.current?.click()}>{n ? `Importing ${n[0]} of ${n[1]}` : label}</button>
    <input ref={ref} type="file" accept="image/*,video/*" multiple hidden data-testid="import" onChange={async (e) => {
      const files = [...(e.target.files ?? [])]
      e.target.value = ''
      if (!files.length) return
      const done: Item[] = []
      let bad: unknown = null
      await busy(async () => {
        for (let i = 0; i < files.length; i++) {
          setN([i + 1, files.length])
          try {
            const f = files[i]
            const video = f.type.startsWith('video/') || /\.(mov|mp4|m4v|webm)$/i.test(f.name)
            done.push(video ? await importVideo(f, { ...liveRecipe(useSettings.getState(), { seed: newSeed() }), adjust: {}, gear: {}, crop: { ...NO_CROP }, stampAt: f.lastModified || Date.now() }) : await importPhoto(f))
          } catch (x) { bad = x }
        }
      })
      setN(null)
      if (bad) fail(bad)
      else if (done.length > 1) say(`Imported ${done.length} files.`)
      if (done.length) onDone?.(done)
    }} />
  </>)
}

export function StudioScreen({ active }: { active: boolean }) {
  const editing = useApp((s) => s.editing)
  const item = useLiveQuery(async () => (editing ? ((await db.items.get(editing)) ?? null) : null), [editing])
  if (!editing || item === null) return <Desk active={active} />
  if (!item || item.id !== editing) return <section className="screen studio" hidden={!active} />
  return <Editor key={item.id} item={item} active={active} />
}

function Desk({ active }: { active: boolean }) {
  const recent = useLiveQuery(() => db.items.orderBy('takenAt').reverse().filter((i) => !i.baked || !!i.frames).limit(12).toArray(), []) ?? []
  return (
    <section className="screen" hidden={!active} aria-label="Studio">
      <div className="head"><h1>Studio</h1></div>
      <div className="scroll">
        {recent.length ? (<>
          <p className="pad dim" style={{ paddingBottom: 14 }}>Pick a picture to develop again. The original is never changed.</p>
          <div className="sheet-grid">{recent.map((i) => <MiniCell key={i.id} item={i} />)}</div>
          <div className="pad" style={{ padding: '22px 20px' }}><ImportButton label="Import from Photos" className="btn main" onDone={(d) => useApp.getState().edit(d[0].id)} /></div>
        </>) : (
          <div className="empty">
            <CameraArt className="art" body={cameraById('fold70').body} />
            <h2>Bring in a picture</h2>
            <p>Import a photo or video, or take one with the camera. You can change its film as often as you like.</p>
            <ImportButton label="Import from Photos" onDone={(d) => useApp.getState().edit(d[0].id)} />
          </div>)}
      </div>
    </section>
  )
}

function MiniCell({ item }: { item: Item }) {
  const [ref, seen] = useSeen<HTMLButtonElement>()
  const [b, setB] = useState<Blob | null>(null)
  useEffect(() => { let on = true; if (seen) thumbFor(item).then((x) => on && setB(x), () => {}); return () => { on = false } }, [seen, item.id, item.rev]) // eslint-disable-line
  const url = useBlobUrl(b)
  return <button ref={ref} className="cell" aria-label={`Edit picture from ${new Date(item.takenAt).toLocaleDateString()}`} onClick={() => useApp.getState().edit(item.id)}>{url && <img src={url} alt="" />}</button>
}

/** Small renders of this picture through any camera. */
function useLook(small: Pic | null, r: Recipe, cam: CameraProfile, on: boolean, side = 200) {
  const [url, setUrl] = useState<string>()
  const key = JSON.stringify([r.adjust, r.gear, r.gel, r.crop, r.intensity])
  useEffect(() => {
    if (!small || !on) return
    let live = true
    let u: string | undefined
    const t = setTimeout(() => {
      enqueue(async () => {
        if (!live) return
        const b = await toBlob(developNow(small, { ...r, camera: cam.id, profile: cam.custom ? cam : undefined }, { maxSide: side, bare: true }), 'image/jpeg', 0.8)
        if (live) setUrl((u = URL.createObjectURL(b)))
      }).catch(() => {})
    }, 40)
    return () => { live = false; clearTimeout(t); if (u) URL.revokeObjectURL(u) }
  }, [small, key, cam, on, side]) // eslint-disable-line
  return url
}

function LookButton({ small, r, cam, on, onPick, side }: { small: Pic | null; r: Recipe; cam: CameraProfile; on: boolean; onPick: (c: CameraProfile) => void; side?: number }) {
  const [ref, seen] = useSeen<HTMLButtonElement>('200px')
  const url = useLook(small, r, cam, seen, side)
  return <button ref={ref} aria-pressed={on} aria-label={cam.name} onClick={() => onPick(cam)}><div className="t">{url && <img src={url} alt="" />}</div><span>{cam.name}</span></button>
}

function Editor({ item, active }: { item: Item; active: boolean }) {
  const [hist, setHist] = useState<{ past: Recipe[]; now: Recipe; future: Recipe[] }>({ past: [], now: item.recipe, future: [] })
  const committed = useRef(item.recipe)
  const r = hist.now
  const [tab, setTab] = useState<Tab>('film')
  const [adj, setAdj] = useState<AdjustKey>('exposure')
  const [fx, setFx] = useState<AdjustKey>('grain')
  const [family, setFamily] = useState<string>('suggested')
  const [pic, setPic] = useState<Pic | null>(null)
  const [small, setSmall] = useState<Pic | null>(null)
  const [info, setInfo] = useState<Analysis | null>(null)
  const [holding, setHolding] = useState(false)
  const [compare, setCompare] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const abort = useRef<AbortController | null>(null)
  const view = useRef<HTMLCanvasElement>(null)
  const table = useRef<HTMLDivElement>(null)
  const vf = useRef<Viewfinder | null>(null)
  const batch = useApp((s) => s.batch)
  const isVideo = item.kind === 'video' && !item.frames
  const dirty = JSON.stringify(r) !== JSON.stringify(item.recipe)

  // ---- load ----
  useEffect(() => {
    let live = true
    let p: Pic | null = null, q: Pic | null = null, close: (() => void) | undefined
    ;(async () => {
      if (isVideo) {
        const v = await openVideo(await getBlob(item.orig))
        close = v.close
        if (!live) return close()
        v.video.loop = true
        const f = new Viewfinder(view.current!, v.video, item.recipe)
        f.screenShort = 900
        f.onError = fail
        vf.current = f
        const c = document.createElement('canvas')
        const k = 420 / Math.max(v.video.videoWidth, v.video.videoHeight)
        c.width = Math.round(v.video.videoWidth * k); c.height = Math.round(v.video.videoHeight * k)
        c.getContext('2d')!.drawImage(v.video, 0, 0, c.width, c.height)
        q = { src: c, w: c.width, h: c.height }
        await v.video.play().catch(() => {})
        f.start()
      } else {
        const src = item.frames ? { orig: item.frames[Math.floor(item.frames.length / 2)] } : item
        p = await loadPic(src, 1800)
        q = await loadPic(src, 420)
      }
      if (!live) { if (p) freePic(p); if (q) freePic(q); return }
      setPic(p)
      setSmall(q)
      setInfo(analyse(q!.src))
    })().catch((e) => { if (live) { fail(e); useApp.getState().edit(null) } })
    return () => { live = false; vf.current?.dispose(); vf.current = null; close?.(); if (p) freePic(p); if (q) freePic(q) }
  }, [item.id]) // eslint-disable-line
  useEffect(() => { if (vf.current) { if (active) { void vf.current.video.play().catch(() => {}); vf.current.start() } else { vf.current.stop(); vf.current.video.pause() } } }, [active])

  // ---- render: at most one job queued, always with the newest recipe ----
  const want = useRef<Recipe>(r)
  const queued = useRef(false)
  const shown = holding ? plainRecipe(r) : r
  useEffect(() => {
    if (isVideo) { if (vf.current) vf.current.setRecipe(shown); return }
    want.current = shown
    if (!pic || queued.current) return
    queued.current = true
    requestAnimationFrame(() => {
      void enqueue(() => {
        queued.current = false
        const out = view.current
        const box = table.current?.getBoundingClientRect()
        if (!out || !box) return
        const side = Math.min(Math.round(Math.max(box.width, box.height) * Math.min(devicePixelRatio, 2.5)), 1800)
        const c = developNow(pic, want.current, { maxSide: side })
        if (out.width !== c.width || out.height !== c.height) { out.width = c.width; out.height = c.height }
        out.getContext('2d')!.drawImage(c, 0, 0)
      }).catch(fail)
    })
  }, [shown, pic, active]) // eslint-disable-line

  // ---- history ----
  const set = useCallback((p: Partial<Recipe>) => setHist((h) => ({ ...h, now: { ...h.now, ...p } })), [])
  const commit = useCallback(() => setHist((h) => {
    if (JSON.stringify(h.now) === JSON.stringify(committed.current)) return h
    const past = [...h.past, committed.current].slice(-60)
    committed.current = h.now
    return { past, now: h.now, future: [] }
  }), [])
  const change = (p: Partial<Recipe>) => { set(p); setTimeout(commit) }
  const undo = () => setHist((h) => { const prev = h.past[h.past.length - 1]; if (!prev) return h; committed.current = prev; return { past: h.past.slice(0, -1), now: prev, future: [h.now, ...h.future] } })
  const redo = () => setHist((h) => { const next = h.future[0]; if (!next) return h; committed.current = next; return { past: [...h.past, h.now], now: next, future: h.future.slice(1) } })
  const setAdjust = (k: AdjustKey, v: number) => { const a = { ...r.adjust }; if (v) a[k] = v; else delete a[k]; set({ adjust: a }) }
  const pick = (c: CameraProfile) => change({ camera: c.id, profile: c.custom ? c : undefined })
  useEffect(() => {
    if (!active) return
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo() } }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  })

  const done = async () => {
    setSaving(true)
    try {
      await busy(async () => {
        if (dirty) {
          if (item.frames) await updateWiggle(item, r, useSettings.getState().bitrate)
          else {
            if (isVideo && vf.current) {
              const v = vf.current.video
              const blob = await enqueue(() => toBlob(developNow({ src: v, w: v.videoWidth, h: v.videoHeight }, r, { maxSide: THUMB }), 'image/jpeg', 0.82))
              await db.thumbs.put({ id: item.id, blob, rev: item.rev + 1 })
            }
            await saveRecipe(item.id, r)
          }
        }
        if (batch.length) {
          const others = (await db.items.bulkGet(batch)).filter((x): x is Item => !!x && x.id !== item.id && x.kind === 'photo')
          for (const o of others) await saveRecipe(o.id, { ...o.recipe, ...lookOf(r) })
          say(`Applied to ${others.length + 1} pictures.`)
        }
      })
      useApp.getState().edit(null)
      useApp.getState().go('gallery')
    } catch (e) { fail(e); setSaving(false) }
  }
  const leave = () => { if (dirty && !leaving) { setLeaving(true); setTimeout(() => setLeaving(false), 3000); return } useApp.getState().edit(null); useApp.getState().go('gallery') }

  const exportVideo = async () => {
    abort.current = new AbortController()
    setProgress(0)
    vf.current?.stop()
    vf.current?.video.pause()
    try {
      const s = useSettings.getState()
      const poster = vf.current && (await enqueue(() => toBlob(developNow({ src: vf.current!.video, w: vf.current!.video.videoWidth, h: vf.current!.video.videoHeight }, r, { maxSide: THUMB }), 'image/jpeg', 0.82)))
      const clip = await busy(() => processVideo(item, r, { mbps: s.bitrate, tapeSound: s.tapeSound, onProgress: setProgress, signal: abort.current!.signal }))
      const probe = await openVideo(clip.blob)
      const { videoWidth: w, videoHeight: h } = probe.video
      probe.close()
      await addItem({ kind: 'video', takenAt: item.takenAt + 1, w, h, recipe: r, source: 'camera', mode: 'video', baked: true, duration: clip.duration, mime: clip.mime }, clip.blob, { thumb: poster ?? undefined })
      say('Saved the developed video to your gallery.')
    } catch (e) { if ((e as Error).name !== 'AbortError') fail(e) } finally {
      setProgress(null)
      if (vf.current) { void vf.current.video.play().catch(() => {}); vf.current.start() }
    }
  }

  // ---- gestures: pan and pinch while cropping, hold to see the original otherwise ----
  const pts = useRef(new Map<number, { x: number; y: number }>())
  const g = useRef({ d: 0, zoom: 1, x: 0, y: 0, cx: 0, cy: 0 })
  const start = () => {
    const p = [...pts.current.values()]
    g.current = { d: p.length === 2 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0, zoom: r.crop.zoom, x: r.crop.x, y: r.crop.y, cx: p.reduce((s, q) => s + q.x, 0) / p.length, cy: p.reduce((s, q) => s + q.y, 0) / p.length }
  }
  const gestures = {
    onPointerDown: (e: React.PointerEvent) => {
      if ((e.target as Element).closest('button')) return
      e.currentTarget.setPointerCapture(e.pointerId)
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (tab === 'crop') start()
      else setHolding(true)
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!pts.current.has(e.pointerId) || tab !== 'crop') return
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const p = [...pts.current.values()], s = g.current
      const zoom = p.length === 2 && s.d ? Math.min(Math.max((s.zoom * Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)) / s.d, 1), 8) : r.crop.zoom
      const cx = p.reduce((a, q) => a + q.x, 0) / p.length, cy = p.reduce((a, q) => a + q.y, 0) / p.length
      const box = view.current!.getBoundingClientRect()
      const k = 2.4 / Math.max(zoom - 0.35, 0.65)
      const lim = (v: number) => Math.min(Math.max(v, -1), 1)
      set({ crop: { ...r.crop, zoom, x: lim(s.x - ((cx - s.cx) / box.width) * k), y: lim(s.y - ((cy - s.cy) / box.height) * k) } })
    },
    onPointerUp: (e: React.PointerEvent) => { pts.current.delete(e.pointerId); setHolding(false); if (tab === 'crop') { if (pts.current.size) start(); commit() } },
    onPointerCancel: (e: React.PointerEvent) => { pts.current.delete(e.pointerId); setHolding(false) },
  }

  const rev = useApp((s) => s.camerasRev)
  const favs = useSettings((s) => s.favorites)
  const looks = useMemo(() => {
    if (family === 'suggested') { const s = info ? suggest(info, LIBRARY.filter((c) => c.family !== 'video' || isVideo), 9) : []; const cur = cameraFor(item.recipe); return s.some((c) => c.id === cur.id) ? s : [cur, ...s] }
    if (family === 'favs') return favs.map(cameraById).filter((c, i) => c.id === favs[i])
    if (family === 'custom') return allCameras().filter((c) => c.custom)
    return LIBRARY.filter((c) => c.family === family)
  }, [family, info, favs, rev, isVideo]) // eslint-disable-line
  const hasCustom = useMemo(() => allCameras().some((c) => c.custom), [rev])
  const ratio = r.crop.aspect !== 'original' ? r.crop.aspect : 'original'
  const [aw, ah] = ratio === 'original' ? [0, 0] : ratio.split(':').map(Number)
  const turned = ratio !== 'original' && PHOTO_ASPECTS.includes(`${ah}:${aw}`) && aw !== ah
  const knob = (list: [AdjustKey, string][], sel: AdjustKey, pickKnob: (k: AdjustKey) => void) => (
    <div className="knobs" role="group">{list.map(([k, n]) => <button key={k} className={`knob ${r.adjust[k] ? 'set-v' : ''}`} aria-pressed={sel === k} onClick={() => pickKnob(k)}><b>{Math.round((r.adjust[k] ?? 0) * 100)}</b>{n}</button>)}</div>
  )

  return (
    <section className="screen studio" hidden={!active} aria-label="Studio editor">
      <div className="studio-top">
        <button className={leaving ? 'btn slim danger' : 'icon'} aria-label="Close without saving" onClick={leave}>{leaving ? 'Discard changes?' : <X size={23} />}</button>
        <span className="grow" />
        <button className="icon" aria-label="Undo" disabled={!hist.past.length} onClick={undo}><Undo2 size={21} /></button>
        <button className="icon" aria-label="Redo" disabled={!hist.future.length} onClick={redo}><Redo2 size={21} /></button>
        <button className="icon" aria-label="Reset adjustments" disabled={!Object.keys(r.adjust).length && !Object.keys(r.gear).length && r.intensity === 1} onClick={() => change({ adjust: {}, gear: {}, intensity: 1 })}><RotateCcw size={20} /></button>
        <button className="icon" aria-label="Compare cameras" onClick={() => setCompare(true)}><LayoutGrid size={20} /></button>
        <button className="btn main slim" style={{ margin: '0 8px 0 6px' }} disabled={saving} onClick={done}>{saving ? 'Saving…' : batch.length > 1 ? `Apply to ${batch.length}` : <><Check size={17} />Done</>}</button>
      </div>
      <div className="table" ref={table} {...gestures}>
        <canvas ref={view} aria-label="Picture being edited" />
        {!pic && !isVideo && <div className="spin" style={{ position: 'absolute' }} />}
        {holding && <div className="hint glass">Original</div>}
        {progress !== null && <div className="notice"><h2>Developing the video</h2><p>This takes as long as the clip. Keep Grain open.</p><div className="meter" style={{ width: 200 }}><i style={{ width: `${progress * 100}%` }} /></div><button className="btn" onClick={() => abort.current?.abort()}>Cancel</button></div>}
      </div>
      <div className="tools" inert={progress !== null}>
        <div className="panel" style={{ height: 186 }}>
          {tab === 'film' && (<>
            <Chips label="Camera family" value={family} onChange={setFamily} options={[{ id: 'suggested', name: 'Suggested' }, { id: 'favs', name: 'Favourites' }, ...(hasCustom ? [{ id: 'custom', name: 'Yours' }] : []), ...FAMILIES.map((f) => ({ id: f.id as string, name: f.name }))]} />
            <div className="looks" style={{ marginTop: 9 }} title={info && family === 'suggested' ? reason(info) : undefined}>
              {looks.map((c) => <LookButton key={c.id} small={small} r={r} cam={c} on={c.id === r.camera} onPick={pick} />)}
              {!looks.length && <p className="dim small" style={{ padding: '24px 0' }}>Tap the heart on a camera to keep it here.</p>}
            </div>
            <label className="row pad" style={{ height: 34, gap: 10, marginTop: 2 }}><span className="small dim">Strength</span><input type="range" min={0} max={100} value={Math.round(r.intensity * 100)} aria-label="Film strength" onChange={(e) => set({ intensity: Number(e.target.value) / 100 })} onPointerUp={commit} onKeyUp={commit} /><span className="small num" style={{ width: 28, textAlign: 'right' }}>{Math.round(r.intensity * 100)}</span></label>
          </>)}
          {tab === 'light' && <>{knob(LIGHT, adj, setAdj)}<Dial label={LIGHT.find(([k]) => k === adj)![1]} value={r.adjust[adj] ?? 0} onChange={(v) => setAdjust(adj, v)} onCommit={commit} /></>}
          {tab === 'effects' && <>{knob(EFFECTS, fx, setFx)}
            <Dial label={EFFECTS.find(([k]) => k === fx)![1]} value={r.adjust[fx] ?? 0} onChange={(v) => setAdjust(fx, v)} onCommit={commit} />
            <div style={{ textAlign: 'center' }}><button className="btn slim" onClick={() => change({ seed: newSeed() })}><Shuffle size={15} />New grain, leak and dust pattern</button></div></>}
          {tab === 'lens' && <GearPanel gear={r.gear} gel={r.gel} onGear={(gear) => set({ gear })} onGel={(gel) => set({ gel })} onCommit={() => setTimeout(commit)} />}
          {tab === 'frame' && (<div style={{ display: 'grid', gap: 14 }}>
            <Chips label="Border" value={r.frame} onChange={(frame) => change({ frame })} options={FRAMES.map((f) => ({ id: f.id, name: f.name === 'None' ? 'No border' : f.name }))} />
            <Chips label="Date stamp" value={r.stamp} onChange={(stamp) => change({ stamp })} options={[{ id: 'none', name: 'No date' }, { id: 'led', name: 'Quartz date' }, { id: 'digicam', name: 'Digicam' }, { id: 'camcorder', name: 'Camcorder' }]} />
          </div>)}
          {tab === 'crop' && (<>
            <Chips label="Aspect ratio" value={ratio} onChange={(aspect) => change({ crop: { ...r.crop, aspect, x: 0, y: 0 } })} options={[{ id: 'original', name: 'Original' }, ...PHOTO_ASPECTS.map((a) => { const [w, h] = a.split(':'); const id = turned && a !== '2.39:1' ? `${h}:${w}` : a; return { id, name: id } })]} />
            <Dial label="Straighten" min={-20} max={20} step={0.1} value={r.crop.angle} onChange={(angle) => set({ crop: { ...r.crop, angle } })} onCommit={commit} format={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`} />
            <div className="row" style={{ justifyContent: 'center', gap: 8 }}>
              <button className="btn slim" onClick={() => change({ crop: { ...r.crop, rot: (r.crop.rot + 1) % 4, x: 0, y: 0 } })}><RotateCw size={15} />Rotate</button>
              <button className="btn slim" onClick={() => change({ crop: { ...r.crop, flip: !r.crop.flip } })}><FlipHorizontal2 size={15} />Flip</button>
              {ratio !== 'original' && aw !== ah && <button className="btn slim" onClick={() => change({ crop: { ...r.crop, aspect: `${ah}:${aw}`, x: 0, y: 0 } })}>Turn frame</button>}
              <button className="btn slim" onClick={() => change({ crop: { ...NO_CROP } })}>Reset</button>
            </div></>)}
        </div>
        {isVideo && <div className="pad" style={{ paddingBottom: 8 }}><button className="btn slim" style={{ width: '100%' }} onClick={exportVideo}>Save a developed copy</button></div>}
        <div className="tabs" role="tablist">
          {(['film', 'light', 'effects', 'lens', 'frame', 'crop'] as Tab[]).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}
        </div>
      </div>
      <CompareSheet open={compare} onClose={() => setCompare(false)} small={small} r={r} info={info} onPick={(c) => { pick(c); setCompare(false) }} />
    </section>
  )
}

function CompareCell({ small, r, cam, on, onPick, ratio }: { small: Pic | null; r: Recipe; cam: CameraProfile; on: boolean; onPick: (c: CameraProfile) => void; ratio: number }) {
  const [ref, seen] = useSeen<HTMLButtonElement>('400px')
  const url = useLook(small, r, cam, seen, 400)
  return <button ref={ref} aria-pressed={on} onClick={() => onPick(cam)} style={{ aspectRatio: Math.min(Math.max(ratio, 0.75), 1.4) }}>{url && <img src={url} alt="" />}<span>{cam.name}</span></button>
}

function CompareSheet({ open, onClose, small, r, info, onPick }: { open: boolean; onClose: () => void; small: Pic | null; r: Recipe; info: Analysis | null; onPick: (c: CameraProfile) => void }) {
  const [fam, setFam] = useState('all')
  const list = useMemo(() => { const all = allCameras(); return fam === 'all' ? all : fam === 'suggested' && info ? suggest(info, LIBRARY, 18) : all.filter((c) => c.family === fam) }, [fam, info, open])
  const ratio = small ? (r.crop.aspect === 'original' ? small.w / small.h : r.crop.aspect.split(':').map(Number).reduce((a, b) => a / b)) : 1
  return (
    <Sheet open={open} onClose={onClose} title="One picture, every camera" tall>
      {info && <p className="pad small dim" style={{ paddingBottom: 10 }}>{reason(info)}</p>}
      <Chips label="Filter" value={fam} onChange={setFam} options={[{ id: 'all', name: 'All' }, { id: 'suggested', name: 'Suggested' }, ...FAMILIES.map((f) => ({ id: f.id as string, name: f.name }))]} />
      <div className="scroll" style={{ marginTop: 10 }}><div className="compare-grid">{open && list.map((c) => <CompareCell key={c.id} small={small} r={r} cam={c} on={c.id === r.camera} onPick={onPick} ratio={ratio} />)}</div></div>
    </Sheet>
  )
}

