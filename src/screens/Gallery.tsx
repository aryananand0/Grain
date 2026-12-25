import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronLeft, Heart, Image as ImageIcon, Layers, Settings, Share, SlidersHorizontal, Trash2, X } from 'lucide-react'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { cameraById, cameraFor } from '../cameras/registry'
import { db, deleteItems, getBlob, setFavorite, storageInfo, type Item } from '../db/db'
import { frameLayout } from '../engine/frames'
import { developNow, enqueue, freePic, loadPic, thumbFor } from '../media/darkroom'
import { toBlob } from '../media/decode'
import { exportItem, exportOriginal, needsDeveloping, shareFiles } from '../media/share'
import { openVideo } from '../media/video'
import { Viewfinder } from '../media/viewfinder'
import { busy, fail, say, useApp } from '../state/app'
import { useSettings } from '../state/settings'
import { CameraArt } from '../ui/CameraArt'
import { bytes, Chips, clock, useBlobUrl, useSeen } from '../ui/kit'
import { Home } from '../ui/Home'
import { Compare } from '../ui/icons'
import { justify } from '../ui/justify'
import { ImportButton } from './Studio'

/** Width over height of the developed picture, border included, worked out before anything is rendered. */
function ratioOf(i: Item): number {
  const { crop, frame } = i.recipe
  if (i.kind === 'video' && i.baked) return i.w / i.h
  const src = crop.rot % 2 ? i.h / i.w : i.w / i.h
  const a = crop.aspect === 'original' ? src : crop.aspect.split(':').map(Number).reduce((x, y) => x / y)
  return frameLayout(frame, a).aspect
}

const Cell = memo(function Cell({ item, w, h, picking, on, onTap }: { item: Item; w: number; h: number; picking: boolean; on: boolean; onTap: (i: Item) => void }) {
  const [ref, seen] = useSeen<HTMLButtonElement>('500px')
  const [blob, setBlob] = useState<Blob | null>(null)
  useEffect(() => { let live = true; if (seen) thumbFor(item).then((b) => live && setBlob(b), () => {}); return () => { live = false } }, [seen, item.id, item.rev]) // eslint-disable-line
  const url = useBlobUrl(blob)
  return (
    <button ref={ref} className="cell" style={{ width: w, height: h }} aria-pressed={picking ? on : undefined} onClick={() => onTap(item)}
      aria-label={`${item.kind === 'video' ? 'Video' : 'Picture'}, ${cameraFor(item.recipe).name}, ${new Date(item.takenAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}${item.favorite ? ', favourite' : ''}`}>
      {url && <img src={url} alt="" decoding="async" />}
      {item.kind === 'video' && <span className="len">{item.mode === 'wiggle' ? 'Wiggle' : clock(item.duration ?? 0)}</span>}
      {!!item.favorite && <Heart className="fav" size={14} fill="#fff" color="#fff" />}
      {picking && <span className="tick">{on && <Check size={15} strokeWidth={3} />}</span>}
    </button>
  )
})

function dayName(t: number) {
  const d = new Date(t), now = new Date()
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 864e5)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return d.toLocaleDateString([], { weekday: days < 7 ? 'long' : undefined, day: 'numeric', month: 'long', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) })
}

/** Develops, then opens the share sheet. If that took too long for the browser, asks for one more tap. */
function useExport() {
  const [state, setState] = useState<{ done: number; total: number; part: number } | null>(null)
  const [ready, setReady] = useState<File[] | null>(null)
  const abort = useRef<AbortController | null>(null)
  const deliver = async (files: File[]) => {
    const r = await shareFiles(files)
    if (r === 'needs-tap') return setReady(files)
    setReady(null)
    if (r === 'downloaded') say(files.length > 1 ? `Downloaded ${files.length} files.` : 'Downloaded.')
  }
  const run = async (items: Item[], original = false) => {
    if (abort.current) return
    abort.current = new AbortController()
    try {
      const files: File[] = []
      await busy(async () => {
        for (const [i, it] of items.entries()) {
          setState({ done: i, total: items.length, part: 0 })
          if (abort.current!.signal.aborted) throw new DOMException('Cancelled', 'AbortError')
          files.push(original ? await exportOriginal(it) : await exportItem(it, { signal: abort.current!.signal, onProgress: (part) => setState({ done: i, total: items.length, part }) }))
        }
      })
      await deliver(files)
    } catch (e) { if ((e as Error).name !== 'AbortError') fail(e) } finally { setState(null); abort.current = null }
  }
  const ui = (<>
    {state && (state.total > 1 || state.part > 0) && (
      <div className="notice over" role="status"><h2>Developing {state.total > 1 ? `${state.done + 1} of ${state.total}` : 'the video'}</h2>
        {state.part > 0 && <p>This takes as long as the clip. Keep Grain open.</p>}
        <div className="meter" style={{ width: 200 }}><i style={{ width: `${((state.done + state.part) / state.total) * 100}%` }} /></div>
        <button className="btn" onClick={() => abort.current?.abort()}>Cancel</button></div>)}
    {ready && (
      <div className="notice over" role="alertdialog" aria-label="Ready to save"><h2>{ready.length > 1 ? `${ready.length} files are ready` : 'Ready to save'}</h2>
        <p>Choose “Save” in the share sheet to put {ready.length > 1 ? 'them' : 'it'} in Photos.</p>
        <button className="btn main" onClick={() => deliver(ready).catch(fail)}>Open share sheet</button>
        <button className="btn" onClick={() => setReady(null)}>Not now</button></div>)}
  </>)
  return { run, ui, working: !!state }
}

