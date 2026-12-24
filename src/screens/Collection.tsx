import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeftRight, Copy, Heart, Pencil, Plus, Search, Share, Trash2 } from 'lucide-react'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { FAMILIES, LIBRARY } from '../cameras'
import { cameraById, forgetCamera, PLAIN } from '../cameras/registry'
import { exportCamera, importCameraFile } from '../cameras/exchange'
import { db } from '../db/db'
import { filmCurve } from '../engine/color'
import type { CameraProfile } from '../engine/types'
import { shareFiles } from '../media/share'
import { fail, say, useApp } from '../state/app'
import { useSettings } from '../state/settings'
import { CameraArt } from '../ui/CameraArt'
import { Sheet, useSeen } from '../ui/kit'
import { renderSample, SCENES, sceneFor, setOwnSample, useSample } from '../ui/samples'

export const Unit = memo(function Unit({ c, fav, current }: { c: CameraProfile; fav: boolean; current: boolean }) {
  const [ref, seen] = useSeen<HTMLButtonElement>('250px')
  const url = useSample(c, sceneFor(c), 320, '4:3', seen)
  return (
    <button ref={ref} className="unit" onClick={() => useApp.getState().open({ kind: 'camera', id: c.id })} aria-label={`${c.name}${fav ? ', favourite' : ''}${current ? ', loaded' : ''}`}>
      <div className="stand">{seen && <CameraArt body={c.body} />}</div>
      <div className="ledge" />
      <div className="under">
        {url ? <img className="print" src={url} alt="" loading="lazy" /> : <div className="print" />}
        <span className="name">{current && <i className="wax-dot" />}<span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>{fav && <Heart size={12} fill="var(--wax)" color="var(--wax)" />}</span>
      </div>
    </button>
  )
})

const Shelf = ({ title, blurb, cams, favs, current }: { title: string; blurb: string; cams: CameraProfile[]; favs: string[]; current: string }) => (
  <section className="fam">
    <header><h2>{title}</h2><p className="small dim">{blurb}</p></header>
    <div className="shelf">{cams.map((c) => <Unit key={c.id} c={c} fav={favs.includes(c.id)} current={c.id === current} />)}</div>
  </section>
)

export function CollectionScreen({ active }: { active: boolean }) {
  const { favorites, camera } = useSettings()
  const [q, setQ] = useState('')
  const own = useLiveQuery(() => db.cameras.orderBy('createdAt').reverse().toArray(), []) ?? []
  const file = useRef<HTMLInputElement>(null)
  const [mounted, setMounted] = useState(active)
  useEffect(() => { if (active) setMounted(true) }, [active])
  const fam = useMemo(() => FAMILIES.map((f) => ({ ...f, cams: LIBRARY.filter((c) => c.family === f.id) })), [])
  const hits = useMemo(() => {
    const w = q.trim().toLowerCase()
    if (!w) return null
    return [...own, ...LIBRARY].filter((c) => `${c.name} ${c.inspired} ${c.note} ${FAMILIES.find((f) => f.id === c.family)?.name ?? 'yours'}`.toLowerCase().includes(w))
  }, [q, own])
  if (!mounted) return null
  const favCams = favorites.map(cameraById).filter((c, i) => c.id === favorites[i])
  return (
    <section className="screen" hidden={!active} aria-label="Camera collection">
      <div className="head"><h1>Collection</h1>
        <button className="btn slim" onClick={() => useApp.getState().open({ kind: 'creator' })}><Plus size={17} />Make one</button>
      </div>
      <label className="search"><Search size={18} color="var(--faint)" /><input type="search" placeholder="Portra, VHS, night…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search cameras" enterKeyHint="search" /></label>
      <div className="scroll">
        {hits ? (hits.length
          ? <div className="shelf" style={{ flexWrap: 'wrap', rowGap: 18, paddingTop: 8 }}>{hits.map((c) => <Unit key={c.id} c={c} fav={favorites.includes(c.id)} current={c.id === camera} />)}</div>
          : <div className="empty"><h2>No camera matches “{q}”</h2><p>Try a film name, a decade or a kind of light.</p></div>)
          : (<>
            {favCams.length > 0 && <Shelf title="Favourites" blurb="These fill the strip under the viewfinder" cams={favCams} favs={favorites} current={camera} />}
            {own.length > 0 && <Shelf title="Yours" blurb="Cameras you made or imported" cams={own} favs={favorites} current={camera} />}
            {fam.map((f) => <Shelf key={f.id} title={f.name} blurb={f.blurb} cams={f.cams} favs={favorites} current={camera} />)}
            <div className="pad" style={{ padding: '22px 20px 30px' }}>
              <button className="btn" style={{ width: '100%' }} onClick={() => file.current?.click()}>Import a camera file</button>
            </div>
          </>)}
      </div>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (!f) return
        try { const c = await importCameraFile(await f.text()); say(`Added ${c.name}.`); useApp.getState().open({ kind: 'camera', id: c.id }) } catch (x) { fail(x) }
      }} />
    </section>
  )
}

