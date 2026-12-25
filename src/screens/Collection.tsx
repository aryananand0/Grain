import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeftRight, ChevronDown, Copy, Heart, Pencil, Plus, Search, Share, Trash2, X } from 'lucide-react'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { BEST, FAMILIES, LIBRARY } from '../cameras'
import { cameraById, forgetCamera, PLAIN, withFilm } from '../cameras/registry'
import { exportCamera, importCameraFile } from '../cameras/exchange'
import { db } from '../db/db'
import { filmCurve } from '../engine/color'
import type { CameraProfile } from '../engine/types'
import { shareFiles } from '../media/share'
import { fail, say, useApp } from '../state/app'
import { useSettings } from '../state/settings'
import { CameraArt } from '../ui/CameraArt'
import { FilmPicker } from '../ui/Films'
import { Home } from '../ui/Home'
import { Chips, Sheet, useSeen } from '../ui/kit'
import { renderSample, SCENES, sceneFor, setOwnSample, useSample } from '../ui/samples'

const show = (id: string) => useApp.getState().open({ kind: 'camera', id })

/** A camera standing in front of a picture it took. */
export const Tile = memo(function Tile({ c, fav, current, scene }: { c: CameraProfile; fav: boolean; current: boolean; scene: string | null }) {
  const [ref, seen] = useSeen<HTMLButtonElement>('500px')
  const film = useSettings((s) => s.setup[c.id]?.film)
  const url = useSample(withFilm(c, film), scene ?? sceneFor(c), 560, '4:5', seen)
  return (
    <button ref={ref} className="tile" onClick={() => show(c.id)} aria-label={`${c.name}${fav ? ', favourite' : ''}${current ? ', loaded' : ''}`}>
      {url ? <img className="photo" src={url} alt="" decoding="async" /> : <div className="photo" />}
      {seen ? <CameraArt camera={c} /> : <span className="art" style={{ display: 'block' }} />}
      <div className="name"><span>{c.name}</span>{fav && <Heart size={13} fill="currentColor" />}{current && <span className="in">Loaded</span>}</div>
      <p>{c.note}</p>
    </button>
  )
})

/** The last place in the featured grid: a glimpse of what waits behind More. */
const GLIMPSE = ['snorkel', 'fold70', 'reel16', 'plastic'].map(cameraById)
function MoreTile({ onClick }: { onClick: () => void }) {
  return (
    <button className="more-tile" aria-label="More cameras" onClick={onClick}>
      <span className="photo" aria-hidden="true">{GLIMPSE.map((c) => <CameraArt key={c.id} camera={c} />)}</span>
      <span className="name">More cameras</span>
      <p>{LIBRARY.length - BEST.length} others, sorted by film, era and mood.</p>
    </button>
  )
}

function Tiles({ cams, scene, more }: { cams: CameraProfile[]; scene: string | null; more?: () => void }) {
  const favs = useSettings((s) => s.favorites)
  const current = useSettings((s) => s.camera)
  return <div className="tiles">{cams.map((c) => <Tile key={c.id} c={c} fav={favs.includes(c.id)} current={c.id === current} scene={scene} />)}{more && <MoreTile onClick={more} />}</div>
}

