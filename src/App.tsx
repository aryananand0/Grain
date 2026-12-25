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
import { Welcome } from './screens/Welcome'
import { useApp } from './state/app'
import { useSettings } from './state/settings'
import { useLiveQuery } from 'dexie-react-hooks'

function Toast() {
  const { toast, hush } = useApp()
  useEffect(() => { if (toast) { const t = setTimeout(hush, toast.tone === 'error' ? 6000 : 2800); return () => clearTimeout(t) } }, [toast, hush])
  return <AnimatePresence>{toast && <motion.div key={toast.id} role={toast.tone === 'error' ? 'alert' : 'status'} className={`toast ${toast.tone === 'error' ? 'error' : ''}`} style={{ x: '-50%' }} onClick={hush} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.22 }}>{toast.text}</motion.div>}</AnimatePresence>
}

/** New versions download in the background and wait. Nothing reloads while you use the app unless you ask. */
function Update() {
  const busy = useApp((s) => s.busy)
  const editing = useApp((s) => s.editing)
  const reg = useRef<ServiceWorkerRegistration | undefined>(undefined)
  const { needRefresh: [ready, setReady], updateServiceWorker } = useRegisterSW({ onRegisteredSW: (_u, r) => { reg.current = r } })
  // Dismissed or missed last time: a version that was already waiting when the app opened goes in at once, before anything has begun.
  useEffect(() => { if (ready && !busy && !editing && performance.now() < 4000) void updateServiceWorker(true) }, [ready]) // eslint-disable-line
  useEffect(() => {
    const check = () => { if (document.visibilityState === 'visible' && navigator.onLine) void reg.current?.update().catch(() => {}) }
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])
  if (!ready || busy || editing) return null
  return <div className="update" role="status"><span className="grow">A new version is ready.</span><button className="btn main slim" onClick={() => void updateServiceWorker(true)}>Restart</button><button className="icon" aria-label="Later" onClick={() => setReady(false)}><X size={18} /></button></div>
}

/** Mentioned once, after the first picture, because pictures do not move from the browser into the installed app. */
function InstallNudge() {
  const seen = useSettings((s) => s.seenInstall)
  const busy = useApp((s) => s.busy)
  const n = useLiveQuery(() => db.items.count(), [])
  if (seen || busy || !n || !isIOS() || isStandalone()) return null
  const done = () => useSettings.getState().set({ seenInstall: true })
  return <div className="update" role="status"><span className="grow small">Add Grain to your Home Screen to use it full screen and offline.</span><button className="btn main slim" onClick={() => { done(); useApp.getState().open({ kind: 'install' }) }}>Show how</button><button className="icon" aria-label="Dismiss" onClick={done}><X size={18} /></button></div>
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
  const { screen, sheet } = useApp()
  const welcomed = useSettings((s) => s.welcomed)
  // Keep the last sheet's content while it slides away.
  const [last, setLast] = useState(sheet)
  useEffect(() => { if (sheet) setLast(sheet) }, [sheet])
  const s = sheet ?? last
  useEffect(() => {
    const t = setTimeout(warmDarkroom, 1500)
    void Promise.all([document.fonts?.load('20px VT323'), document.fonts?.load('600 20px Archivo')]).catch(() => {})
    void navigator.storage?.persist?.().catch(() => {})
    return () => clearTimeout(t)
  }, [])
  return (
    <Guard>
      <div className="app" data-tone={screen === 'collection' || screen === 'gallery' ? 'ground' : undefined}>
        <CameraScreen active={screen === 'camera' && welcomed} />
        <CollectionScreen active={screen === 'collection'} />
        <StudioScreen active={screen === 'studio'} />
        <GalleryScreen active={screen === 'gallery'} />
        <CameraSheet id={s?.kind === 'camera' ? s.id : 'porto400'} open={sheet?.kind === 'camera'} />
        <CreatorSheet open={sheet?.kind === 'creator'} id={s?.kind === 'creator' ? s.id : undefined} from={s?.kind === 'creator' ? s.from : undefined} />
        <SettingsSheet open={sheet?.kind === 'settings'} />
        <InstallSheet open={sheet?.kind === 'install'} />
        <DiagnosticsSheet open={sheet?.kind === 'diagnostics'} />
        {!welcomed && <Welcome />}
        <Update />
        <InstallNudge />
        <Toast />
      </div>
    </Guard>
  )
}
