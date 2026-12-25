import { useEffect, useState } from 'react'
import { LIBRARY } from '../cameras'
import { cameraById } from '../cameras/registry'
import { useApp } from '../state/app'
import { useSettings } from '../state/settings'
import { useSample } from '../ui/samples'

/** Shown once. It says why the browser is about to ask for the camera, so the answer can be an informed one. */
export function Welcome() {
  const [hidden, setHidden] = useState(true)
  const url = useSample(cameraById('porto400'), 'garden', 1200)
  const done = () => useSettings.getState().set({ welcomed: true })
  // Someone who already allowed the camera has nothing to be told.
  useEffect(() => {
    const p = navigator.permissions?.query?.({ name: 'camera' as PermissionName })
    if (!p) return setHidden(false)
    p.then((s) => (s.state === 'granted' ? done() : setHidden(false)), () => setHidden(false))
  }, [])
  if (hidden) return null
  return (
    <div className="welcome" role="dialog" aria-label="Welcome">
      <div className="shown"><img src="/samples/garden.jpg" alt="" />{url && <img src={url} alt="A portrait developed by Grain" />}</div>
      <div className="say">
        <h1>Grain</h1>
        <p>{LIBRARY.length} film cameras in your pocket. Every picture is developed on this phone and never leaves it.</p>
        <button className="btn main" onClick={done}>Turn on the camera</button>
        <button className="btn" onClick={() => { done(); useApp.getState().go('gallery') }}>Start with a photo I have</button>
      </div>
    </div>
  )
}