/** One picture brought in is one you want to work on. */
const openOne = (d: Item[]) => { if (d.length === 1) useApp.getState().edit(d[0].id) }

export function GalleryScreen({ active }: { active: boolean }) {
  const items = useLiveQuery(() => db.items.orderBy('takenAt').reverse().toArray(), [])
  const [filter, setFilter] = useState('all')
  const [picking, setPicking] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [open, setOpen] = useState<string | null>(null)
  const [sure, setSure] = useState(false)
  const [used, setUsed] = useState<{ used: number; persisted: boolean | null } | null>(null)
  const ex = useExport()
  const loaded = useSettings((s) => s.camera)
  useEffect(() => { if (active) void storageInfo().then(setUsed) }, [active, items?.length])
  useEffect(() => { if (!active) { setPicking(false); setPicked(new Set()) } }, [active])
  useEffect(() => { if (sure) { const t = setTimeout(() => setSure(false), 3000); return () => clearTimeout(t) } }, [sure])

  const cams = useMemo(() => {
    const n = new Map<string, number>()
    items?.forEach((i) => n.set(i.recipe.camera, (n.get(i.recipe.camera) ?? 0) + 1))
    return [...n].sort((a, b) => b[1] - a[1]).map(([id]) => ({ id: `cam:${id}`, name: items!.find((i) => i.recipe.camera === id)!.recipe.profile?.name ?? cameraById(id).name }))
  }, [items])
  const list = useMemo(() => (items ?? []).filter((i) => filter === 'all' ? true : filter === 'fav' ? i.favorite : filter === 'photo' || filter === 'video' ? i.kind === filter : i.recipe.camera === filter.slice(4)), [items, filter])
  useEffect(() => { if (filter.startsWith('cam:') && items && !cams.some((c) => c.id === filter)) setFilter('all') }, [cams, filter, items])
  const days = useMemo(() => {
    const m = new Map<string, Item[]>()
    for (const i of list) { const k = new Date(i.takenAt).toDateString(); const a = m.get(k); if (a) a.push(i); else m.set(k, [i]) }
    return [...m.values()]
  }, [list])

  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(() => innerWidth)
  useEffect(() => {
    if (!active || !box.current) return
    const o = new ResizeObserver(() => { if (box.current?.clientWidth) setWidth(box.current.clientWidth) })
    o.observe(box.current)
    return () => o.disconnect()
  }, [active, !items?.length])
  const target = width < 600 ? 172 : 210

  const tap = useCallback((i: Item) => {
    if (!picking) return setOpen(i.id)
    setPicked((p) => { const n = new Set(p); if (!n.delete(i.id)) n.add(i.id); return n })
  }, [picking])
  const chosen = list.filter((i) => picked.has(i.id))
  const editable = chosen.filter((i) => i.kind === 'photo')
  const stop = () => { setPicking(false); setPicked(new Set()); setSure(false) }

  if (items && !items.length) return (
    <section className="screen" hidden={!active} aria-label="Gallery">
      <div className="empty">
        <CameraArt camera={cameraById(loaded)} />
        <h2>No pictures yet</h2>
        <p>What you shoot lands here. You can also develop photos and videos you already have.</p>
        <button className="btn main" onClick={() => useApp.getState().go('camera')}>Take a picture</button>
        <ImportButton label="Import from Photos" className="btn" onDone={openOne} />
      </div>
      <Home at="gallery" />
    </section>
  )
  return (
    <section className="screen" hidden={!active} aria-label="Gallery">
      <div className="head">
        <h1>{picking ? (picked.size ? `${picked.size} selected` : 'Select pictures') : 'Gallery'}</h1>
        {picking ? (<>
          <button className="link" onClick={() => setPicked(picked.size === list.length ? new Set() : new Set(list.map((i) => i.id)))}>{picked.size === list.length ? 'None' : 'All'}</button>
          <button className="icon" aria-label="Stop selecting" onClick={stop}><X size={22} /></button>
        </>) : (<>
          <ImportButton className="link" onDone={openOne} />
          <button className="link" onClick={() => setPicking(true)}>Select</button>
          <button className="icon" aria-label="Settings" onClick={() => useApp.getState().open({ kind: 'settings' })}><Settings size={21} /></button>
        </>)}
      </div>
      <Chips label="Show" value={filter} onChange={setFilter} options={[{ id: 'all', name: 'All' }, { id: 'fav', name: 'Favourites' }, { id: 'photo', name: 'Photos' }, { id: 'video', name: 'Videos' }, ...cams]} />
      <div className="scroll" ref={box}>
        {days.map((d) => (
          <section key={d[0].takenAt} className="daybox">
            <div className="day"><h2>{dayName(d[0].takenAt)}</h2></div>
            {justify(d, ratioOf, width, target, 2).map((r) => <div key={r.items[0].id} className="line">{r.items.map((i, k) => <Cell key={i.id} item={i} w={r.widths[k]} h={r.height} picking={picking} on={picked.has(i.id)} onTap={tap} />)}</div>)}
          </section>))}
        {items && !list.length && <div className="empty" style={{ height: 'auto', paddingTop: 80 }}><h2>Nothing here yet</h2><p>{filter === 'fav' ? 'Tap the heart on a picture to keep it here.' : 'Pictures that match will show up here.'}</p></div>}
        {!!list.length && used && (
          <button className="keep" onClick={() => useApp.getState().open({ kind: 'settings' })}>
            <span className="num">{bytes(used.used)} kept in this browser.</span> Export anything you want to be sure of. This is not a backup.
          </button>)}
      </div>
      {picking && (
        <div className="bar" role="toolbar" aria-label="Selected pictures" inert={!picked.size || ex.working}>
          <button onClick={() => ex.run(chosen)}><Share size={22} />Export</button>
          <button onClick={async () => { const on = chosen.some((i) => !i.favorite); await setFavorite([...picked], on); stop() }}><Heart size={22} />{chosen.length && chosen.every((i) => i.favorite) ? 'Unfavourite' : 'Favourite'}</button>
          <button disabled={!editable.length} onClick={() => { useApp.getState().edit(editable[0].id, editable.map((i) => i.id)); stop() }}><Layers size={22} />Edit together</button>
          <button className={sure ? 'danger' : ''} onClick={async () => { if (!sure) return setSure(true); try { const n = chosen.length; await deleteItems(chosen.map((i) => i.id)); stop(); say(n > 1 ? `Deleted ${n} pictures.` : 'Deleted.') } catch (e) { fail(e) } }}><Trash2 size={21} />{sure ? 'Tap to confirm' : 'Delete'}</button>
        </div>)}
      {!picking && <Home at="gallery" />}
      {ex.ui}
      {open && active && <Viewer list={list} id={open} onMove={setOpen} onClose={() => setOpen(null)} />}
    </section>
  )
}

