import { memo, useId, type ReactNode } from 'react'
import type { Body } from '../engine/types'

/** Mixes a hex colour toward white (k>0) or black (k<0). */
const tone = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16)
  const f = (v: number) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`
}
const light = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255 }

interface P { b: Body; u: string }

function Lens({ x, y, r, u, ring, deep = true }: { x: number; y: number; r: number; u: string; ring: string; deep?: boolean }) {
  const g = r * 0.5
  return (
    <g>
      <ellipse cx={x} cy={y + r * 0.12} rx={r * 1.05} ry={r * 1.04} fill="#000" opacity=".38" />
      <circle cx={x} cy={y} r={r} fill={`url(#${u}barrel)`} />
      {deep && <circle cx={x} cy={y} r={r * 0.92} fill="none" stroke="#000" strokeWidth={r * 0.11} strokeDasharray={`${r * 0.05} ${r * 0.055}`} opacity=".55" />}
      <circle cx={x} cy={y} r={r * 0.82} fill="#131211" stroke="#3a3835" strokeWidth={r * 0.02} />
      <circle cx={x} cy={y} r={r * 0.76} fill="none" stroke={ring} strokeWidth={r * 0.028} opacity=".9" />
      <circle cx={x} cy={y} r={r * 0.69} fill={`url(#${u}well)`} />
      <circle cx={x} cy={y} r={g} fill={`url(#${u}glass)`} />
      <circle cx={x} cy={y} r={g * 0.52} fill="#04050a" opacity=".55" />
      <ellipse cx={x - g * 0.34} cy={y - g * 0.42} rx={g * 0.3} ry={g * 0.19} fill="#fff" opacity=".62" transform={`rotate(-38 ${x - g * 0.34} ${y - g * 0.42})`} />
      <ellipse cx={x + g * 0.36} cy={y + g * 0.42} rx={g * 0.2} ry={g * 0.1} fill="#b9a7ff" opacity=".4" transform={`rotate(-38 ${x + g * 0.36} ${y + g * 0.42})`} />
      <path d={`M ${x - r * 0.93} ${y - r * 0.2} A ${r * 0.95} ${r * 0.95} 0 0 1 ${x + r * 0.2} ${y - r * 0.93}`} fill="none" stroke="#fff" strokeWidth={r * 0.03} opacity=".28" />
    </g>
  )
}

const Window = ({ x, y, w, h, u }: { x: number; y: number; w: number; h: number; u: string }) => (
  <g>
    <rect x={x - 1.6} y={y - 1.6} width={w + 3.2} height={h + 3.2} rx="2.4" fill="#0b0a0a" />
    <rect x={x} y={y} width={w} height={h} rx="1.4" fill={`url(#${u}win)`} />
    <path d={`M${x + 1} ${y + h - 1} L${x + w * 0.45} ${y + 1} h${w * 0.18} L${x + w * 0.3} ${y + h - 1}z`} fill="#fff" opacity=".22" />
  </g>
)

const Flash = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => (
  <g>
    <rect x={x - 1.5} y={y - 1.5} width={w + 3} height={h + 3} rx="2.5" fill="#1a1918" />
    <rect x={x} y={y} width={w} height={h} rx="1.5" fill="#e9eef0" />
    {Array.from({ length: Math.floor(w / 3) }, (_, i) => <line key={i} x1={x + 1.8 + i * 3} x2={x + 1.8 + i * 3} y1={y + 0.6} y2={y + h - 0.6} stroke="#9aa7ad" strokeWidth=".7" opacity=".65" />)}
    <rect x={x} y={y} width={w} height={h * 0.4} rx="1.5" fill="#fff" opacity=".6" />
  </g>
)

/** Machined dial seen edge-on. */
const Knob = ({ x, y, w, h, u }: { x: number; y: number; w: number; h: number; u: string }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx="1.6" fill={`url(#${u}steel)`} />
    {Array.from({ length: Math.floor(w / 2) }, (_, i) => <line key={i} x1={x + 1.5 + i * 2} x2={x + 1.5 + i * 2} y1={y + 1.2} y2={y + h - 0.6} stroke="#000" strokeWidth=".55" opacity=".4" />)}
  </g>
)

