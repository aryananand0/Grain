import { memo, useEffect, useState } from 'react'
import { builtin, LIBRARY } from '../cameras'
import type { Body, CameraProfile } from '../engine/types'

const same = (a: Body, b: Body) => a.shape === b.shape && a.shell === b.shell && a.grip === b.grip && a.accent === b.accent
const tinted = new Map<string, Promise<string>>()
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Camera picture missing')); i.src = src })
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const enc = (v: number) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)
const rgb = (hex: string) => [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255))

/** Paints a neutral portrait of a body in the owner's colours. A second picture says which part each pixel belongs to. */
function tint(body: Body) {
  const key = Object.values(body).join()
  let p = tinted.get(key)
  if (!p) {
    p = (async () => {
      const [grey, parts] = await Promise.all([load(`/cameras/blank/${body.shape}.webp`), load(`/cameras/blank/${body.shape}-parts.webp`)])
      const c = document.createElement('canvas')
      c.width = grey.naturalWidth; c.height = grey.naturalHeight
      const x = c.getContext('2d', { willReadFrequently: true })!
      x.drawImage(parts, 0, 0, c.width, c.height)
      const m = x.getImageData(0, 0, c.width, c.height).data
      x.clearRect(0, 0, c.width, c.height)
      x.drawImage(grey, 0, 0)
      const im = x.getImageData(0, 0, c.width, c.height), d = im.data
      const paint = [rgb(body.shell), rgb(body.grip), rgb(body.accent)]
      const REF = lin(0x66 / 255)
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue
        const w = [m[i], m[i + 1], m[i + 2]], sum = w[0] + w[1] + w[2]
        if (sum < 24) continue
        const cover = Math.min(sum / 255, 1)
        for (let k = 0; k < 3; k++) {
          const v = lin(d[i + k] / 255), dye = (paint[0][k] * w[0] + paint[1][k] * w[1] + paint[2][k] * w[2]) / sum
          // shading up to the paint's own brightness takes the colour; the rest is shine and stays white
          const lit = Math.min(v / REF, 1.35) * dye + Math.max(v - REF * 1.35, 0)
          d[i + k] = enc(Math.min(v + (lit - v) * cover, 1))
        }
      }
      x.putImageData(im, 0, 0)
      return new Promise<string>((ok, no) => c.toBlob((b) => (b ? ok(URL.createObjectURL(b)) : no(new Error('Could not paint the camera')))))
    })()
    p.catch(() => tinted.delete(key))
    if (tinted.size > 40) { const [k, u] = tinted.entries().next().value!; tinted.delete(k); void u.then(URL.revokeObjectURL, () => {}) }
    tinted.set(key, p)
  }
  return p
}

/** The camera itself, photographed. Shipped cameras have their own portrait; made ones are painted from a neutral body. */
export const CameraArt = memo(function CameraArt({ camera, body = camera?.body, className = 'art', alt = '' }: { camera?: CameraProfile; body?: Body; className?: string; alt?: string }) {
  const own = camera && !camera.custom && builtin(camera.id) ? camera.id : LIBRARY.find((c) => same(c.body, body!))?.id
  const [url, setUrl] = useState<string>()
  const key = own ?? Object.values(body!).join()
  useEffect(() => {
    if (own) return
    let on = true
    // colour pickers fire on every move, so wait for a pause
    const t = setTimeout(() => tint(body!).then((u) => on && setUrl(u), () => {}), 80)
    return () => { on = false; clearTimeout(t) }
  }, [key]) // eslint-disable-line
  const src = own ? `/cameras/${own}.webp` : url
  return src ? <img className={className} src={src} alt={alt} width="600" height="480" decoding="async" draggable={false} /> : <span className={className} style={{ display: 'block', aspectRatio: '5/4' }} />
})