/** Screen-sized developed picture. The thumbnail stands in until it is ready. */
function usePicture(item: Item | undefined, original: boolean) {
  const [blob, setBlob] = useState<Blob | null>(null)
  useEffect(() => {
    setBlob(null)
    if (!item || item.kind !== 'photo') return
    let live = true
    if (original) { getBlob(item.orig).then((b) => live && setBlob(b), fail); return () => { live = false } }
    thumbFor(item).then((b) => live && setBlob((x) => x ?? b), () => {})
    enqueue(async () => {
      if (!live) return
      const pic = await loadPic(item, 2400)
      try {
        const b = await toBlob(developNow(pic, item.recipe, { maxSide: Math.min(Math.round(Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio, 3)), 2400) }), 'image/jpeg', 0.92)
        if (live) setBlob(b)
      } finally { freePic(pic) }
    }).catch((e) => live && fail(e))
    return () => { live = false }
  }, [item?.id, item?.rev, original]) // eslint-disable-line
  return useBlobUrl(blob)
}

/** Plays a clip. Imported clips run through the engine live, so what you see is what an export contains. */
function Clip({ item, original }: { item: Item; original: boolean }) {
  const [blob, setBlob] = useState<Blob | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const live = needsDeveloping(item) && !original
  useEffect(() => {
    if (!live) { let on = true; getBlob(item.orig).then((b) => on && setBlob(b), fail); return () => { on = false } }
    let gone = false
    let end: (() => void) | undefined
    void (async () => {
      const v = await openVideo(await getBlob(item.orig))
      if (gone) return v.close()
      v.video.loop = true
      const vf = new Viewfinder(canvas.current!, v.video, item.recipe)
      vf.screenShort = Math.min(innerWidth, innerHeight) * Math.min(devicePixelRatio, 2.5)
      end = () => { vf.dispose(); v.close() }
      await v.video.play().catch(() => {})
      vf.start()
    })().catch((e) => { if (!gone) fail(e) })
    return () => { gone = true; end?.() }
  }, [item.id, item.rev, live]) // eslint-disable-line
  const url = useBlobUrl(live ? null : blob)
  if (live) return <canvas ref={canvas} aria-label="Video" />
  return url ? <video key={url} src={url} controls playsInline autoPlay loop={item.mode === 'wiggle'} muted={item.mode === 'wiggle'} /> : <div className="spin" />
}

