export const VIDEO_TYPES = [
  'video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4',
  'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm',
]

type Rec = Pick<typeof MediaRecorder, 'isTypeSupported'> | undefined

/** Best container this browser can record; MP4 first because Photos on iPhone only accepts MP4 and MOV. */
export function pickVideoType(rec: Rec = globalThis.MediaRecorder, types = VIDEO_TYPES): string | null {
  if (!rec || typeof rec.isTypeSupported !== 'function') return null
  return types.find((t) => rec.isTypeSupported(t)) ?? null
}

export const videoExt = (mime: string) => (mime.includes('mp4') ? 'mp4' : mime.includes('quicktime') ? 'mov' : 'webm')

export const canRecord = () =>
  !!pickVideoType() && typeof HTMLCanvasElement !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function'

export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true
export const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export const canShareFiles = (files: File[]) => {
  try { return !!navigator.canShare?.({ files }) } catch { return false }
}