const Shell = ({ d, u, fill = 'shell' }: { d: string; u: string; fill?: string }) => (
  <g>
    <path d={d} fill={`url(#${u}${fill})`} />
    <path d={d} fill="none" stroke="#fff" strokeWidth=".8" opacity=".16" />
  </g>
)
const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`

const Hide = ({ x, y, w, h, u, r = 2 }: { x: number; y: number; w: number; h: number; u: string; r?: number }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={r} fill={`url(#${u}grip)`} />
    <rect x={x} y={y} width={w} height={h} rx={r} fill={`url(#${u}leather)`} />
    <line x1={x + r} x2={x + w - r} y1={y + 0.5} y2={y + 0.5} stroke="#000" opacity=".5" />
  </g>
)

const Mark = ({ x, y, b, s = 7, t = 'Grain', fill }: { x: number; y: number; b: Body; s?: number; t?: string; fill?: string }) => (
  <text x={x} y={y} fontSize={s} fontFamily="'National Park Variable',sans-serif" fontWeight="700" textAnchor="middle" fill={fill ?? (light(b.shell) > 0.5 ? '#1c1a18' : '#e8e2d6')} opacity=".85">{t}</text>
)

const SHAPES: Record<Body['shape'], (p: P) => ReactNode> = {
  slr: ({ b, u }) => (<>
    <Knob x={34} y={47} w={22} h={10} u={u} /><Knob x={141} y={49} w={24} h={8} u={u} /><rect x="126" y="50" width="9" height="7" rx="2" fill={`url(#${u}steel)`} />
    <Shell u={u} d="M26 57 H72 L82 34 Q84 30 89 30 H111 Q116 30 118 34 L128 57 H174 Q182 57 182 65 V130 Q182 138 174 138 H26 Q18 138 18 130 V65 Q18 57 26 57z" />
    <path d="M85 36 H115 L121 52 H79z" fill="#000" opacity=".16" />
    <Hide x={18} y={72} w={164} h={50} u={u} r={0} />
    <rect x="18" y="122" width="164" height="1" fill="#000" opacity=".4" />
    <Mark x={100} y={48} b={b} s={8} />
    <Lens x={100} y={97} r={37} u={u} ring={b.accent} />
    <circle cx="156" cy="66" r="2.6" fill={b.accent} />
    <rect x="22" y="62" width="4" height="9" rx="2" fill="#0a0a0a" opacity=".6" />
  </>),
  rangefinder: ({ b, u }) => (<>
    <Knob x={30} y={42} w={18} h={8} u={u} /><Knob x={128} y={40} w={20} h={10} u={u} /><Knob x={153} y={43} w={14} h={7} u={u} />
    <Shell u={u} d={rr(16, 50, 168, 88, 11)} />
    <Hide x={16} y={74} w={168} h={50} u={u} r={0} />
    <Window x={148} y={56} w={22} h={12} u={u} /><Window x={106} y={58} w={13} h={8} u={u} /><Window x={34} y={57} w={12} h={10} u={u} />
    <Mark x={76} y={66} b={b} s={8} />
    <Lens x={98} y={100} r={30} u={u} ring={b.accent} />
    <circle cx="133" cy="62" r="3.6" fill={b.accent} /><circle cx="132" cy="61" r="1" fill="#fff" opacity=".6" />
    <rect x="58" y="92" width="6" height="18" rx="3" fill={`url(#${u}steel)`} />
  </>),
  compact: ({ b, u }) => (<>
    <rect x="128" y="51" width="18" height="6" rx="3" fill={b.accent} />
    <Shell u={u} d={rr(24, 56, 152, 82, 15)} />
    <path d="M24 88 H176 V123 a15 15 0 0 1 -15 15 H39 a15 15 0 0 1 -15 -15z" fill={`url(#${u}grip)`} opacity=".92" />
    <rect x="24" y="86.5" width="152" height="1.6" fill={b.accent} opacity=".9" />
    <Flash x={138} y={64} w={27} h={13} /><Window x={92} y={63} w={18} h={12} u={u} />
    <Mark x={52} y={75} b={b} s={9} />
    <rect x="70" y="80" width="62" height="52" rx="12" fill="#121110" stroke="#fff" strokeOpacity=".08" />
    <Lens x={101} y={106} r={22} u={u} ring={b.accent} />
    <circle cx="154" cy="100" r="2" fill="#5b1210" />
  </>),
  disposable: ({ b, u }) => (<>
    <path d={rr(24, 58, 152, 80, 5)} fill="#151413" /><rect x="134" y="52" width="22" height="7" rx="2" fill="#1f1e1d" /><Knob x={36} y={53} w={26} h={6} u={u} />
    <rect x="30" y="60" width="140" height="78" rx="2" fill={`url(#${u}shell)`} />
    <path d="M30 112 C62 92 92 128 128 108 S160 98 170 102 V138 H30z" fill={b.grip} />
    <path d="M30 118 C62 98 92 134 128 114 S160 104 170 108 V113 C160 109 144 112 128 120 S62 106 30 124z" fill={b.accent} />
    <Flash x={36} y={66} w={32} h={22} /><Window x={92} y={64} w={16} h={11} u={u} />
    <rect x="80" y="80" width="40" height="40" rx="6" fill="#141312" /><Lens x={100} y={100} r={14} u={u} ring="#5a5650" deep={false} />
    <Mark x={146} y={82} b={b} s={12} /><Mark x={146} y={93} b={b} s={6} t="27 exposures" />
    <path d="M30 60 h140 v3 H30z" fill="#fff" opacity=".2" />
  </>),
  digicam: ({ b, u }) => (<>
    <rect x="132" y="53" width="20" height="6" rx="3" fill={`url(#${u}steel)`} /><rect x="112" y="55" width="10" height="4" rx="2" fill={tone(b.shell, -0.4)} />
    <Shell u={u} d={rr(24, 58, 152, 80, 10)} />
    <path d="M24 68 a10 10 0 0 1 10 -10 H56 V138 H34 a10 10 0 0 1 -10 -10z" fill={`url(#${u}grip)`} />
    <rect x="24" y="126" width="152" height="1" fill="#000" opacity=".18" />
    <Flash x={66} y={65} w={24} h={10} /><Window x={134} y={65} w={12} h={8} u={u} /><circle cx="154" cy="69" r="2.2" fill="#ffb27a" opacity=".85" />
    <Mark x={78} y={118} b={b} s={9} /><rect x="64" y="122" width="28" height="1.6" fill={b.accent} />
    {[0, 1, 2].map((i) => <circle key={i} cx={156 + i * 4} cy={128} r="1" fill="#000" opacity=".5" />)}
    <Lens x={126} y={101} r={29} u={u} ring={b.accent} />
  </>),
  folding: ({ b, u }) => (<>
    <Window x={88} y={18} w={24} h={12} u={u} />
    <Shell u={u} d={rr(34, 30, 132, 108, 8)} />
    <Hide x={39} y={35} w={122} h={98} u={u} r={4} />
    <path d="M56 46 H144 V126 H56z" fill="#0b0a09" />
    {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${58 + i * 4} ${48 + i * 3.4} H${142 - i * 4} V${124 - i * 3.4} H${58 + i * 4}z`} fill={i % 2 ? '#26221e' : '#16130f'} stroke="#000" strokeOpacity=".6" strokeWidth=".6" />)}
    <path d="M52 128 L78 108 M148 128 L122 108" stroke={`url(#${u}steel)`} strokeWidth="3" />
    <rect x="77" y="62" width="46" height="50" rx="6" fill={`url(#${u}steel)`} /><Lens x={100} y={87} r={19} u={u} ring={b.accent} />
    <Mark x={100} y={132} b={b} s={6} fill="#cfc7b8" />
  </>),
  instant: ({ b, u }) => (<>
    <path d={rr(48, 24, 104, 30, 7)} fill={`url(#${u}grip)`} /><Flash x={56} y={31} w={52} h={16} /><Window x={122} y={32} w={20} h={14} u={u} />
    <Shell u={u} d="M40 50 H160 Q168 50 170 58 L176 116 Q177 124 169 124 H31 Q23 124 24 116 L30 58 Q32 50 40 50z" />
    <path d="M24 116 L23 132 Q23 138 29 138 H171 Q177 138 177 132 L176 116 Q177 124 169 124 H31 Q23 124 24 116z" fill={`url(#${u}grip)`} />
    <rect x="42" y="128" width="116" height="4" rx="2" fill="#050505" />
    <rect x="27.6" y="80" width="26" height="5" fill={b.accent} /><rect x="146.5" y="80" width="26" height="5" fill={b.accent} />
    <Lens x={100} y={88} r={31} u={u} ring={b.accent} />
    <circle cx="154" cy="104" r="7" fill={b.accent} /><circle cx="152.5" cy="102" r="2.4" fill="#fff" opacity=".35" />
    <Mark x={46} y={108} b={b} s={8} />
  </>),
  cine: ({ b, u }) => (<>
    <circle cx="86" cy="36" r="27" fill={`url(#${u}shell)`} /><circle cx="138" cy="36" r="27" fill={`url(#${u}shell)`} />
    {[86, 138].map((x) => <g key={x}><circle cx={x} cy="36" r="21" fill="none" stroke="#000" strokeOpacity=".35" strokeWidth="1.2" /><circle cx={x} cy="36" r="6" fill={`url(#${u}steel)`} /><circle cx={x} cy="36" r="2" fill="#111" /></g>)}
    <rect x="100" y="52" width="24" height="16" fill={tone(b.shell, -0.35)} />
    <Shell u={u} d={rr(62, 62, 112, 66, 6)} /><Hide x={70} y={72} w={64} h={46} u={u} r={4} />
    <path d="M150 56 h34 a5 5 0 0 1 5 5 v8 a5 5 0 0 1 -5 5 h-34z" fill="#121110" /><rect x="184" y="58" width="6" height="14" rx="2" fill="#2c2a28" />
    <circle cx="154" cy="104" r="9" fill="#151413" stroke={b.accent} strokeWidth="1.6" /><path d="M154 104 L159 99" stroke="#e8e2d6" strokeWidth="1.2" />
    <rect x="34" y="80" width="30" height="30" rx="3" fill={`url(#${u}barrelH)`} /><rect x="42" y="80" width="3" height="30" fill={b.accent} /><path d="M34 82 L14 70 V120 L34 108z" fill="#141312" stroke="#3b3835" strokeWidth=".8" />
    <rect x="74" y="128" width="88" height="10" rx="2" fill={`url(#${u}steel)`} /><Mark x={102} y={98} b={b} s={11} fill="#d8d0c1" />
  </>),
  super8: ({ b, u }) => (<>
    <Shell u={u} d={rr(56, 38, 112, 62, 9)} /><Hide x={66} y={56} w={74} h={36} u={u} r={3} />
    <path d="M100 100 H134 L128 132 Q127 138 121 138 H106 Q100 138 100 132z" fill={`url(#${u}grip)`} /><rect x="94" y="102" width="6" height="13" rx="2.5" fill={b.accent} />
    <rect x="24" y="48" width="34" height="42" rx="4" fill={`url(#${u}barrelH)`} /><rect x="16" y="45" width="10" height="48" rx="3" fill="#0f0e0e" /><rect x="34" y="48" width="2.6" height="42" fill={b.accent} />
    {[42, 46, 50].map((x) => <line key={x} x1={x} x2={x} y1="49" y2="89" stroke="#000" strokeWidth="1.4" opacity=".5" />)}
    <path d="M150 30 h28 a4 4 0 0 1 4 4 v8 a4 4 0 0 1 -4 4 h-28z" fill="#141312" /><rect x="180" y="28" width="7" height="20" rx="3" fill="#262422" />
    <circle cx="153" cy="74" r="8" fill={`url(#${u}steel)`} /><circle cx="153" cy="74" r="3" fill="#151413" /><Mark x={103} y={51} b={b} s={9} /><Mark x={103} y={78} b={b} s={8} t="Super 8" fill="#cfc7b8" />
  </>),
  camcorder: ({ b, u }) => (<>
    <path d="M112 34 h54 a5 5 0 0 1 5 5 v12 h-64 v-12 a5 5 0 0 1 5 -5z" fill={`url(#${u}grip)`} /><rect x="168" y="32" width="12" height="20" rx="4" fill="#0f0e0e" />
    <Shell u={u} d={rr(48, 50, 130, 72, 8)} />
    <rect x="80" y="62" width="76" height="46" rx="4" fill={tone(b.shell, -0.22)} stroke="#000" strokeOpacity=".35" /><rect x="90" y="72" width="56" height="18" rx="2" fill="#0c0c0d" />
    <circle cx="104" cy="81" r="6" fill="#262525" stroke="#4a4744" /><circle cx="132" cy="81" r="6" fill="#262525" stroke="#4a4744" /><Mark x={118} y={102} b={b} s={8} />
    <rect x="22" y="58" width="30" height="48" rx="6" fill={`url(#${u}barrelH)`} /><rect x="13" y="54" width="12" height="56" rx="4" fill="#0e0d0d" /><rect x="30" y="58" width="2.4" height="48" fill={b.accent} />
    <rect x="28" y="38" width="42" height="11" rx="5.5" fill="#1a1918" />{Array.from({ length: 9 }, (_, i) => <line key={i} x1={33 + i * 4} x2={33 + i * 4} y1="40" y2="47" stroke="#4b4844" strokeWidth="1" />)}
    <circle cx="166" cy="70" r="4" fill={b.accent} /><path d="M60 122 h112 v10 a6 6 0 0 1 -6 6 H66 a6 6 0 0 1 -6 -6z" fill={`url(#${u}grip)`} />
  </>),
  tlr: ({ b, u }) => (<>
    <path d="M66 30 L74 12 H126 L134 30z" fill="#171513" stroke="#3b3733" strokeWidth=".8" /><Knob x={136} y={60} w={14} h={24} u={u} /><Knob x={52} y={94} w={10} h={16} u={u} />
    <Shell u={u} d={rr(60, 28, 80, 110, 6)} /><Hide x={64} y={34} w={72} h={100} u={u} r={3} />
    <rect x="70" y="38" width="60" height="92" rx="8" fill={`url(#${u}steel)`} />
    <Lens x={100} y={61} r={19} u={u} ring="#8f8a80" /><Lens x={100} y={104} r={23} u={u} ring={b.accent} /><Mark x={100} y={36.5} b={b} s={6} fill="#d8d0c1" />
    <circle cx="76" cy="83" r="3" fill="#222" /><circle cx="124" cy="83" r="3" fill="#222" />
  </>),
  toy: ({ b, u }) => (<>
    <rect x="82" y="34" width="36" height="8" rx="2" fill="#111" /><Shell u={u} d="M36 60 Q36 52 44 52 H72 L78 42 H122 L128 52 H156 Q164 52 164 60 V130 Q164 138 156 138 H44 Q36 138 36 130z" />
    <path d="M36 74 H164 V130 Q164 138 156 138 H44 Q36 138 36 130z" fill={`url(#${u}grip)`} opacity=".75" /><Window x={90} y={47} w={20} h={12} u={u} />
    <Mark x={57} y={67} b={b} s={9} /><circle cx="148" cy="63" r="4.4" fill={b.accent} />
    <circle cx="100" cy="99" r="34" fill={tone(b.shell, -0.3)} /><Lens x={100} y={99} r={28} u={u} ring={b.accent} />
    <rect x="42" y="84" width="8" height="30" rx="4" fill="#000" opacity=".3" />
  </>),
  diver: ({ b, u }) => (<>
    <path d="M62 34 Q100 14 138 34" fill="none" stroke="#1c1b1a" strokeWidth="6" strokeLinecap="round" />
    <Shell u={u} d={rr(22, 36, 156, 102, 18)} /><rect x="32" y="46" width="136" height="82" rx="11" fill="#0e2030" /><rect x="32" y="46" width="136" height="82" rx="11" fill={b.grip} opacity=".62" />
    <path d="M36 52 L74 46 H98 L48 128 H40 Q32 128 32 118z" fill="#fff" opacity=".1" />
    <Flash x={122} y={55} w={34} h={16} /><Window x={48} y={57} w={20} h={12} u={u} />
    <circle cx="98" cy="96" r="35" fill={tone(b.shell, -0.12)} /><Lens x={98} y={96} r={28} u={u} ring={b.accent} />
    {[[30, 44], [170, 44], [30, 130], [170, 130]].map(([x, y]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r="4" fill={`url(#${u}steel)`} /><path d={`M${x - 2.5} ${y}h5`} stroke="#222" /></g>)}
    <rect x="150" y="90" width="22" height="9" rx="4" fill={b.accent} /><Mark x={146} y={118} b={b} s={8} fill="#e8f0f2" />
  </>),
  medium: ({ b, u }) => (<>
    <path d="M66 48 L76 20 H124 L134 48z" fill={`url(#${u}shell)`} stroke="#fff" strokeOpacity=".1" /><Mark x={100} y={40} b={b} s={9} /><Knob x={144} y={40} w={24} h={9} u={u} />
    <Shell u={u} d={rr(30, 46, 146, 92, 8)} /><path d="M12 64 Q12 56 20 56 H34 V134 H20 Q12 134 12 126z" fill={`url(#${u}grip)`} />
    {[66, 76, 86, 96, 106, 116].map((y) => <path key={y} d={`M14 ${y} q9 3 19 0`} stroke="#000" strokeOpacity=".3" fill="none" />)}
    <Hide x={38} y={58} w={130} h={70} u={u} r={3} /><Lens x={102} y={93} r={42} u={u} ring={b.accent} /><circle cx="160" cy="66" r="3" fill={b.accent} />
  </>),
  phone: ({ b, u }) => (<>
    <rect x="118" y="8" width="8" height="16" rx="3" fill="#1b1a1a" /><Shell u={u} d={rr(66, 14, 68, 124, 15)} />
    <rect x="66" y="76" width="68" height="1.4" fill="#000" opacity=".4" /><rect x="74" y="24" width="52" height="44" rx="9" fill="#101113" />
    <Lens x={92} y={46} r={14} u={u} ring={b.accent} deep={false} /><circle cx="115" cy="38" r="4.6" fill="#dfe6ea" /><circle cx="115" cy="53" r="3" fill="#fff4cf" />
    <path d={rr(74, 86, 52, 42, 8)} fill={`url(#${u}grip)`} opacity=".55" /><Mark x={100} y={111} b={b} s={10} />
  </>),
}

/** Original camera illustrations. Every camera is one of 15 bodies plus its own three colours. */
export const CameraArt = memo(function CameraArt({ body: b, className, title }: { body: Body; className?: string; title?: string }) {
  const u = 'c' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const metal = light(b.shell) > 0.45
  return (
    <svg viewBox="0 0 200 144" className={className} role={title ? 'img' : 'presentation'} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <linearGradient id={u + 'shell'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={tone(b.shell, metal ? 0.42 : 0.24)} /><stop offset=".12" stopColor={tone(b.shell, 0.08)} /><stop offset=".7" stopColor={tone(b.shell, -0.12)} /><stop offset="1" stopColor={tone(b.shell, -0.42)} />
        </linearGradient>
        <linearGradient id={u + 'grip'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={tone(b.grip, 0.13)} /><stop offset="1" stopColor={tone(b.grip, -0.3)} /></linearGradient>
        <linearGradient id={u + 'steel'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e4e1da" /><stop offset=".45" stopColor="#9d9a93" /><stop offset="1" stopColor="#55524d" /></linearGradient>
        <linearGradient id={u + 'barrel'} x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stopColor="#5a5753" /><stop offset=".4" stopColor="#242220" /><stop offset="1" stopColor="#0c0b0b" /></linearGradient>
        <linearGradient id={u + 'barrelH'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#171615" /><stop offset=".28" stopColor="#5b5854" /><stop offset=".55" stopColor="#22201f" /><stop offset="1" stopColor="#090808" /></linearGradient>
        <radialGradient id={u + 'well'}><stop offset=".6" stopColor="#050505" /><stop offset="1" stopColor="#211f1e" /></radialGradient>
        <radialGradient id={u + 'glass'} cx=".38" cy=".32" r=".85"><stop offset="0" stopColor="#7d8fc4" /><stop offset=".32" stopColor="#31406f" /><stop offset=".68" stopColor="#1a1836" /><stop offset="1" stopColor="#4a2b57" /></radialGradient>
        <linearGradient id={u + 'win'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5e7382" /><stop offset=".6" stopColor="#1c242b" /><stop offset="1" stopColor="#38424b" /></linearGradient>
        <pattern id={u + 'leather'} width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
          <circle cx=".8" cy=".8" r=".62" fill="#000" opacity=".34" /><circle cx="2.4" cy="2.3" r=".55" fill="#fff" opacity=".07" /><circle cx="2.4" cy=".7" r=".4" fill="#000" opacity=".22" />
        </pattern>
      </defs>
      <ellipse cx="100" cy="139.5" rx="82" ry="3.4" fill="#000" opacity=".55" />
      {SHAPES[b.shape]({ b, u })}
    </svg>
  )
})
