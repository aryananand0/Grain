import { useEffect, useState } from 'react'
import { storageInfo, type StorageInfo } from '../db/db'
import { canRecord, isIOS, isStandalone } from '../media/capabilities'
import { say, useApp } from '../state/app'
import { useSettings } from '../state/settings'
import { bytes, Chips, Setting, Sheet, Switch } from '../ui/kit'

const CREDITS = [
  ['Pagoda', 'Daniel Buechele, CC BY 2.0'],
  ['Dahlia', 'vultilion, CC BY 2.0'],
  ['Portrait', 'NASA, public domain'],
  ['Night launch', 'SpaceX, public domain'],
  ['Coffee', 'Rachel Michetti, CC0'],
  ['Cat', 'Stefan van der Walt, CC0'],
  ['Typefaces', 'National Park and VT323, SIL Open Font License'],
]

export function SettingsSheet({ open }: { open: boolean }) {
  const s = useSettings()
  const [st, setSt] = useState<StorageInfo | null>(null)
  useEffect(() => { if (open) void storageInfo().then(setSt) }, [open])
  const app = useApp.getState()
  const share = st?.quota ? st.used / st.quota : 0
  return (
    <Sheet open={open} onClose={() => app.open(null)} title="Settings" tall>
      <div className="scroll"><div style={{ paddingBottom: 20 }}>
        <div className="group"><h3>Storage</h3><div className="pad">
          {st && <>
            <p>{st.items} {st.items === 1 ? 'picture' : 'pictures'}, {bytes(st.used)}{st.quota ? ` of about ${bytes(st.quota)} available` : ''}</p>
            <div className="meter" style={{ margin: '10px 0' }} role="meter" aria-valuenow={Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Storage used"><i style={{ width: `${Math.max(share * 100, 0.6)}%` }} /></div>
            {share > 0.8 && <p style={{ color: '#ff8b76', paddingBottom: 8 }}>Storage is nearly full. Export and delete some pictures soon.</p>}
          </>}
          <p className="small dim" style={{ paddingBottom: 12 }}>Everything stays in this browser on this device. It is not a backup: deleting Grain or clearing website data removes your pictures, and the browser can clear them if the device runs out of room. Export what matters.</p>
          {st && <Setting title="Protected storage" note={st.persisted ? 'The browser agreed not to clear Grain by itself.' : 'Asks the browser not to clear Grain when space runs low. Home Screen apps are more likely to get it.'}>
            {st.persisted ? <span className="small" style={{ color: 'var(--wax)' }}>On</span> : <button className="btn slim" disabled={st.persisted === null} onClick={async () => { const ok = await navigator.storage.persist().catch(() => false); say(ok ? 'Storage is protected.' : 'The browser said no for now.'); setSt(await storageInfo()) }}>Ask</button>}
          </Setting>}
        </div></div>

        <div className="group"><h3>Photos</h3>
          <p className="pad small dim" style={{ paddingBottom: 6 }}>Longest side when you save</p>
          <Chips label="Export size" value={s.exportSide} onChange={(exportSide) => s.set({ exportSide })} options={[{ id: 2048, name: '2048 px' }, { id: 3072, name: '3072 px' }, { id: 4096, name: '4096 px' }]} />
          <div className="pad"><Setting title="Use the still sensor" note="Takes a larger picture when the browser offers it. Slower than copying the preview frame."><Switch label="Use the still sensor" on={s.sensorStills} onChange={(sensorStills) => s.set({ sensorStills })} /></Setting></div>
        </div>

        <div className="group"><h3>Video</h3>
          <Chips label="Video quality" value={s.bitrate} onChange={(bitrate) => s.set({ bitrate })} options={[{ id: 8, name: 'Small files' }, { id: 16, name: 'Standard' }, { id: 25, name: 'Best' }]} />
          <div className="pad">
            <Setting title="Record sound" note="Asks for the microphone the first time you record."><Switch label="Record sound" on={s.mic} onChange={(mic) => s.set({ mic })} /></Setting>
            <Setting title="Aged sound" note="Tape and small-gauge cameras get a narrower sound with hiss."><Switch label="Aged sound" on={s.tapeSound} onChange={(tapeSound) => s.set({ tapeSound })} /></Setting>
            {!canRecord() && <p className="small dim">This browser cannot record filtered video.</p>}
          </div>
        </div>

        <div className="group"><h3>Grain</h3><div className="pad" style={{ display: 'grid', gap: 10 }}>
          {!isStandalone() && <button className="btn" onClick={() => app.open({ kind: 'install' })}>Add to Home Screen</button>}
          <button className="btn" onClick={() => app.open({ kind: 'diagnostics' })}>Device check</button>
          <p className="small dim">Films, lenses and accessories are simulated in software. Exposure is changed in processing: {isIOS() ? 'Safari' : 'the browser'} gives web apps no control over ISO, shutter speed or focus.</p>
          <dl className="facts" style={{ paddingTop: 8 }}>{CREDITS.map(([a, b]) => <div key={a}><dt>{a}</dt><dd className="small">{b}</dd></div>)}</dl>
          <p className="small dim">Film and camera names mentioned as inspiration belong to their owners. Grain is not connected with them.</p>
        </div></div>
      </div></div>
    </Sheet>
  )
}
