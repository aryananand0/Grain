/** Minimal EXIF so exported pictures sort by capture date and name their camera in Photos. */
export function exifSegment(at: number, model: string, w: number, h: number): Uint8Array {
  const d = new Date(at)
  const p = (n: number) => String(n).padStart(2, '0')
  const date = `${d.getFullYear()}:${p(d.getMonth() + 1)}:${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
  const off = -d.getTimezoneOffset()
  const zone = `${off < 0 ? '-' : '+'}${p(Math.floor(Math.abs(off) / 60))}:${p(Math.abs(off) % 60)}`
  const ascii = (s: string) => [...s.replace(/[^\x20-\x7e]/g, '')].map((c) => c.charCodeAt(0)).concat(0)
  type Tag = [id: number, type: 2 | 3 | 4, value: number[] ]
  const ifd0: Tag[] = [[0x010f, 2, ascii('Grain')], [0x0110, 2, ascii(model)], [0x0112, 3, [1]], [0x0131, 2, ascii('Grain')], [0x0132, 2, ascii(date)], [0x8769, 4, [0]]]
  const sub: Tag[] = [[0x9003, 2, ascii(date)], [0x9004, 2, ascii(date)], [0x9011, 2, ascii(zone)], [0xa002, 4, [w]], [0xa003, 4, [h]]]
  const size = (tags: Tag[]) => 2 + tags.length * 12 + 4 + tags.reduce((s, [, t, v]) => s + (t === 2 && v.length > 4 ? v.length + (v.length & 1) : 0), 0)
  const subAt = 8 + size(ifd0)
  const total = subAt + size(sub)
  const buf = new Uint8Array(total + 10)
  const v = new DataView(buf.buffer)
  buf.set([0xff, 0xe1, (total + 8) >> 8, (total + 8) & 255, 0x45, 0x78, 0x69, 0x66, 0, 0])
  const T = 10
  v.setUint16(T, 0x4d4d); v.setUint16(T + 2, 42); v.setUint32(T + 4, 8)
  const write = (at0: number, tags: Tag[]) => {
    v.setUint16(T + at0, tags.length)
    let data = at0 + 2 + tags.length * 12 + 4
    tags.forEach(([id, type, val], i) => {
      const o = T + at0 + 2 + i * 12
      v.setUint16(o, id); v.setUint16(o + 2, type); v.setUint32(o + 4, val.length)
      if (type === 2) {
        if (val.length > 4) { v.setUint32(o + 8, data); buf.set(val, T + data); data += val.length + (val.length & 1) } else buf.set(val, o + 8)
      } else if (type === 3) v.setUint16(o + 8, val[0])
      else v.setUint32(o + 8, id === 0x8769 ? subAt : val[0])
    })
  }
  write(8, ifd0)
  write(subAt, sub)
  return buf
}

export async function withExif(jpeg: Blob, at: number, model: string, w: number, h: number): Promise<Blob> {
  const head = new Uint8Array(await jpeg.slice(0, 4).arrayBuffer())
  if (head[0] !== 0xff || head[1] !== 0xd8) return jpeg
  // Canvas encoders write a JFIF APP0 first; EXIF is valid straight after SOI either way.
  return new Blob([jpeg.slice(0, 2), exifSegment(at, model, w, h) as BlobPart, jpeg.slice(2)], { type: 'image/jpeg' })
}

/** The moment a photo was taken, from its own EXIF. Phones hand over a copy whose file date is the moment it was picked, so that cannot be trusted. */
export async function takenOn(file: Blob): Promise<number | undefined> {
  const b = new Uint8Array(await file.slice(0, 1 << 20).arrayBuffer())
  const v = new DataView(b.buffer)
  // "Exif\0\0" starts the block in JPEG, HEIC and WebP alike.
  for (let i = 0; i + 20 < b.length; i++) {
    if (b[i] !== 0x45 || b[i + 1] !== 0x78 || b[i + 2] !== 0x69 || b[i + 3] !== 0x66 || b[i + 4] || b[i + 5]) continue
    const t = i + 6, le = v.getUint16(t) === 0x4949
    if (!le && v.getUint16(t) !== 0x4d4d) continue
    try {
      const find = (at: number, id: number) => { for (let n = v.getUint16(t + at, le), k = 0; k < n; k++) { const o = t + at + 2 + k * 12; if (v.getUint16(o, le) === id) return v.getUint32(o + 8, le) } }
      const sub = find(v.getUint32(t + 4, le), 0x8769)
      const at = sub && (find(sub, 0x9003) ?? find(sub, 0x9004))
      if (!at) return undefined
      const m = String.fromCharCode(...b.subarray(t + at, t + at + 19)).match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/)
      const d = m && new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime()
      return d && d > 0 ? d : undefined
    } catch { return undefined }
  }
}
