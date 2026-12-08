import { AD_SITUATION, type AdSituation } from '@/lib/adSituation'

export function AdSituationBadge({ situation, labels = AD_SITUATION }: { situation: AdSituation | null; labels?: typeof AD_SITUATION }) {
  if (!situation) return <span className="text-muted-foreground">—</span>
  const s = labels[situation]
  return <span title={s.hint} className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium ${s.className}`}>{s.label}</span>
}
