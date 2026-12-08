// Pílula colorida com número grande e rótulo pequeno — usada nos cabeçalhos dos blocos de métricas.
export function MetricChip({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <span className="inline-flex flex-col items-center rounded-xl px-3 py-1.5 text-white" style={{ background: color }}>
      <span className="text-base font-bold leading-tight tabular-nums">{value.toLocaleString('pt-BR')}</span>
      <span className="text-[10px] leading-tight opacity-90">{label}</span>
    </span>
  )
}
