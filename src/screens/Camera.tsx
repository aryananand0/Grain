import { X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BEST } from '../cameras'
import { cameraById, prebake } from '../cameras/registry'
import { addItem } from '../db/db'
import { frameLayout } from '../engine/frames'
import { newSeed } from '../engine/rng'
import { camera, ISSUE_TEXT, type CameraState } from '../media/camera'
import { canRecord } from '../media/capabilities'
import { decode, release, toBlob } from '../media/decode'
import { CanvasRecorder } from '../media/recorder'
import { saveSheet, saveWiggle, shootBurst, shootDoubleFirst, shootDoubleSecond, shootSingle, shootWiggle, WIGGLE_FRAMES } from '../media/shoot'
import { Viewfinder, type LiveStats } from '../media/viewfinder'
import { fail, say, useApp } from '../state/app'
import { STAMPS } from '../engine/types'
import { CameraSetup } from '../ui/Films'
import { asSetUp, liveAspect, liveRecipe, PHOTO_ASPECTS, useSettings, type Grid, type ShootMode } from '../state/settings'
import { CameraArt } from '../ui/CameraArt'
import { GearPanel } from '../ui/GearPanel'
import { LastPicture } from '../ui/Home'
import { Contact, Filters, FlashOff, FlashOn, Flip, Light, More, Timer, Torch } from '../ui/icons'
import { Chips, clock, Dial, Setting, Sheet, Switch } from '../ui/kit'
import { FRAMES } from '../engine/frames'

export let liveStats: LiveStats | null = null

const MODES: { id: ShootMode; name: string }[] = [
  { id: 'video', name: 'Video' }, { id: 'photo', name: 'Photo' }, { id: 'double', name: 'Double' }, { id: 'half', name: 'Half' }, { id: 'action', name: 'Action' }, { id: 'booth', name: 'Booth' }, { id: 'wiggle', name: 'Wiggle' },
]
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

function Guides({ grid, win }: { grid: Grid; win: number[] }) {
  if (grid === 'off') return null
  const v = (x: number) => <line key={'v' + x} x1={x} x2={x} y1="0" y2="100" />
  const h = (y: number) => <line key={'h' + y} y1={y} y2={y} x1="0" x2="100" />
  const g = 100 / 1.618
  return (
    <svg className="guides" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ left: `${win[0] * 100}%`, top: `${win[1] * 100}%`, width: `${win[2] * 100}%`, height: `${win[3] * 100}%` }}>
      {grid === 'thirds' && [100 / 3, 200 / 3].map((x) => [v(x), h(x)])}
      {grid === 'golden' && [g, 100 - g].map((x) => [v(x), h(x)])}
      {grid === 'cross' && [v(50), h(50)]}
      {grid === 'square' && [25, 50, 75].map((x) => [v(x), h(x)])}
    </svg>
  )
}

function Level() {
  const [deg, setDeg] = useState<number | null>(null)
  useEffect(() => {
    const f = (e: DeviceOrientationEvent) => { if (e.gamma !== null && e.beta !== null) setDeg(Math.abs(e.beta) > 25 ? (Math.atan2(Math.sin((e.gamma * Math.PI) / 180), Math.sin((e.beta * Math.PI) / 180)) * 180) / Math.PI : null) }
    addEventListener('deviceorientation', f)
    return () => removeEventListener('deviceorientation', f)
  }, [])
  if (deg === null) return null
  const ok = Math.abs(deg) < 1
  return <div aria-hidden style={{ position: 'absolute', left: '32%', right: '32%', top: '50%', height: 1.5, borderRadius: 1, background: ok ? 'var(--base)' : '#fff', opacity: 0.85, transform: `rotate(${-deg}deg)`, pointerEvents: 'none' }} />
}

