import { useState, type ReactNode } from 'react'
import { GELS, type Gear, type GearId } from '../engine/recipe'
import { Dial } from './kit'

export const GEAR: { id: GearId; name: string; note: string }[] = [
  { id: 'flash', name: 'Flash look', note: 'A bright middle and a dark room, simulated. The real light is the flash button.' },
  { id: 'diffusion', name: 'Mist', note: 'Lights glow and contrast drops' },
  { id: 'star', name: 'Star', note: 'Six points on small bright lights' },
  { id: 'anamorphic', name: 'Anamorphic', note: 'Horizontal blue flare from bright lights' },
  { id: 'dream', name: 'Dream', note: 'Heavy bloom and haze' },
  { id: 'softfocus', name: 'Soft focus', note: 'Portrait softening over the whole frame' },
  { id: 'prism', name: 'Prism', note: 'Repeats the subject around the edges' },
  { id: 'fisheye', name: 'Fisheye', note: 'Bends the picture you have; it cannot widen the view' },
  { id: 'vintage', name: 'Old glass', note: 'Barrel bend, soft corners, colour fringes' },
  { id: 'fringe', name: 'Fringe', note: 'Colour separation toward the edges' },
  { id: 'gel', name: 'Gel', note: 'Two coloured lights, simulated over the scene' },
  { id: 'leak', name: 'Light leak', note: 'Stray light on the film' },
]

/** Virtual accessories, all simulated. Used live and in the studio. */
export function GearPanel({ gear, gel, onGear, onGel, onCommit, notes, end }: { gear: Gear; gel: number; onGear: (g: Gear) => void; onGel: (n: number) => void; onCommit?: () => void; notes?: boolean; end?: ReactNode }) {
  const [sel, setSel] = useState<GearId>(() => GEAR.find((g) => gear[g.id])?.id ?? 'diffusion')
  const info = GEAR.find((g) => g.id === sel)!
  const put = (id: GearId, v: number) => { const n = { ...gear }; if (v > 0) n[id] = v; else delete n[id]; onGear(n) }
  return (<>
    <div className="tray-top">
      <div className="knobs" role="group" aria-label="Accessories">
        {GEAR.map((g) => (
          <button key={g.id} className={`knob ${gear[g.id] ? 'set-v' : ''}`} aria-pressed={sel === g.id}
            onClick={() => { if (sel === g.id || !gear[g.id]) put(g.id, gear[g.id] && sel === g.id ? 0 : gear[g.id] ?? 0.6); setSel(g.id); onCommit?.() }}>
            <b>{gear[g.id] ? Math.round(gear[g.id]! * 100) : 'Off'}</b>{g.name}
          </button>
        ))}
      </div>
      {end}
    </div>
    {sel === 'gel' && !!gear.gel ? (
      <div className="gels" role="radiogroup" aria-label="Gel colours">
        {GELS.map((g, i) => <button key={g.name} role="radio" aria-checked={i === gel} aria-label={g.name} onClick={() => { onGel(i); onCommit?.() }}><i style={{ background: `linear-gradient(90deg, ${css(g.a)} 50%, ${css(g.b)} 50%)` }} /></button>)}
      </div>
    ) : notes && <p className="small dim" style={{ textAlign: 'center', padding: '4px 16px 2px' }}>{info.note}</p>}
    <Dial label={info.name} min={0} max={1} zero={0} value={gear[sel] ?? 0} onChange={(v) => put(sel, v)} onCommit={onCommit} />
  </>)
}
const css = (c: readonly number[]) => `rgb(${c.map((v) => Math.round(Math.min(Math.max(v, 0), 1) ** 0.45 * 255)).join(' ')})`
