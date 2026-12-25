import { Share, SquarePlus, TextAlignStart } from 'lucide-react'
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
  const ios = isIOS()
  return (
    <Sheet open={open} onClose={() => useApp.getState().open(null)} title="Add to Home Screen">
      <div className="scroll"><div className="pad" style={{ display: 'grid', gap: 18, paddingBottom: 14 }}>
        <div className="row" style={{ gap: 14 }}><img src="/icons/apple-touch-icon.png" alt="" width="64" height="64" style={{ borderRadius: 15 }} /><p>Grain opens full screen from its own icon, and works without a connection.</p></div>
        {can ? <button className="btn main" onClick={async () => { await offer?.prompt(); offer = null; useApp.getState().open(null) }}>Install Grain</button> : (
          <ol className="steps">
            {ios ? <>
              <li>Open this page in Safari.</li>
              <li>Tap <Share size={17} style={{ display: 'inline', verticalAlign: '-3px' }} aria-label="Share" /> Share. If you don’t see it, tap <TextAlignStart size={17} style={{ display: 'inline', verticalAlign: '-3px' }} aria-label="the page menu" /> or … beside the address first.</li>
              <li>Tap View More or scroll down, then tap <SquarePlus size={17} style={{ display: 'inline', verticalAlign: '-3px' }} aria-hidden="true" /> Add to Home Screen.</li>
              <li>Leave “Open as Web App” on, then tap Add.</li>
              <li>Open Grain from the Home Screen once while online, and allow the camera.</li>
            </> : <>
              <li>On an iPhone, open this page in Safari.</li>
              <li>Tap Share, then Add to Home Screen.</li>
              <li>On a computer, use Install in the browser’s address bar or menu.</li>
            </>}
          </ol>)}
        <p className="small dim">Pictures taken in the browser do not move into the Home Screen app. Add it first, or export what you have.</p>
      </div></div>
    </Sheet>
  )
}