/** Cameras within reach: the best ones, led by your own favourites and the last one you fetched from More. The order holds still while you flick through it. */
function useReach() {
  const cam = useSettings((s) => s.camera)
  const favs = useSettings((s) => s.favorites)
  const recent = useSettings((s) => s.recent)
  const rev = useApp((s) => s.camerasRev)
  const ids = useMemo(() => {
    const known = (l: string[]) => l.filter((id) => cameraById(id).id === id)
    const best = BEST.map((c) => c.id)
    const mine = known(favs).filter((id) => !best.includes(id))
    const fetched = known([cam, ...recent]).find((id) => !best.includes(id) && !mine.includes(id))
    return [...(fetched ? [fetched] : []), ...mine, ...best]
  }, [favs, recent, cam, rev])
  useEffect(() => { prebake(ids.map((id) => asSetUp(cameraById(id)))) }, [ids])
  return ids
}

function Picker({ ids }: { ids: string[] }) {
  const cam = useSettings((s) => s.camera)
  const pick = useSettings((s) => s.pickCamera)
  const ref = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  useEffect(() => {
    const box = ref.current, el = box?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!box || !el) return
    box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.offsetWidth / 2, behavior: first.current ? 'instant' : 'smooth' })
    first.current = false
  }, [cam, ids])
  return (
    <div className="picker tray">
      <div className="shelf" ref={ref} role="group" aria-label="Cameras within reach">
        {ids.map((id) => { const c = cameraById(id); return <button key={id} aria-pressed={id === cam} aria-label={c.name} onClick={() => pick(id)}><CameraArt camera={c} /><span>{c.name}</span></button> })}
      </div>
      <button className="all" aria-label="More cameras" onClick={() => { useApp.setState({ shelf: 'all' }); useApp.getState().go('collection') }}><Contact />More</button>
    </div>
  )
}

