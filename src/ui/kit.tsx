import { X } from 'lucide-react'
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

const PX = 9
/** Ruler slider. Drag anywhere on it; double-tap returns to the default. */
export function Dial({ value, onChange, onCommit, min = -1, max = 1, zero = 0, step = 0.01, label, format }: {
  value: number; onChange: (v: number) => void; onCommit?: () => void; min?: number; max?: number; zero?: number; step?: number; label: string; format?: (v: number) => string
}) {
  const drag = useRef<{ x: number; v: number } | null>(null)
  const tap = useRef(0)
  const ticks = 40
  const perPx = (max - min) / (ticks * PX)
  const round = (v: number) => Math.round(Math.min(Math.max(v, min), max) / step) * step
  /** Dragging sticks lightly to the default; keyboard steps must not, or they could never leave it. */
  const snap = (v: number) => (Math.abs(v - zero) < (max - min) * 0.012 ? zero : round(v))
  const text = format ? format(value) : `${value > 0 && min < 0 ? '+' : ''}${Math.round(value * 100)}`
  const off = (zero - value) / perPx
  return (
    <div className={`dial ${value !== zero ? 'set' : ''}`} role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={Number(value.toFixed(3))} aria-valuetext={text}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, v: value } }}
      onPointerMove={(e) => { if (drag.current) { const v = snap(drag.current.v - (e.clientX - drag.current.x) * perPx); if (v !== value) onChange(v) } }}
      onPointerUp={(e) => {
        const moved = drag.current ? Math.abs(e.clientX - drag.current.x) : 99
        drag.current = null
        if (moved < 4) { if (e.timeStamp - tap.current < 320) onChange(zero); tap.current = e.timeStamp }
        onCommit?.()
      }}
      onPointerCancel={() => { drag.current = null; onCommit?.() }}
      onKeyDown={(e) => {
        const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0
        if (d) { e.preventDefault(); onChange(round(value + d * Math.max(step, (max - min) / 100))); onCommit?.() }
        if (e.key === 'Home' || e.key === '0') { onChange(zero); onCommit?.() }
      }}>
      <output>{text}</output>
      <div className="ticks" style={{ backgroundPositionX: `calc(50% + ${off % PX}px)` }} />
      <div className="major" style={{ backgroundPositionX: `calc(50% + ${off % (PX * 5)}px)` }} />
      <div className="zero" style={{ transform: `translateX(${off}px)` }} />
      <div className="needle" />
    </div>
  )
}

/** Rises from the bottom and can be pulled back down by its handle. `full` covers the screen and brings its own header. */
export function Sheet({ open, onClose, title, tall, full, label, children, actions }: { open: boolean; onClose: () => void; title?: string; label?: string; tall?: boolean; full?: boolean; children: ReactNode; actions?: ReactNode }) {
  const controls = useDragControls()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const back = document.activeElement as HTMLElement | null
    ref.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', key)
    return () => { removeEventListener('keydown', key); back?.focus?.({ preventScroll: true }) }
  }, [open]) // eslint-disable-line
  return (
    <AnimatePresence>
      {open && (<>
        <motion.div key="scrim" className="scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
        <motion.div key="sheet" ref={ref} tabIndex={-1} style={{ outline: 'none' }} role="dialog" aria-modal="true" aria-label={label ?? title} className={`sheet ${full ? 'full' : tall ? 'tall' : ''}`}
          initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 420, damping: 42 }}
          drag="y" dragListener={false} dragControls={controls} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.9 }}
          onPointerDown={(e) => { const t = e.target as Element; if (t.closest('.page-bar') && !t.closest('button')) controls.start(e) }}
          onDragEnd={(_, i) => { if (i.offset.y > 110 || i.velocity.y > 600) onClose() }}>
          {!full && <div className="grab" onPointerDown={(e) => controls.start(e)} />}
          {title && !full && <div className="sheet-head"><h2>{title}</h2>{actions}<button className="icon" aria-label="Close" onClick={onClose}><X size={22} /></button></div>}
          {children}
        </motion.div>
      </>)}
    </AnimatePresence>
  )
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button className="switch" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />
}

export function Setting({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return <div className="set"><div className="grow">{title}{note && <p>{note}</p>}</div>{children}</div>
}

export function Chips<T extends string | number>({ value, options, onChange, label }: { value: T; options: { id: T; name: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="chips" role="radiogroup" aria-label={label}>
      {options.map((o) => <button key={o.id} className="chip" role="radio" aria-checked={o.id === value} onClick={() => onChange(o.id)}>{o.name}</button>)}
    </div>
  )
}

/** True once the element has come near the viewport; stays true. */
export function useSeen<T extends Element>(margin = '300px') {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (seen || !ref.current) return
    const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) setSeen(true) }, { rootMargin: margin })
    o.observe(ref.current)
    return () => o.disconnect()
  }, [seen, margin])
  return [ref, seen] as const
}

/** Object URL that is revoked when the blob changes or the component goes away. */
export function useBlobUrl(blob: Blob | null | undefined) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) { setUrl(undefined); return }
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
export const bytes = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${Math.round(n / 1e6)} MB` : `${Math.max(Math.round(n / 1e3), 0)} KB`)
