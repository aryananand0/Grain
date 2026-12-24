import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { db } from './db/db'
import { isIOS, isStandalone } from './media/capabilities'
import { warmDarkroom } from './media/video'
import { CameraScreen } from './screens/Camera'
import { CameraSheet, CollectionScreen } from './screens/Collection'
import { CreatorSheet } from './screens/Creator'
import { DiagnosticsSheet } from './screens/Diagnostics'
import { GalleryScreen } from './screens/Gallery'
import { InstallSheet } from './screens/Install'
import { SettingsSheet } from './screens/Settings'
import { StudioScreen } from './screens/Studio'
import { useApp, type Screen } from './state/app'
import { useSettings } from './state/settings'
import { useLiveQuery } from 'dexie-react-hooks'

const TABS: [Screen, string][] = [['camera', 'Camera'], ['collection', 'Collection'], ['studio', 'Studio'], ['gallery', 'Gallery']]

function Toast() {
  const { toast, hush } = useApp()
  useEffect(() => { if (toast) { const t = setTimeout(hush, toast.tone === 'error' ? 6000 : 2800); return () => clearTimeout(t) } }, [toast, hush])
  return <AnimatePresence>{toast && <motion.div key={toast.id} role={toast.tone === 'error' ? 'alert' : 'status'} className={`toast ${toast.tone === 'error' ? 'error' : 'glass'}`} style={{ x: '-50%' }} onClick={hush} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.22 }}>{toast.text}</motion.div>}</AnimatePresence>
}

/** New versions download in the background and wait. Nothing reloads until you ask, and never during a capture or recording. */
function Update() {
  const busy = useApp((s) => s.busy)
  const editing = useApp((s) => s.editing)
  const reg = useRef<ServiceWorkerRegistration | undefined>(undefined)
  const { needRefresh: [ready, setReady], updateServiceWorker } = useRegisterSW({ onRegisteredSW: (_u, r) => { reg.current = r } })
  useEffect(() => {
    const check = () => { if (document.visibilityState === 'visible' && navigator.onLine) void reg.current?.update().catch(() => {}) }
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])
  if (!ready || busy || editing) return null
  return <div className="update glass" role="status"><span className="grow">A new version is ready.</span><button className="btn main slim" onClick={() => void updateServiceWorker(true)}>Restart</button><button className="icon" aria-label="Later" onClick={() => setReady(false)}><X size={18} /></button></div>
}

/** Mentioned once, after the first picture, because pictures do not move from the browser into the installed app. */
function InstallNudge() {
  const seen = useSettings((s) => s.seenInstall)
  const busy = useApp((s) => s.busy)
  const n = useLiveQuery(() => db.items.count(), [])
  if (seen || busy || !n || !isIOS() || isStandalone()) return null
  const done = () => useSettings.getState().set({ seenInstall: true })
  return <div className="update glass" role="status"><span className="grow small">Add Grain to your Home Screen to use it full screen and offline.</span><button className="btn main slim" onClick={() => { done(); useApp.getState().open({ kind: 'install' }) }}>Show how</button><button className="icon" aria-label="Dismiss" onClick={done}><X size={18} /></button></div>
}

class Guard extends Component<{ children: ReactNode }, { e: Error | null }> {
  state = { e: null as Error | null }
  static getDerivedStateFromError(e: Error) { return { e } }
  render() {
    if (!this.state.e) return this.props.children
    return <div className="notice"><h2>Grain ran into a problem</h2><p>Your pictures are safe on this device.</p><p className="small">{this.state.e.message}</p><button className="btn main" onClick={() => location.reload()}>Reload</button></div>
  }
}

export function App() {
  const { screen, sheet, go, busy } = useApp()
  // Keep the last sheet's content while it slides away.
  const [last, setLast] = useState(sheet)
  useEffect(() => { if (sheet) setLast(sheet) }, [sheet])
  const s = sheet ?? last
  useEffect(() => {
    const t = setTimeout(warmDarkroom, 1500)
    void document.fonts?.load('20px VT323').catch(() => {})
    void navigator.storage?.persist?.().catch(() => {})
    return () => clearTimeout(t)
  }, [])
  return (
    <Guard>
      <div className="app">
        <CameraScreen active={screen === 'camera'} />
        <CollectionScreen active={screen === 'collection'} />
        <StudioScreen active={screen === 'studio'} />
        <GalleryScreen active={screen === 'gallery'} />
        <nav className="nav" aria-label="Main">{TABS.map(([id, name]) => <button key={id} aria-current={screen === id ? 'page' : undefined} disabled={busy > 0 && screen !== id} onClick={() => go(id)}>{name}</button>)}</nav>
        <CameraSheet id={s?.kind === 'camera' ? s.id : 'porto400'} open={sheet?.kind === 'camera'} />
        <CreatorSheet open={sheet?.kind === 'creator'} id={s?.kind === 'creator' ? s.id : undefined} from={s?.kind === 'creator' ? s.from : undefined} />
        <SettingsSheet open={sheet?.kind === 'settings'} />
        <InstallSheet open={sheet?.kind === 'install'} />
        <DiagnosticsSheet open={sheet?.kind === 'diagnostics'} />
        <Update />
        <InstallNudge />
        <Toast />
      </div>
    </Guard>
  )
}
