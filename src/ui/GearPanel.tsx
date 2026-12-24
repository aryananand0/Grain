import { useState } from 'react'
import { GELS, type Gear, type GearId } from '../engine/recipe'
import { Chips, Dial } from './kit'

export const GEAR: { id: GearId; name: string; note: string }[] = [
  { id: 'diffusion', name: 'Mist', note: 'Diffusion filter: lights glow, contrast drops' },
  { id: 'star', name: 'Star', note: 'Six-point star on small bright lights' },
  { id: 'anamorphic', name: 'Anamorphic', note: 'Horizontal blue flare from bright lights' },
  { id: 'dream', name: 'Dream', note: 'Heavy bloom and haze' },
  { id: 'softfocus', name: 'Soft focus', note: 'Portrait softening over the whole frame' },
  { id: 'prism', name: 'Prism', note: 'Repeats the subject around the edges' },
  { id: 'fisheye', name: 'Fisheye', note: 'Bends the picture you have; it cannot widen the view' },
  { id: 'vintage', name: 'Old glass', note: 'Barrel bend, soft corners, colour fringes' },
  { id: 'fringe', name: 'Fringe', note: 'Chromatic aberration toward the edges' },
  { id: 'gel', name: 'Gel', note: 'Two coloured lights, simulated over the scene' },
  { id: 'leak', name: 'Light leak', note: 'Stray light on the film' },
]

/** Virtual accessories. Used live and in the studio. */
export function GearPanel({ gear, gel, onGear, onGel, onCommit }: { gear: Gear; gel: number; onGear: (g: Gear) => void; onGel: (n: number) => void; onCommit?: () => void }) {
  const [sel, setSel] = useState<GearId>(() => GEAR.find((g) => gear[g.id])?.id ?? 'diffusion')
  const info = GEAR.find((g) => g.id === sel)!
  const put = (id: GearId, v: number) => { const n = { ...gear }; if (v > 0) n[id] = v; else delete n[id]; onGear(n) }
  return (
    <div>
      <div className="knobs" role="group" aria-label="Accessories">
        {GEAR.map((g) => (
          <button key={g.id} className={`knob ${gear[g.id] ? 'set-v' : ''}`} aria-pressed={sel === g.id}
            onClick={() => { if (sel === g.id || !gear[g.id]) put(g.id, gear[g.id] && sel === g.id ? 0 : gear[g.id] ?? 0.6); setSel(g.id); onCommit?.() }}>
            <b>{gear[g.id] ? Math.round(gear[g.id]! * 100) : 'Off'}</b>{g.name}
          </button>
        ))}
      </div>
      {sel === 'gel' && gear.gel ? (
        <div style={{ paddingTop: 6 }}><Chips label="Gel colours" value={gel} options={GELS.map((g, i) => ({ id: i, name: g.name }))} onChange={(v) => { onGel(v); onCommit?.() }} /></div>
      ) : <p className="small dim" style={{ textAlign: 'center', padding: '7px 16px 0' }}>{info.note}</p>}
      <Dial label={info.name} min={0} max={1} zero={0} value={gear[sel] ?? 0} onChange={(v) => put(sel, v)} onCommit={onCommit} />
    </div>
  )
}
