/** Uma seção do texto estruturado da IA (RESUMO/MELHORES RESULTADOS/PONTOS DE ATENÇÃO/OPORTUNIDADES/
 * PRIORIDADES) — some quando a IA não preencheu nada nela. Compartilhado entre Google Ads e GA4. */
export function RecommendationSection({ title, items, ordered }: { title: string; items: string[] | undefined; ordered?: boolean }) {
  if (!items || items.length === 0) return null
  const List = ordered ? 'ol' : 'ul'
  return (
    <div>
      <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-indigo-500">{title}</p>
      <List className={ordered ? 'list-decimal space-y-1 pl-5' : 'list-disc space-y-1 pl-5'}>
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </List>
    </div>
  )
}