export function CollectionScreen({ active }: { active: boolean }) {
  const favorites = useSettings((s) => s.favorites)
  const recent = useSettings((s) => s.recent)
  const [q, setQ] = useState('')
  const [searching, setSearching] = useState(false)
  const fam = useApp((s) => s.shelf)
  const setFam = (shelf: string) => useApp.setState({ shelf })
  const [scene, setScene] = useState<string | null>(null)
  const [own, setOwn] = useState<string | null>(null)
  const made = useLiveQuery(() => db.cameras.orderBy('createdAt').reverse().toArray(), []) ?? []
  const file = useRef<HTMLInputElement>(null)
  const photo = useRef<HTMLInputElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(active)
  useEffect(() => { if (active) setMounted(true) }, [active])
  useEffect(() => { top.current?.scrollTo({ top: 0 }) }, [fam])
  const hits = useMemo(() => {
    const w = q.trim().toLowerCase()
    if (!w) return null
    return [...made, ...LIBRARY].filter((c) => `${c.name} ${c.inspired} ${c.finds ?? ''} ${c.films?.map((f) => f.name).join(' ') ?? ''} ${c.note} ${FAMILIES.find((f) => f.id === c.family)?.name ?? 'yours'}`.toLowerCase().includes(w))
  }, [q, made])
  if (!mounted) return null
  const known = (l: string[]) => l.map(cameraById).filter((c, i) => c.id === l[i])
  const favs = known(favorites), mine = favs.filter((c) => !BEST.includes(c) && !c.custom), late = known(recent).slice(0, 8)
  const section = (id: string, title: string, blurb: string, cams: CameraProfile[], more?: () => void) => (
    <section key={id} className="fam"><header><h2>{title}</h2><p className="small dim">{blurb}</p></header><Tiles cams={cams} scene={scene} more={more} /></section>
  )
  return (
    <section className="screen" hidden={!active} aria-label="Camera collection">
      <div className="head"><h1>Cameras</h1>
        <button className="icon" aria-label={searching ? 'Close search' : 'Search'} onClick={() => { setSearching(!searching); setQ('') }}>{searching ? <X size={22} /> : <Search size={21} />}</button>
        <button className="icon" aria-label="Make a camera" onClick={() => useApp.getState().open({ kind: 'creator' })}><Plus size={23} /></button>
      </div>
      {searching
        ? <label className="search"><Search size={18} /><input type="search" autoFocus placeholder="Portra, VHS, night…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search cameras" enterKeyHint="search" /></label>
        : fam !== 'best' && <Chips label="Kind of camera" value={fam} onChange={setFam} options={[{ id: 'best', name: 'Best' }, { id: 'all', name: 'All' }, { id: 'favs', name: 'Favourites' }, ...(made.length ? [{ id: 'made', name: 'Yours' }] : []), ...FAMILIES.map((f) => ({ id: f.id as string, name: f.name }))]} />}
      <div className="scroll" ref={top}>
        {hits ? (hits.length
          ? <div className="fam"><Tiles cams={hits} scene={scene} /></div>
          : <div className="empty"><h2>No camera matches “{q}”</h2><p>Try a film name, a decade or a kind of light.</p></div>)
          : (<>
            {fam === 'all' && late.length > 1 && (
              <section className="recent" aria-label="Recently used"><div className="shelf plain">{late.map((c) => <button key={c.id} aria-label={`${c.name}, recently used`} onClick={() => show(c.id)}><CameraArt camera={c} /><span>{c.name}</span></button>)}</div></section>)}
            <div className="scenes" role="group" aria-label="Picture shown on every camera">
              <button className="word" aria-pressed={!scene} onClick={() => setScene(null)}>Mixed</button>
              {SCENES.map((x) => <button key={x.id} aria-label={x.name} aria-pressed={scene === x.id} onClick={() => setScene(x.id)}><img src={`/samples/${x.id}.jpg`} alt="" loading="lazy" decoding="async" /></button>)}
              <button className="word" aria-pressed={!!own && scene === own} onClick={() => (own && scene !== own ? setScene(own) : photo.current?.click())}>Your photo</button>
            </div>
            {fam === 'best' && (<>
              {section('best', 'Best cameras', 'One for every kind of picture', BEST, () => setFam('all'))}
              {mine.length > 0 && section('mine', 'Your favourites', 'Cameras you gave a heart', mine)}
              {made.length > 0 && section('made', 'Yours', 'Cameras you made or imported', made)}
            </>)}
            {fam === 'favs' && (favs.length ? <div className="fam"><Tiles cams={favs} scene={scene} /></div> : <div className="empty" style={{ height: 'auto', paddingTop: 60 }}><h2>No favourites yet</h2><p>Tap the heart on a camera and it will wait here, and beside the shutter.</p></div>)}
            {(fam === 'made' || (fam === 'all' && made.length > 0)) && section('made', 'Yours', 'Cameras you made or imported', made)}
            {FAMILIES.filter((f) => fam === 'all' || fam === f.id).map((f) => section(f.id, f.name, f.blurb, LIBRARY.filter((c) => c.family === f.id)))}
            {fam !== 'best' && <div className="pad" style={{ padding: '18px 16px 30px' }}><button className="btn" style={{ width: '100%' }} onClick={() => file.current?.click()}>Import a camera file</button></div>}
          </>)}
      </div>
      <Home at="collection" />
      <input ref={photo} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { const k = await setOwnSample(f); setOwn(k); setScene(k) } catch (x) { fail(x) } }} />
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (!f) return
        try { const c = await importCameraFile(await f.text()); say(`Added ${c.name}.`); show(c.id) } catch (x) { fail(x) }
      }} />
    </section>
  )
}

