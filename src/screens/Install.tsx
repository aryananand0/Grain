import { Ellipsis, Share, SquarePlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { isIOS } from '../media/capabilities'
import { useApp } from '../state/app'
import { Sheet } from '../ui/kit'

type Prompt = Event & { prompt: () => Promise<void> }
let offer: Prompt | null = null
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as Prompt })

export function InstallSheet({ open }: { open: boolean }) {
  const [can, setCan] = useState(false)
  useEffect(() => { if (open) setCan(!!offer) }, [open])
  return (
    <Sheet open={open} onClose={() => useApp.getState().open(null)} title="Add to Home Screen">
      <div className="scroll"><div className="pad" style={{ display: 'grid', gap: 16, paddingBottom: 14 }}>
        <div className="row" style={{ gap: 14 }}><img src="/icons/apple-touch-icon.png" alt="" width="60" height="60" style={{ borderRadius: 14 }} /><p className="dim">Grain then opens full screen from its own icon and works without a connection.</p></div>
        {can ? <button className="btn main" onClick={async () => { await offer?.prompt(); offer = null; useApp.getState().open(null) }}>Install Grain</button>
          : isIOS() ? (
            <ol className="steps">
              <li><span>Open this page in Safari</span></li>
              <li><span>Tap the three dots beside the address. If you see Share already, skip this</span><Ellipsis size={22} aria-hidden="true" /></li>
              <li><span>Tap Share</span><Share size={22} aria-hidden="true" /></li>
              <li><span>Scroll down, or tap View More, then Add to Home Screen</span><SquarePlus size={22} aria-hidden="true" /></li>
              <li><span>Leave Open as Web App on and tap Add</span></li>
              <li><span>Open Grain from its icon once while you are online</span></li>
            </ol>
          ) : (
            <ol className="steps">
              <li><span>On an iPhone, open this page in Safari</span></li>
              <li><span>Tap Share, then Add to Home Screen</span><Share size={22} aria-hidden="true" /></li>
              <li><span>On a computer, use Install in the browser’s address bar or menu</span></li>
            </ol>)}
        <p className="small dim">Pictures taken in the browser do not move into the Home Screen app. Add it first, or export what you have.</p>
      </div></div>
    </Sheet>
  )
}
