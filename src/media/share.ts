import { getBlob, type Item } from '../db/db'
import { useSettings } from '../state/settings'
import { canShareFiles, videoExt } from './capabilities'
import { exportPhoto, fileName } from './darkroom'
import { processVideo } from './video'

/** A clip whose look is not in the file yet, so exporting means playing it through the engine. */
export const needsDeveloping = (i: Item) => i.kind === 'video' && !i.baked && !i.frames

/** Finished file for an item: photos are developed at full size, imported clips are recorded through the look. */
export async function exportItem(item: Item, o: { onProgress?: (p: number) => void; signal?: AbortSignal } = {}): Promise<File> {
  const s = useSettings.getState()
  if (item.kind === 'photo') return exportPhoto(item, { maxSide: s.exportSide, quality: 0.95 })
  if (needsDeveloping(item)) {
    const clip = await processVideo(item, item.recipe, { mbps: s.bitrate, tapeSound: s.tapeSound, onProgress: o.onProgress ?? (() => {}), signal: o.signal ?? new AbortController().signal })
    return new File([clip.blob], fileName(item, videoExt(clip.mime)), { type: clip.mime, lastModified: item.takenAt })
  }
  const b = await getBlob(item.orig)
  const mime = item.mime.split(';')[0]
  return new File([b], fileName(item, videoExt(mime)), { type: mime, lastModified: item.takenAt })
}

export async function exportOriginal(item: Item): Promise<File> {
  const b = await getBlob(item.orig)
  const type = b.type || item.mime
  const ext = /png/.test(type) ? 'png' : /webp/.test(type) ? 'webp' : /hei/.test(type) ? 'heic' : item.kind === 'video' ? videoExt(type) : 'jpg'
  return new File([b], fileName(item, ext).replace(/\.(\w+)$/, '-original.$1'), { type, lastModified: item.takenAt })
}

export type ShareResult = 'shared' | 'downloaded' | 'cancelled' | 'needs-tap'

export function download(files: File[]) {
  files.forEach((f, i) => setTimeout(() => {
    const url = URL.createObjectURL(f)
    const a = document.createElement('a')
    a.href = url
    a.download = f.name
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }, i * 250))
}

/** Opens the share sheet, where "Save Image" puts pictures in Photos. Falls back to downloads. */
export async function shareFiles(files: File[]): Promise<ShareResult> {
  if (!canShareFiles(files)) { download(files); return 'downloaded' }
  try {
    await navigator.share({ files })
    return 'shared'
  } catch (e) {
    const n = (e as Error).name
    if (n === 'AbortError') return 'cancelled'
    // Developing took longer than the tap that asked for it stays valid.
    if (n === 'NotAllowedError' || n === 'InvalidStateError') return 'needs-tap'
    throw e
  }
}