/** The neighbour's thumbnail, waiting just off screen while you swipe. */
function Peek({ item, side }: { item?: Item; side: 'prev' | 'next' }) {
  const [blob, setBlob] = useState<Blob | null>(null)
  useEffect(() => { let on = true; setBlob(null); if (item) thumbFor(item).then((b) => on && setBlob(b), () => {}); return () => { on = false } }, [item?.id, item?.rev]) // eslint-disable-line
  const url = useBlobUrl(blob)
  return item && url ? <div className={`slot ${side}`}><img src={url} alt="" draggable={false} style={{ '--a': ratioOf(item) } as React.CSSProperties} /></div> : null
}

function Viewer({ list, id, onMove, onClose }: { list: Item[]; id: string; onMove: (id: string) => void; onClose: () => void }) {
  const at = list.findIndex((i) => i.id === id)
  const item = list[at] as Item | undefined
  const [original, setOriginal] = useState(false)
  const [sure, setSure] = useState(false)
  const [z, setZ] = useState({ k: 1, x: 0, y: 0 })
  const [pull, setPull] = useState(0)
  const [glide, setGlide] = useState(false)
  const [bare, setBare] = useState(false)
  const tapped = useRef(0)
  const ex = useExport()
  const url = usePicture(item, original)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => { setOriginal(false); setSure(false); setZ({ k: 1, x: 0, y: 0 }); setPull(0) }, [id])
  useEffect(() => { if (!item) onClose() }, [item]) // eslint-disable-line
  useEffect(() => { root.current?.focus({ preventScroll: true }) }, [])
  const move = (d: number) => {
    const n = list[at + d]
    if (!n) return setPull(0)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return onMove(n.id)
    setGlide(true)
    setPull(-d * (innerWidth + 14))
    setTimeout(() => { setGlide(false); setPull(0); onMove(n.id) }, 210)
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowLeft') move(-1); if (e.key === 'ArrowRight') move(1) }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  })

  const pts = useRef(new Map<number, { x: number; y: number }>())
  const g = useRef({ d: 0, k: 1, x: 0, y: 0, cx: 0, cy: 0, many: false })
  const last = useRef(0)
  const begin = () => { const p = [...pts.current.values()]; g.current = { d: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0, k: z.k, x: z.x, y: z.y, cx: p.reduce((s, q) => s + q.x, 0) / p.length, cy: p.reduce((s, q) => s + q.y, 0) / p.length, many: g.current.many || p.length > 1 } }
  const gestures = {
    onPointerDown: (e: React.PointerEvent) => {
      if ((e.target as Element).closest('video,button')) return
      e.currentTarget.setPointerCapture(e.pointerId)
      if (!pts.current.size) g.current.many = false
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      begin()
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!pts.current.has(e.pointerId)) return
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const p = [...pts.current.values()], s = g.current
      const cx = p.reduce((a, q) => a + q.x, 0) / p.length, cy = p.reduce((a, q) => a + q.y, 0) / p.length
      if (p.length > 1 || z.k > 1) setZ({ k: p.length > 1 && s.d ? Math.min(Math.max((s.k * Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)) / s.d, 1), 6) : z.k, x: s.x + cx - s.cx, y: s.y + cy - s.cy })
      else setPull(cx - s.cx)
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (!pts.current.delete(e.pointerId)) return
      if (pts.current.size) return begin()
      const s = g.current
      const dx = e.clientX - s.cx, dy = e.clientY - s.cy
      const settle = () => { setGlide(true); setPull(0); setTimeout(() => setGlide(false), 210) }
      if (z.k <= 1.02) setZ({ k: 1, x: 0, y: 0 })
      if (s.many) return setPull(0)
      if (Math.hypot(dx, dy) < 8) {
        setPull(0)
        clearTimeout(tapped.current)
        if (e.timeStamp - last.current >= 320) tapped.current = window.setTimeout(() => setBare((b) => !b), 230)
        else if (item?.kind === 'photo') setZ(z.k > 1 ? { k: 1, x: 0, y: 0 } : { k: 2.5, x: (innerWidth / 2 - e.clientX) * 1.5, y: (innerHeight / 2 - e.clientY) * 1.5 })
        last.current = e.timeStamp
      } else if (z.k <= 1.02) {
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1)
        else if (dy > 90) onClose()
        else settle()
      }
    },
    onPointerCancel: (e: React.PointerEvent) => { pts.current.delete(e.pointerId); setPull(0) },
  }
  if (!item) return null
  const editable = item.kind === 'photo' || !item.baked || !!item.frames
  const hasOriginal = item.kind === 'photo' || needsDeveloping(item)
  return (
    <div className={`viewer ${bare ? 'bare' : ''}`} ref={root} tabIndex={-1} style={{ outline: 0 }} role="dialog" aria-modal="true" aria-label="Picture">
      <div className="studio-top chrome" inert={bare}>
        <button className="icon" aria-label="Back to gallery" onClick={onClose}><ChevronLeft size={26} /></button>
        <div className="grow" style={{ textAlign: 'center' }}><div className="name" style={{ lineHeight: '20px' }}>{cameraFor(item.recipe).name}</div><div className="dim" style={{ fontSize: 12, lineHeight: '15px' }}>{new Date(item.takenAt).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</div></div>
        {hasOriginal ? <button className={`icon ${original ? 'on' : ''}`} aria-label="Show the original" aria-pressed={original} onClick={() => setOriginal(!original)}><Compare /></button> : <span style={{ width: 44 }} />}
      </div>
      <div className="table" {...gestures}>
        <div className="track" style={{ transform: `translateX(${pull}px)`, transition: glide ? 'transform 0.21s var(--ease)' : undefined }}>
          <Peek item={list[at - 1]} side="prev" />
          <div className="slot">
            {item.kind === 'photo'
              ? (url ? <img src={url} alt={original ? 'Original picture' : 'Developed picture'} draggable={false} style={{ '--a': original ? item.w / item.h : ratioOf(item), transform: `translate(${z.x}px, ${z.y}px) scale(${z.k})` } as React.CSSProperties} /> : <div className="spin" />)
              : <Clip key={`${item.id}${item.rev}`} item={item} original={original} />}
          </div>
          <Peek item={list[at + 1]} side="next" />
        </div>
      </div>
      <div className="bar chrome" role="toolbar" aria-label="Picture actions" inert={bare}>
        <button disabled={ex.working} onClick={() => ex.run([item])}><Share size={22} />{ex.working ? 'Developing' : 'Save'}</button>
        <button aria-pressed={!!item.favorite} onClick={() => setFavorite([item.id], !item.favorite)}><Heart size={22} fill={item.favorite ? 'currentColor' : 'none'} />Favourite</button>
        {editable && <button onClick={() => useApp.getState().edit(item.id)}><SlidersHorizontal size={22} />Edit</button>}
        {hasOriginal && <button disabled={ex.working} onClick={() => ex.run([item], true)}><ImageIcon size={22} />Original</button>}
        <button className={sure ? 'danger' : ''} onClick={async () => { if (!sure) { setSure(true); setTimeout(() => setSure(false), 3000); return } try { const n = list[at + 1] ?? list[at - 1]; await deleteItems([item.id]); if (n) onMove(n.id); else onClose() } catch (e) { fail(e) } }}><Trash2 size={22} />{sure ? 'Confirm' : 'Delete'}</button>
      </div>
      {ex.ui}
    </div>
  )
}
