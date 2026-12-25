/** Longest side Grain decodes to. 12 MP fits; larger sensors are resampled to protect memory. */
export const MAX_DECODE = 4608

export class DecodeError extends Error {}

const isHeic = (b: Blob & { name?: string }) => /hei[cf]/i.test(b.type) || /\.hei[cf]$/i.test(b.name ?? '')

/**
 * Decodes with EXIF orientation applied. Falls back to <img> where createImageBitmap refuses the format.
 * Always ends on a 2D canvas: Safari hands Display P3 photos, which is every iPhone photo, to WebGL without converting them,
 * and a canvas is where the conversion to sRGB does happen.
 */
export async function decode(blob: Blob & { name?: string }, max = MAX_DECODE): Promise<HTMLCanvasElement> {
  let bmp: ImageBitmap | null = null
  try {
    bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' })
  } catch { /* try the <img> route */ }
  let src: ImageBitmap | HTMLImageElement
  let url: string | null = null
  if (bmp) src = bmp
  else {
    url = URL.createObjectURL(blob)
    const img = new Image()
    img.src = url
    try { await img.decode() } catch {
      URL.revokeObjectURL(url)
      throw new DecodeError(isHeic(blob)
        ? 'This browser cannot read HEIC. Open Grain in Safari 17 or later, or export the photo as JPEG first.'
        : 'This file could not be read as a picture. Try a JPEG, PNG, WebP or HEIC file.')
    }
    src = img
  }
  const w = 'naturalWidth' in src ? src.naturalWidth : src.width
  const h = 'naturalHeight' in src ? src.naturalHeight : src.height
  const k = Math.min(1, max / Math.max(w, h))
  const c = document.createElement('canvas')
  c.width = Math.round(w * k)
  c.height = Math.round(h * k)
  const x = c.getContext('2d')!
  x.imageSmoothingQuality = 'high'
  x.drawImage(src, 0, 0, c.width, c.height)
  bmp?.close()
  if (url) URL.revokeObjectURL(url)
  return c
}

export const release = (s: unknown) => {
  if (typeof ImageBitmap !== 'undefined' && s instanceof ImageBitmap) s.close()
  else if (s instanceof HTMLCanvasElement) s.width = s.height = 0
}

export const toBlob = (c: HTMLCanvasElement, type = 'image/jpeg', q = 0.94) =>
  new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The picture could not be encoded. Close other apps and try again.'))), type, q))