/** The film's real response curves, drawn from the same numbers the renderer uses. */
function Curve({ c }: { c: CameraProfile }) {
  const lines = useMemo(() => {
    const con = [c.color.contrast ?? 1].flat()
    const sh = c.color.shift ?? [0, 0, 0]
    return [0, 1, 2].map((k) => {
      const f = filmCurve(con[k] ?? con[0], c.color.toe ?? 1.8, c.color.shoulder ?? 2)
      const lo = c.color.black?.[k] ?? 0, hi = c.color.white?.[k] ?? 1
      return Array.from({ length: 41 }, (_, i) => { const s = -6 + i * 0.25; return `${i * 4},${100 - (lo + (hi - lo) * f(s + sh[k])) * 100}` }).join(' ')
    })
  }, [c])
  return (
    <svg className="curve" viewBox="0 -2 162 104" role="img" aria-label={`Response curves for ${c.name}`}>
      <path d="M.4 0V99.6H160" fill="none" stroke="var(--faint)" strokeWidth=".7" />
      <path d="M40 0V100M80 0V100M120 0V100M0 50H160" stroke="var(--line)" strokeWidth=".5" />
      {(c.color.mono ? [lines[0]] : lines).map((p, i) => <polyline key={i} points={p} fill="none" stroke={c.color.mono ? 'var(--white)' : ['#ef5f50', '#6fc070', '#5f93ea'][i]} strokeWidth="1.5" strokeLinejoin="round" style={{ mixBlendMode: 'screen' }} />)}
    </svg>
  )
}

const Scale = ({ name, v, word }: { name: string; v: number; word: string }) => <div className="scale"><span className="dim">{name}</span><div className="track" role="img" aria-label={`${name}: ${word}`}><i style={{ left: `${Math.min(Math.max(v, 0), 1) * 100}%` }} /></div></div>

/** Five plain readings, taken from the numbers the renderer uses. */
function Character({ c }: { c: CameraProfile }) {
  const con = [c.color.contrast ?? 1].flat().reduce((a, b, _, l) => a + b / l.length, 0)
  const say5 = (v: number) => ['very low', 'low', 'medium', 'high', 'very high'][Math.min(Math.floor(Math.min(Math.max(v, 0), 0.999) * 5), 4)]
  const rows: [string, number][] = [
    ['Contrast', (con - 0.6) / 1.2],
    ...(c.color.mono ? [] : [['Colour', (c.color.sat ?? 1) / 1.7] as [string, number]]),
    ['Grain', c.grain.amount * Math.sqrt(c.grain.size) * 1.25],
    ['Glow', (c.fx?.halation ?? 0) * 0.6 + (c.fx?.bloom ?? 0) * 0.6 + (c.fx?.diffuse ?? 0) * 0.5],
    ['Softness', (c.optics?.soft ?? 0) * 0.8 + (c.optics?.softEdge ?? 0) * 0.4],
  ]
  return <div>{rows.map(([n, v]) => <Scale key={n} name={n} v={v} word={say5(v)} />)}</div>
}