export function CameraScreen({ active }: { active: boolean }) {
  const s = useSettings()
  const canvas = useRef<HTMLCanvasElement>(null)
  const vf = useRef<Viewfinder | null>(null)
  const [cs, setCs] = useState<CameraState>(camera().state)
  const [gpuError, setGpuError] = useState<string | null>(null)
  const [tray, setTray] = useState<'light' | 'gear' | 'cameras' | null>(null)
  const [light, setLight] = useState<'exposure' | 'temperature' | 'tint'>('exposure')
  const [options, setOptions] = useState(false)
  const [exposure, setExposure] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [count, setCount] = useState<number | null>(null)
  const [blink, setBlink] = useState(0)
  const [roll, setRoll] = useState(0)
  const [hint, setHint] = useState<string | null>(null)
  const [pips, setPips] = useState<[number, number] | null>(null)
  const [working, setWorking] = useState(false)
  const [held, setHeld] = useState(false)
  const [screenFlash, setScreenFlash] = useState(false)
  const [recSecs, setRecSecs] = useState<number | null>(null)
  const seed = useRef(newSeed())
  const queue = useRef<Blob[]>([])
  const recorder = useRef<CanvasRecorder | null>(null)
  const cancelCount = useRef(false)
  const profile = cameraById(s.camera)
  const ids = useReach()

  const recipe = useMemo(() => liveRecipe(s, { seed: seed.current }, exposure),
    // roll: a new seed is drawn after every shot
    [s.camera, s.mode, s.aspect, s.landscape, s.frame, s.stamp, s.setup, s.gear, s.gel, s.temperature, s.tint, exposure, roll]) // eslint-disable-line

  // ---- engine lifetime ----
  useEffect(() => {
    if (!canvas.current || vf.current) return
    try {
      const v = new Viewfinder(canvas.current, camera().video, recipe)
      v.onStats = (x) => { liveStats = x }
      v.onError = (e) => setGpuError((e as Error).message)
      vf.current = v
    } catch (e) { setGpuError((e as Error).message) }
    const off = camera().on(setCs)
    return () => { off(); vf.current?.dispose(); vf.current = null }
  }, []) // eslint-disable-line

  useEffect(() => { vf.current?.setRecipe(recipe) }, [recipe])
  useEffect(() => { if (vf.current) vf.current.mirror = s.facing === 'user' && s.mirror }, [s.facing, s.mirror])
  useEffect(() => { if (vf.current) vf.current.fixed = s.mode === 'video' ? 1920 : null }, [s.mode])

  // ---- stream lifetime: keep it briefly after leaving so coming back is instant, then free the hardware ----
  useEffect(() => {
    if (active) {
      const want = { facing: s.facing }
      const st = camera().state.status
      if (st === 'off' || st === 'error') void camera().start(want)
      vf.current?.start()
      return
    }
    vf.current?.stop()
    setTray(null)
    const t = setTimeout(() => camera().stop(), 20_000)
    return () => clearTimeout(t)
  }, [active]) // eslint-disable-line
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (active) { setZoom(1); void camera().start({ facing: s.facing }) }
  }, [s.facing]) // eslint-disable-line

  // ---- zoom: hardware first, digital crop for the rest ----
  const hw = cs.zoom
  useEffect(() => {
    if (!vf.current) return
    const phys = hw ? Math.min(Math.max(zoom, hw.min), hw.max) : 1
    if (hw) void camera().setZoom(phys)
    vf.current.zoom = Math.max(zoom / phys, 1)
  }, [zoom, hw?.max, cs.status]) // eslint-disable-line
  useEffect(() => { if (cs.status === 'live') void camera().setTorch(s.flash === 'torch' && s.facing === 'environment') }, [s.flash, cs.status, s.facing])

  // ---- measure the finder so it renders at device pixels, never more ----
  const stage = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!stage.current) return
    const o = new ResizeObserver(() => {
      const r = canvas.current?.getBoundingClientRect()
      if (r && r.width && vf.current) vf.current.screenShort = Math.min(r.width, r.height) * Math.min(devicePixelRatio || 1, 2.5)
    })
    o.observe(stage.current)
    return () => o.disconnect()
  }, [])

  // ---- multi-shot modes start fresh when switched ----
  useEffect(() => {
    queue.current = []
    vf.current?.setGhost(null)
    const n = s.mode === 'double' || s.mode === 'half' ? 2 : s.mode === 'booth' || s.mode === 'action' ? 4 : s.mode === 'wiggle' ? WIGGLE_FRAMES : 0
    setPips(n ? [0, n] : null)
    setHint(s.mode === 'double' ? 'Two pictures on one frame' : s.mode === 'half' ? 'Two pictures, side by side' : s.mode === 'action' ? 'Four quick pictures on one frame' : s.mode === 'booth' ? 'Four pictures, three seconds apart' : s.mode === 'wiggle' ? 'Press, then slide the phone slowly sideways' : null)
  }, [s.mode])
  useEffect(() => { if (hint) { const t = setTimeout(() => setHint(null), 3200); return () => clearTimeout(t) } }, [hint])

  const ctx = useCallback(() => ({ exposure, digitalZoom: vf.current?.zoom ?? 1, seed: seed.current }), [exposure])
  const shutterFx = () => { setBlink((n) => n + 1) }
  const newFrame = () => { seed.current = newSeed(); setRoll((n) => n + 1) }

  const countdown = async (n: number) => {
    cancelCount.current = false
    for (let i = n; i > 0; i--) {
      setCount(i)
      await wait(1000)
      if (cancelCount.current) { setCount(null); return false }
    }
    setCount(null)
    return true
  }

  /** Lights the scene for the exposure: rear torch, or the display itself for selfies. */
  const lit = async <T,>(f: () => Promise<T>): Promise<T> => {
    const st = useSettings.getState()
    if (st.flash !== 'on') return f()
    if (st.facing === 'user') {
      setScreenFlash(true)
      await wait(420)
      try { return await f() } finally { setScreenFlash(false) }
    }
    if (!camera().state.torch) return f()
    await camera().setTorch(true)
    await wait(480)
    try { return await f() } finally { void camera().setTorch(false) }
  }

  const fire = async () => {
    if (working || cs.status !== 'live' || !vf.current) return
    const mode = useSettings.getState().mode
    setWorking(true)
    setTray(null)
    try {
      if (s.timer && mode !== 'booth' && !(await countdown(s.timer))) return
      if (mode === 'photo') {
        const shot = lit(async () => { shutterFx(); return shootSingle(ctx()) })
        await shot
        newFrame()
      } else if (mode === 'double') {
        if (!queue.current.length) {
          const a = await lit(async () => { shutterFx(); return shootDoubleFirst() })
          queue.current = [a.blob]
          vf.current.setGhost(a.bitmap)
          setPips([1, 2])
        } else {
          await lit(async () => { shutterFx(); return shootDoubleSecond(queue.current[0], ctx()) })
          queue.current = []
          vf.current.setGhost(null)
          setPips([0, 2])
          newFrame()
        }
      } else if (mode === 'half') {
        const a = await lit(async () => { shutterFx(); return camera().still(s.sensorStills) })
        if (a.bitmap instanceof ImageBitmap) a.bitmap.close()
        queue.current.push(a.blob)
        setPips([queue.current.length, 2])
        if (queue.current.length === 2) { await saveSheet(queue.current, 'half', ctx()); queue.current = []; setPips([0, 2]); newFrame() }
      } else if (mode === 'booth') {
        const shots: Blob[] = []
        for (let i = 0; i < 4; i++) {
          if (!(await countdown(3))) { setPips([0, 4]); return }
          await lit(async () => { shutterFx(); shots.push(await toBlob(camera().grab(1920), 'image/jpeg', 0.95)) })
          setPips([i + 1, 4])
        }
        await saveSheet(shots, 'booth', ctx())
        setPips([0, 4])
        newFrame()
      } else if (mode === 'action') {
        const shots = await lit(async () => {
          const list: Promise<Blob>[] = []
          for (let i = 0; i < 4; i++) {
            const t = performance.now(), f = camera().grab(1920)
            shutterFx()
            setPips([i + 1, 4])
            list.push(toBlob(f, 'image/jpeg', 0.95).finally(() => release(f)))
            if (i < 3) await wait(Math.max(240 - (performance.now() - t), 0))
          }
          return Promise.all(list)
        })
        await saveSheet(shots, 'action', ctx())
        setPips([0, 4])
        newFrame()
      } else if (mode === 'wiggle') {
        const frames = await shootWiggle((n) => { shutterFx(); setPips([n, WIGGLE_FRAMES]) })
        setPips([0, WIGGLE_FRAMES])
        if (!canRecord()) throw new Error('This browser cannot save moving pictures, so wiggle is not available.')
        setHint('Developing…')
        await saveWiggle(frames, ctx())
        newFrame()
      }
    } catch (e) { fail(e) } finally { setWorking(false) }
  }

  // ---- shutter gestures: tap for one, hold for a burst ----
  const press = useRef<{ t: number; burst: boolean; down: boolean }>({ t: 0, burst: false, down: false })
  const down = () => {
    if (working) { if (count !== null) cancelCount.current = true; return }
    press.current = { t: 0, burst: false, down: true }
    setHeld(true)
    if (s.mode === 'photo' && !s.timer && cs.status === 'live') press.current.t = window.setTimeout(async () => {
      if (!press.current.down) return
      press.current.burst = true
      setWorking(true)
      try {
        const items = await shootBurst(ctx(), () => press.current.down, (n) => { shutterFx(); setPips(null); setHint(`${n} frames`) })
        say(`Saved a burst of ${items.length}.`)
        newFrame()
      } catch (e) { fail(e) } finally { setWorking(false) }
    }, 420)
  }
  const up = (hit: boolean) => {
    if (!press.current.down) return
    press.current.down = false
    clearTimeout(press.current.t)
    setHeld(false)
    if (!press.current.burst && hit) void (s.mode === 'video' ? toggleRecord() : fire())
  }

  // ---- video ----
  const stopRecording = useCallback(async () => {
    const r = recorder.current
    if (!r) return
    recorder.current = null
    setRecSecs(null)
    setWorking(true)
    try {
      const v = vf.current!
      v.draw() // the canvas keeps its pixels only until the browser composites, so read it in the same turn
      const poster = await toBlob(v.engine.canvas, 'image/jpeg', 0.85).catch(() => undefined)
      const clip = await r.stop()
      // The visible canvas has no preserved buffer everywhere, so confirm the poster decodes.
      const thumb = poster && (await decode(poster).then(() => poster, () => undefined))
      await addItem({ kind: 'video', takenAt: Date.now(), w: v.engine.canvas.width, h: v.engine.canvas.height, recipe: v.recipe, source: 'camera', mode: 'video', baked: true, duration: clip.duration, mime: clip.mime }, clip.blob, { thumb })
      if (r.micIssue) say('Saved without sound. The microphone was not allowed.')
    } catch (e) { fail(e) } finally {
      setWorking(false)
      useApp.setState((x) => ({ busy: x.busy - 1 }))
    }
  }, [])
  const toggleRecord = async () => {
    if (recorder.current) return stopRecording()
    if (working || cs.status !== 'live' || !vf.current) return
    if (!canRecord()) return say('This browser cannot record filtered video.', 'error')
    if (s.timer && !(await countdown(s.timer))) return
    setWorking(true)
    try {
      vf.current.fixed = 1920
      vf.current.draw()
      const r = new CanvasRecorder(canvas.current!)
      await r.start({ fps: 30, mbps: s.bitrate, mic: s.mic, profile, tapeSound: s.tapeSound })
      recorder.current = r
      useApp.setState((x) => ({ busy: x.busy + 1 }))
      setRecSecs(0)
      setTray(null)
    } catch (e) { fail(e) } finally { setWorking(false) }
  }
  useEffect(() => {
    if (recSecs === null) return
    const t = setInterval(() => recorder.current && setRecSecs(recorder.current.elapsed), 250)
    const hide = () => { if (document.visibilityState === 'hidden') void stopRecording() }
    document.addEventListener('visibilitychange', hide)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', hide) }
  }, [recSecs === null, stopRecording]) // eslint-disable-line
  useEffect(() => { if (!active || cs.status === 'interrupted') void stopRecording() }, [active, cs.status, stopRecording])
  // Keep the display awake while a camera is showing.
  useEffect(() => {
    if (recSecs === null) return
    let lock: any
    ;(navigator as any).wakeLock?.request('screen').then((l: any) => { lock = l }, () => {})
    return () => { void lock?.release?.() }
  }, [recSecs === null]) // eslint-disable-line

  // ---- finder gestures: pinch to zoom, swipe to change camera, tap for exposure ----
  const touches = useRef(new Map<number, { x: number; y: number }>())
  const g = useRef<{ d: number; z: number; x: number; y: number; moved: boolean } | null>(null)
  const maxZoom = Math.max(hw?.max ?? 1, 1) * 1 > 5 ? Math.min(hw!.max, 15) : 6
  const minZoom = hw ? Math.min(hw.min, 1) : 1
  const spread = () => { const [a, b] = [...touches.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
  const step = (dir: number) => {
    const next = ids[(ids.indexOf(s.camera) + dir + ids.length) % ids.length]
    if (next) s.pickCamera(next)
  }
  const finder = {
    onPointerDown: (e: React.PointerEvent) => {
      if ((e.target as Element).closest('button')) return
      e.currentTarget.setPointerCapture(e.pointerId)
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      g.current = { d: touches.current.size === 2 ? spread() : 0, z: zoom, x: e.clientX, y: e.clientY, moved: touches.current.size > 1 }
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!touches.current.has(e.pointerId) || !g.current) return
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (touches.current.size === 2 && g.current.d) setZoom(Math.min(Math.max((g.current.z * spread()) / g.current.d, minZoom), maxZoom))
    },
    onPointerUp: (e: React.PointerEvent) => {
      const st = g.current
      const had = touches.current.size
      touches.current.delete(e.pointerId)
      if (!st || had > 1 || st.moved) { if (!touches.current.size) g.current = null; return }
      const dx = e.clientX - st.x, dy = e.clientY - st.y
      g.current = null
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { if (recSecs === null) step(dx < 0 ? 1 : -1) }
      else if (Math.hypot(dx, dy) < 8) { if (!tray) setLight('exposure'); setTray((t) => (t ? null : 'light')) }
    },
    onPointerCancel: (e: React.PointerEvent) => { touches.current.delete(e.pointerId); g.current = null },
  }

  useEffect(() => {
    if (!active) return
    const k = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || (e.target as Element).closest?.('button,input,[role=slider],[role=dialog]')) return
      e.preventDefault()
      void (s.mode === 'video' ? toggleRecord() : fire())
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  })

  // ---- layout ----
  const sideways = cs.w > cs.h
  let a = liveAspect(s).split(':').map(Number).reduce((x, y) => x / y)
  if (sideways && a < 1) a = 1 / a
  const lay = frameLayout(recipe.frame, a)
  const rolling = recSecs !== null
  const issue = gpuError ? { title: 'The graphics engine did not start', body: gpuError } : cs.status === 'error' && cs.issue ? ISSUE_TEXT[cs.issue] : null
  const gearOn = Object.keys(s.gear).length > 0
  const flashLabel = s.facing === 'user' ? (s.flash === 'off' ? 'Screen flash off' : 'Screen flash on') : { off: 'Flash off', on: 'Torch flash', torch: 'Torch on' }[s.flash]
  const cycleFlash = () => {
    if (s.facing === 'environment' && !cs.torch) return say('The browser gives no control over this camera’s light.')
    const order = s.facing === 'user' ? ['off', 'on'] : ['off', 'on', 'torch']
    const next = order[(order.indexOf(s.flash) + 1) % order.length] as typeof s.flash
    s.set({ flash: next })
    setHint(s.facing === 'user' ? (next === 'on' ? 'Screen lights up for the shot' : 'Flash off') : next === 'on' ? 'Torch fires with the shot' : next === 'torch' ? 'Torch stays on' : 'Flash off')
  }

  const tall = !sideways && lay.aspect < 0.65
  const close = <button className="icon" aria-label="Close controls" onClick={() => setTray(null)}><X size={21} /></button>
  const quiet = rolling ? { visibility: 'hidden' as const } : undefined
  const digital = (z: number) => z > (hw?.max ?? 1)
  const near = [1, 2, 3].reduce((p, q) => (Math.abs(q - zoom) < Math.abs(p - zoom) ? q : p))

  return (
    <section className={`screen cam ${tall ? 'tall' : ''}`} hidden={!active} aria-label="Camera">
      <div className="cam-top">
        <span className="row" style={quiet}>
          <button className={`icon ${s.flash !== 'off' ? 'on' : ''}`} aria-label={flashLabel} aria-pressed={s.flash !== 'off'} onClick={cycleFlash}>{s.flash === 'off' ? <FlashOff /> : s.flash === 'torch' ? <Torch /> : <FlashOn />}</button>
        </span>
        {rolling ? <span className="rec-time" role="timer">{clock(recSecs)}</span>
          : <button className="plate" aria-label={`About ${profile.name}`} onClick={() => useApp.getState().open({ kind: 'camera', id: profile.id })}><span key={profile.id}>{profile.name}</span></button>}
        <button className="icon" style={quiet} aria-label="Camera options" onClick={() => setOptions(true)}><More /></button>
      </div>

      <div className="stage" ref={stage}>
        <div className="finder" style={{ '--a': lay.aspect } as React.CSSProperties} {...finder}>
          <canvas ref={canvas} aria-label="Viewfinder" />
          {!issue && cs.status === 'live' && <Guides grid={s.grid} win={lay.win} />}
          {s.level && cs.status === 'live' && <Level />}
          <div key={blink} className={`blink ${blink ? 'go' : ''}`} />
          {count !== null && <div className="count" role="timer" aria-live="assertive">{count}</div>}
          {hint && <div className="hint" role="status">{hint}</div>}
          {pips && <div className="pips" aria-label={`${pips[0]} of ${pips[1]} taken`}>{Array.from({ length: pips[1] }, (_, i) => <i key={i} className={i < pips[0] ? 'done' : ''} />)}</div>}
          {cs.status === 'interrupted' && <div className="notice"><h2>The camera paused</h2><p>Another app or a call took over.</p><button className="btn main" onClick={() => void camera().restart()}>Resume</button></div>}
        </div>
        {issue && (
          <div className="notice" role="alert">
            <h2>{issue.title}</h2><p>{issue.body}</p>
            {!gpuError && <button className={cs.issue === 'missing' ? 'btn' : 'btn main'} style={{ order: cs.issue === 'missing' ? 1 : 0 }} onClick={() => void camera().start({ facing: s.facing })}>Try again</button>}
            <button className={cs.issue === 'missing' ? 'btn main' : 'btn'} onClick={() => useApp.getState().go('gallery')}>Import a photo</button>
          </div>
        )}
      </div>

      <div className="deck">
        {tray === 'light' && (
          <div className="tray">
            <div className="tray-top"><Chips label="Light" value={light} onChange={setLight} options={[{ id: 'exposure', name: 'Exposure' }, { id: 'temperature', name: 'Warmth' }, { id: 'tint', name: 'Tint' }]} />{close}</div>
            {light === 'exposure'
              ? <Dial label="Exposure, applied in processing" value={exposure} onChange={setExposure} step={0.04 / 3} format={(v) => `${v > 0 ? '+' : ''}${(v * 2.5).toFixed(1)} EV in processing`} />
              : <Dial label={light === 'temperature' ? 'Warmth' : 'Tint'} value={s[light]} onChange={(v) => s.set({ [light]: v })} />}
          </div>)}
        {tray === 'gear' && <div className="tray"><GearPanel gear={s.gear} gel={s.gel} onGear={(gear) => s.set({ gear })} onGel={(gel) => s.set({ gel })} end={close} /></div>}
        {tray === 'cameras' && <Picker ids={ids} />}
        {!tray && (<>
          <div className="tools-row">
            <span className="row" style={quiet}>
              <button className={`icon ${exposure || s.temperature || s.tint ? 'on' : ''}`} aria-label="Light and colour" onClick={() => setTray('light')}><Light /></button>
              <button className={`icon ${gearOn ? 'on' : ''}`} aria-label="Accessories" onClick={() => setTray('gear')}><Filters /></button>
            </span>
            {!issue && cs.status === 'live' && (
              <div className="zooms" role="group" aria-label="Zoom">
                {cs.lenses.map((l) => <button key={l.id} aria-pressed={cs.lens === l.id} disabled={rolling} onClick={() => void camera().start({ facing: s.facing, lens: l.id })}>{l.label}</button>)}
                {[1, 2, 3].map((z) => <button key={z} aria-pressed={near === z} aria-label={`${z} times zoom${digital(z) ? ', digital' : ''}`} onClick={() => setZoom(z)}>{near === z ? `${Number(zoom.toFixed(1))}×${digital(zoom) ? ' digital' : ''}` : z}</button>)}
              </div>)}
            <span className="row" style={quiet}>
              <button className={`icon ${s.timer ? 'on' : ''}`} aria-label={s.timer ? `Timer ${s.timer} seconds` : 'Timer off'} onClick={() => s.set({ timer: s.timer === 0 ? 3 : s.timer === 3 ? 10 : 0 })}>{s.timer ? <span className="name num">{s.timer} s</span> : <Timer />}</button>
              <button className="icon" aria-label="Switch between front and back camera" onClick={() => s.set({ facing: s.facing === 'user' ? 'environment' : 'user' })} disabled={working}><Flip /></button>
            </span>
          </div>
          <div className="modes" role="group" aria-label="Shooting mode" style={quiet}>
            {MODES.map((m) => <button key={m.id} aria-pressed={s.mode === m.id} disabled={working} onClick={() => s.set({ mode: m.id })}>{m.name}</button>)}
          </div>
        </>)}
      </div>
      <div className="shoot">
        <button style={quiet} aria-label="Open gallery" onClick={() => useApp.getState().go('gallery')}><LastPicture /></button>
        <button className={`shutter ${s.mode === 'video' ? 'video' : ''} ${rolling ? 'rolling' : ''} ${held ? 'held' : ''}`} aria-label={s.mode === 'video' ? (rolling ? 'Stop recording' : 'Record') : 'Take picture'} disabled={cs.status !== 'live'}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); down() }}
          onPointerUp={(e) => { const r = e.currentTarget.getBoundingClientRect(); up(e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY > r.top - 20 && e.clientY < r.bottom + 20) }}
          onPointerCancel={() => up(false)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) void (s.mode === 'video' ? toggleRecord() : fire()) } }}><i /></button>
        <button className="pick" style={quiet} aria-label={`${profile.name}. Change camera`} aria-expanded={tray === 'cameras'} onClick={() => setTray(tray === 'cameras' ? null : 'cameras')}><CameraArt camera={profile} /></button>
      </div>

      {screenFlash && <div className="screenflash" />}
      <CameraOptions open={options} onClose={() => setOptions(false)} />
    </section>
  )
}