/** The film's real response curves, drawn from the same numbers the renderer uses. */
function Datasheet({ c }: { c: CameraProfile }) {
  const lines = useMemo(() => {
    const con = [c.color.contrast ?? 1].flat()
    const sh = c.color.shift ?? [0, 0, 0]
    return [0, 1, 2].map((k) => {
      const f = filmCurve(con[k] ?? con[0], c.color.toe ?? 1.8, c.color.shoulder ?? 2)
      const lo = c.color.black?.[k] ?? 0, hi = c.color.white?.[k] ?? 1
      return Array.from({ length: 41 }, (_, i) => { const s = -6 + i * 0.25; return `${(i / 40) * 100},${100 - (lo + (hi - lo) * f(s + sh[k])) * 100}` }).join(' ')
    })
  }, [c])
  const word = (v: number, t: [number, string][]) => t.find(([m]) => v <= m)?.[1] ?? t[t.length - 1][1]
  const g = c.grain
  return (
    <div className="datasheet">
      <svg viewBox="-2 -2 104 104" role="img" aria-label={`Response curves for ${c.name}`}>
        <path d="M0 0V100H100" fill="none" stroke="var(--faint)" strokeWidth=".8" />
        {[25, 50, 75].map((v) => <path key={v} d={`M0 ${v}H100M${v} 0V100`} stroke="var(--line)" strokeWidth=".5" />)}
        {(c.color.mono ? [lines[0]] : lines).map((p, i) => <polyline key={i} points={p} fill="none" stroke={c.color.mono ? 'var(--bone)' : ['#ef6a55', '#7cc07a', '#6f9fe8'][i]} strokeWidth="1.9" strokeLinejoin="round" style={{ mixBlendMode: 'screen' }} />)}
      </svg>
      <dl className="facts">
        <div><dt>Grain</dt><dd>{g.amount < 0.02 ? 'None' : `${word(g.amount, [[0.15, 'Very fine'], [0.3, 'Fine'], [0.48, 'Visible'], [9, 'Heavy']])}${g.size > 1.45 ? ', coarse' : ''}`}</dd></div>
        <div><dt>Contrast</dt><dd>{word([c.color.contrast ?? 1].flat().reduce((a, b) => a + b, 0) / [c.color.contrast ?? 1].flat().length, [[0.88, 'Low'], [1.08, 'Medium'], [1.26, 'High'], [9, 'Very high']])}</dd></div>
        <div><dt>Halation</dt><dd>{word(c.fx?.halation ?? 0, [[0.05, 'None'], [0.2, 'Slight'], [0.5, 'Glowing'], [9, 'Strong']])}</dd></div>
        <div><dt>Corners</dt><dd>{word(c.optics?.vignette ?? 0, [[0.09, 'Even'], [0.25, 'Slight shade'], [0.5, 'Dark'], [9, 'Very dark']])}</dd></div>
        {c.fps && <div><dt>Video</dt><dd>{c.fps} frames a second</dd></div>}
      </dl>
    </div>
  )
}

/** Drag to wipe between the source and the developed picture. */
export function Wipe({ before, after, aspect = '4/3' }: { before?: string; after?: string; aspect?: string }) {
  const [x, setX] = useState(0.5)
  const move = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); setX(Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1)) }
  return (
    <div className="wipe" style={{ aspectRatio: aspect }} role="slider" tabIndex={0} aria-label="Compare before and after" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(x * 100)}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e) }} onPointerMove={(e) => { if (e.buttons || e.pointerType === 'touch') move(e) }}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft') setX((v) => Math.max(v - 0.05, 0)); if (e.key === 'ArrowRight') setX((v) => Math.min(v + 0.05, 1)) }}>
      {before && <img src={before} alt="Before" />}
      {after && <div className="after" style={{ clipPath: `inset(0 0 0 ${x * 100}%)` }}><img src={after} alt="After" /></div>}
      {after && <div className="bar" style={{ left: `${x * 100}%`, display: 'block', border: 0, padding: 0 }} />}
    </div>
  )
}

