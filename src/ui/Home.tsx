import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { cameraById } from '../cameras/registry'
import { db } from '../db/db'
import { thumbFor } from '../media/darkroom'
import { useApp } from '../state/app'
import { useSettings } from '../state/settings'
import { CameraArt } from './CameraArt'
import { Contact } from './icons'
import { useBlobUrl } from './kit'

/** The newest picture, wherever the way to the gallery is shown. */
export function LastPicture() {
  const last = useLiveQuery(() => db.items.orderBy('takenAt').last())
  const [blob, setBlob] = useState<Blob | null>(null)
  useEffect(() => {
    let on = true
    if (last) thumbFor(last).then((b) => on && setBlob(b), () => {})
    else setBlob(null)
    return () => { on = false }
  }, [last?.id, last?.rev]) // eslint-disable-line
  const url = useBlobUrl(blob)
  return <span className="last">{url ? <img src={url} alt="" /> : <Contact size={22} />}</span>
}

/** Pictures, shutter, cameras: the camera's own bottom row, so nothing moves when you change place. */
export function Home({ at }: { at: 'gallery' | 'collection' }) {
  const go = useApp((s) => s.go)
  const id = useSettings((s) => s.camera)
  const c = cameraById(id)
  return (
    <nav className="home" aria-label="Main">
      <button className="pics" aria-label="Gallery" aria-current={at === 'gallery' ? 'page' : undefined} onClick={() => go('gallery')}><LastPicture /></button>
      <button className="shot" aria-label="Camera" onClick={() => go('camera')} />
      <button className="cams" aria-label="Cameras" aria-current={at === 'collection' ? 'page' : undefined} onClick={() => go('collection')}><CameraArt camera={c} /></button>
    </nav>
  )
}