function CameraOptions({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useSettings()
  const auto = cameraById(s.camera)
  const level = async (on: boolean) => {
    const D = (window as any).DeviceOrientationEvent
    if (on && D?.requestPermission) { try { if ((await D.requestPermission()) !== 'granted') return say('Motion access was not allowed, so the level stays off.') } catch { return } }
    s.set({ level: on })
  }
  return (
    <Sheet open={open} onClose={onClose} title="Camera options">
      <div className="scroll" style={{ paddingBottom: 12 }}>
        <CameraSetup camera={auto} />
        <div className="group"><h3>Shape</h3><Chips label="Aspect ratio" value={s.aspect} onChange={(aspect) => s.set({ aspect })} options={[{ id: 'auto', name: `Camera default${auto.aspect ? ` ${auto.aspect}` : ''}` }, ...PHOTO_ASPECTS.map((a) => ({ id: a, name: a }))]} /></div>
        <div className="group"><h3>Border</h3><Chips label="Border" value={s.frame} onChange={(frame) => s.set({ frame })} options={[{ id: 'auto', name: 'Camera default' }, ...FRAMES.map((f) => ({ id: f.id, name: f.name }))]} /></div>
        <div className="group"><h3>Date stamp</h3><Chips label="Date stamp" value={s.stamp} onChange={(stamp) => s.set({ stamp })} options={[{ id: 'auto', name: 'Camera default' }, { id: 'none', name: 'None' }, ...STAMPS]} />
          <div className="pad"><Setting title="Print today’s date" note="On imported pictures. Off prints the day they were taken."><Switch label="Print today’s date" on={s.stampToday} onChange={(stampToday) => s.set({ stampToday })} /></Setting></div></div>
        <div className="group"><h3>Guides</h3><Chips label="Grid" value={s.grid} onChange={(grid) => s.set({ grid })} options={[{ id: 'off', name: 'None' }, { id: 'thirds', name: 'Thirds' }, { id: 'golden', name: 'Golden' }, { id: 'square', name: 'Quarters' }, { id: 'cross', name: 'Centre' }]} /></div>
        <div className="pad" style={{ paddingTop: 12 }}>
          <Setting title="Landscape frame" note="Crops a wide picture while you hold the phone upright."><Switch label="Landscape frame" on={s.landscape} onChange={(landscape) => s.set({ landscape })} /></Setting>
          <Setting title="Level"><Switch label="Level" on={s.level} onChange={level} /></Setting>
          <Setting title="Mirror selfies" note="Saves front pictures the way you saw them."><Switch label="Mirror selfies" on={s.mirror} onChange={(mirror) => s.set({ mirror })} /></Setting>
          <button className="btn" style={{ width: '100%', marginTop: 12 }} onClick={() => useApp.getState().open({ kind: 'settings' })}>All settings</button>
        </div>
      </div>
    </Sheet>
  )
}