/** Drag to wipe between the source and the developed picture. */
export function Wipe({ before, after, aspect = '4/5' }: { before?: string; after?: string; aspect?: string }) {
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

function Print({ c, scene }: { c: CameraProfile; scene: string }) {
  const url = useSample(c, scene, 480)
  return url ? <img src={url} alt="" decoding="async" /> : <span />
}

export function CameraSheet({ id, open }: { id: string; open: boolean }) {
  return <Sheet open={open} onClose={() => useApp.getState().open(null)} full label={cameraById(id).name}>{open && <CameraPage key={id} id={id} />}</Sheet>
}

function CameraPage({ id }: { id: string }) {
  const close = () => useApp.getState().open(null)
  const { favorites, toggleFavorite, pickCamera, camera } = useSettings()
  useApp((s) => s.camerasRev)
  const film = useSettings((s) => s.setup[id]?.film)
  const c = withFilm(cameraById(id), film)
  const setUp = useSettings((s) => s.setUp)
  const [scene, setScene] = useState(sceneFor(c))
  const [own, setOwn] = useState<string | null>(null)
  const [sure, setSure] = useState(false)
  const after = useSample(c, scene, 1200)
  const plain = usePlain(scene)
  const pick = useRef<HTMLInputElement>(null)
  const fav = favorites.includes(c.id)
  const editing = useApp((s) => s.editing)
  const rest = useMemo(() => SCENES.filter((s) => s.id !== sceneFor(c)).slice(0, 6), [c])
  return (<>
    <div className="scroll">
      <div className="hero">
        <div className="page-bar">
          <button className="icon" aria-label="Close" onClick={close}><ChevronDown size={26} /></button>
          <button className="icon" aria-label={fav ? 'Remove from favourites' : 'Add to favourites'} aria-pressed={fav} onClick={() => toggleFavorite(c.id)}><Heart size={23} fill={fav ? 'currentColor' : 'none'} /></button>
        </div>
        <CameraArt camera={c} alt={`${c.name} camera`} />
      </div>
      <div className="title">
        <h2>{c.name}</h2>
        <p className="dim" style={{ marginTop: 5 }}>{c.custom ? c.inspired : `Inspired by ${c.inspired}`}</p>
        <p style={{ marginTop: 12, maxWidth: '44ch', fontSize: 17, lineHeight: 1.45, textWrap: 'pretty' }}>{c.note}</p>
      </div>
      {c.films && !c.custom && <div style={{ paddingTop: 14 }}><FilmPicker camera={c} value={film} onPick={(f) => setUp(id, { film: f })} /></div>}
      <div style={{ paddingTop: 22 }}>
        <Wipe before={plain} after={after} />
        <div className="scenes" style={{ paddingTop: 8 }} role="group" aria-label="Sample pictures">
          {SCENES.map((s) => <button key={s.id} aria-label={s.name} aria-pressed={scene === s.id} onClick={() => setScene(s.id)}><img src={`/samples/${s.id}.jpg`} alt="" decoding="async" /></button>)}
          <button className="word" aria-pressed={!!own && scene === own} onClick={() => (own && scene !== own ? setScene(own) : pick.current?.click())}>Your photo</button>
        </div>
      </div>
      <div className="block" style={{ paddingTop: 14 }}><h3>Character</h3><Character c={c} /></div>
      <div className="block" style={{ paddingLeft: 0, paddingRight: 0 }}><h3 style={{ paddingLeft: 20 }}>In other light</h3><div className="contact">{rest.map((s) => <Print key={s.id} c={c} scene={s.id} />)}</div></div>
      <div className="block"><h3>How it answers light</h3><Curve c={c} /><p className="small dim" style={{ paddingTop: 8 }}>Shadows on the left, highlights on the right. {c.fps ? `Video runs at ${c.fps} frames a second.` : ''}</p></div>
      <div className="block list" style={{ paddingBottom: 26 }}>
        {editing && <button onClick={() => useApp.getState().edit(editing)}><ArrowLeftRight size={20} />Back to the picture you were editing</button>}
        {c.custom && <button onClick={() => useApp.getState().open({ kind: 'creator', id: c.id })}><Pencil size={20} />Edit</button>}
        <button onClick={() => useApp.getState().open({ kind: 'creator', from: c.id })}><Copy size={20} />{c.custom ? 'Duplicate' : 'Make your own version'}</button>
        <button onClick={async () => { try { if ((await shareFiles([exportCamera(c)])) === 'downloaded') say('Camera file downloaded.') } catch (e) { fail(e) } }}><Share size={20} />Send file</button>
        {c.custom && <button className="danger" onClick={async () => {
          if (!sure) return setSure(true)
          await db.cameras.delete(c.id)
          forgetCamera(c.id)
          if (fav) toggleFavorite(c.id)
          if (useSettings.getState().camera === c.id) pickCamera('porto400')
          useApp.setState((s) => ({ camerasRev: s.camerasRev + 1, sheet: null }))
          say(`Deleted ${c.name}. Pictures made with it keep their look.`)
        }}><Trash2 size={20} />{sure ? 'Tap to confirm' : 'Delete'}</button>}
      </div>
    </div>
    <div className="foot"><button className="btn main" onClick={() => { pickCamera(c.id); useApp.getState().go('camera') }}>{camera === c.id ? 'Shoot with this camera' : 'Load this camera'}</button></div>
    <input ref={pick} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { const k = await setOwnSample(f); setOwn(k); setScene(k) } catch (x) { fail(x) } }} />
  </>)
}

/** Source picture at the same crop as the sample, without any film. */
function usePlain(scene: string) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    let live = true
    renderSample(PLAIN, scene, 1200, '4:5', { intensity: 0 }).then((u) => live && u && setUrl(u), () => {})
    return () => { live = false }
  }, [scene])
  return url
}
