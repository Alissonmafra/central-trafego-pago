import { BAND_LABEL, bandFromScore, type Band } from './bands'
import { gaugeAngle } from './gauge-math'

// Faixas da nota (espelham bands.ts): fraco abaixo de 60, razoável de 60 a 79, bom a partir de 80.
const FAIR_FROM = 60
const GOOD_FROM = 80


export function Gauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score))
  const band = bandFromScore(clamped)
  const cx = 100
  const cy = 100
  const r = 80
  const point = (deg: number, rad: number) => {
    const a = (deg * Math.PI) / 180
    return [cx + rad * Math.cos(a), cy + rad * Math.sin(a)] as const
  }
  const arc = (from: number, to: number) => {
    const [x1, y1] = point(from, r)
    const [x2, y2] = point(to, r)
    return `M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`
  }
  const zone = (fromScore: number, toScore: number) => arc(gaugeAngle(fromScore), gaugeAngle(toScore))

  // Agulha em forma de triângulo, 70% do raio, saindo do centro até o arco (doc 24, §4.1).
  const angle = gaugeAngle(clamped)
  const [tipX, tipY] = point(angle, r * 0.7)
  const [leftX, leftY] = point(angle + 90, 3)
  const [rightX, rightY] = point(angle - 90, 3)
  const needle = `${tipX},${tipY} ${cx + (leftX - cx)},${cy + (leftY - cy)} ${cx + (rightX - cx)},${cy + (rightY - cy)}`

  return (
    <div className="flex flex-col items-center" role="img" aria-label={`Nota ${Math.round(clamped)} de 100, faixa ${BAND_LABEL[band]}`}>
      <svg viewBox="0 0 200 120" className="w-56 sm:w-64">
        <path d={zone(0, FAIR_FROM)} stroke="#D33D44" strokeWidth={18} strokeLinecap="round" fill="none" />
        <path d={zone(FAIR_FROM, GOOD_FROM)} stroke="#FCC111" strokeWidth={18} strokeLinecap="round" fill="none" />
        <path d={zone(GOOD_FROM, 100)} stroke="#00AA66" strokeWidth={18} strokeLinecap="round" fill="none" />
        <polygon points={needle} fill="#4A5568" style={{ filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.25))' }} />
        <circle cx={cx} cy={cy} r={8} fill="#4A5568" />
      </svg>
      <div className="-mt-6 text-[48px] font-extrabold tabular-nums" style={{ color: '#4A5568' }}>{Math.round(clamped)}</div>
      <span className="mt-2 rounded-full border px-4 py-2 text-sm font-semibold uppercase tracking-widest" style={BAND_PILL[band]}>{BAND_LABEL[band]}</span>
    </div>
  )
}

// Cores exatas da faixa (doc 24, §4.1).
const BAND_PILL: Record<Band, { color: string; background: string; borderColor: string }> = {
  weak: { color: '#D33D44', background: 'rgba(211,61,68,.1)', borderColor: 'rgba(211,61,68,.3)' },
  fair: { color: '#D69E2E', background: 'rgba(252,193,17,.12)', borderColor: 'rgba(252,193,17,.4)' },
  good: { color: '#38A169', background: 'rgba(81,207,102,.1)', borderColor: 'rgba(81,207,102,.3)' },
}