export function CameraSheet({ id, open }: { id: string; open: boolean }) {
  const close = () => useApp.getState().open(null)
  const { favorites, toggleFavorite, pickCamera } = useSettings()
  useApp((s) => s.camerasRev)
  const c = cameraById(id)
  const [scene, setScene] = useState(sceneFor(c))
  const [own, setOwn] = useState<string | null>(null)
  const [sure, setSure] = useState(false)
  useEffect(() => { setScene(own ?? sceneFor(cameraById(id))); setSure(false) }, [id]) // eslint-disable-line
  const after = useSample(c, scene, 1000, '4:3', open)
  const plain = usePlain(scene, open)
  const pick = useRef<HTMLInputElement>(null)
  const fav = favorites.includes(c.id)
  const editing = useApp((s) => s.editing)
  return (
    <Sheet open={open} onClose={close} tall title="">
      <div className="hero"><CameraArt body={c.body} title={`${c.name} camera`} /></div>
      <div className="scroll">
        <div className="pad" style={{ display: 'grid', gap: 18, paddingTop: 16, paddingBottom: 24 }}>
          <div>
            <div className="row"><h2 className="name grow" style={{ fontSize: 30, lineHeight: 1.15 }}>{c.name}</h2>
              <button className="icon" aria-label={fav ? 'Remove from favourites' : 'Add to favourites'} aria-pressed={fav} onClick={() => toggleFavorite(c.id)}><Heart size={24} fill={fav ? 'currentColor' : 'none'} /></button></div>
            <p className="dim" style={{ marginTop: 2 }}>{c.custom ? c.inspired : `Inspired by ${c.inspired}`}</p>
            <p style={{ marginTop: 10, maxWidth: '46ch' }}>{c.note}</p>
          </div>
          <button className="btn main" onClick={() => { pickCamera(c.id); useApp.getState().go('camera') }}>Load this camera</button>
          <div>
            <Wipe before={plain} after={after} />
            <div className="scenes" role="group" aria-label="Sample pictures">
              {SCENES.slice(0, 5).map((s) => <button key={s.id} aria-label={s.name} aria-pressed={scene === s.id} onClick={() => setScene(s.id)}><img src={`/samples/${s.id}.jpg`} alt="" /></button>)}
              <button aria-pressed={!!own && scene === own} onClick={() => (own && scene !== own ? setScene(own) : pick.current?.click())}>Your photo</button>
            </div>
          </div>
          <Datasheet c={c} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {c.custom && <button className="btn" onClick={() => useApp.getState().open({ kind: 'creator', id: c.id })}><Pencil size={17} />Edit</button>}
            <button className="btn" onClick={() => useApp.getState().open({ kind: 'creator', from: c.id })}><Copy size={17} />{c.custom ? 'Duplicate' : 'Modify a copy'}</button>
            {editing && <button className="btn" onClick={() => useApp.getState().edit(editing)}><ArrowLeftRight size={17} />Back to edit</button>}
            <button className="btn" onClick={async () => { try { if ((await shareFiles([exportCamera(c)])) === 'downloaded') say('Camera file downloaded.') } catch (e) { fail(e) } }}><Share size={17} />Send file</button>
            {c.custom && <button className="btn danger" onClick={async () => {
              if (!sure) return setSure(true)
              await db.cameras.delete(c.id)
              forgetCamera(c.id)
              if (fav) toggleFavorite(c.id)
              if (useSettings.getState().camera === c.id) pickCamera('porto400')
              useApp.setState((s) => ({ camerasRev: s.camerasRev + 1, sheet: null }))
              say(`Deleted ${c.name}. Pictures made with it keep their look.`)
            }}><Trash2 size={17} />{sure ? 'Tap to confirm' : 'Delete'}</button>}
          </div>
        </div>
      </div>
      <input ref={pick} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { const k = await setOwnSample(f); setOwn(k); setScene(k) } catch (x) { fail(x) } }} />
    </Sheet>
  )
}

/** Source picture at the same crop as the sample, without any film. */
function usePlain(scene: string, on: boolean) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!on) return
    let live = true
    renderSample(PLAIN, scene, 1000, '4:3', { intensity: 0 }).then((u) => live && setUrl(u), () => {})
    return () => { live = false }
  }, [scene, on])
  return url
}
