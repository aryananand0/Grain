import { getBlob, type Item } from '../db/db'
import { useSettings } from '../state/settings'
import { canShareFiles, videoExt } from './capabilities'
import { exportPhoto, fileName } from './darkroom'

/** Finished file for an item: photos are developed at full size, clips are passed through. */
export async function exportItem(item: Item): Promise<File> {
  if (item.kind === 'photo') return exportPhoto(item, { maxSide: useSettings.getState().exportSide, quality: 0.95 })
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
