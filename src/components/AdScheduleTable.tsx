import { Link } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { SITUATION, adsManagerUrl, timeLeft } from '@/lib/adSchedules'
import { formatMetricValue } from '@/lib/metrics'
import type { AdSchedule } from '@/types'

const DATE = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' })
const DATE_TIME = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })

function Bar({ pct, label }: { pct: number | null; label: string }) {
  return (
    <div className="flex items-center gap-2" title={label}>
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted" role="img" aria-label={label}>
        <div className="h-full rounded-full bg-foreground/70" style={{ width: `${Math.min(100, Math.max(0, pct ?? 0))}%` }} />
      </div>
      <span className="text-[11px] tabular-nums text-muted-foreground">{pct === null ? '—' : `${Math.round(pct)}%`}</span>
    </div>
  )
}

export function AdScheduleTable({ rows, showAccount = true }: { rows: AdSchedule[]; showAccount?: boolean }) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{showAccount ? 'Cliente e conjunto' : 'Conjunto ou campanha'}</TableHead>
            <TableHead>Situação</TableHead>
            <TableHead>Início e término</TableHead>
            <TableHead className="text-right">Orçamento total</TableHead>
            <TableHead className="text-right">Gasto</TableHead>
            <TableHead className="text-right">Restante</TableHead>
            <TableHead title="Quanto do período e do orçamento já passou">Período e verba</TableHead>
            <TableHead className="text-right" title="Média dos últimos 3 dias e quanto a Meta precisa gastar por dia para usar o que resta até o término">
              Por dia
            </TableHead>
            <TableHead className="text-right">Renovar</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((s) => {
            const sit = SITUATION[s.situacao]
            const currency = s.currency ?? undefined
            return (
              <TableRow key={`${s.plataforma}-${s.nivel}-${s.id}`}>
                <TableCell className="max-w-72">
                  {showAccount && (
                    <Link to={s.plataforma === 'google' ? `/google-ads/${s.ad_account_id}` : `/clientes/${s.ad_account_id}`} className="block truncate font-medium hover:underline">{s.conta}</Link>
                  )}
                  <span className={`block truncate ${showAccount ? 'text-xs text-muted-foreground' : 'font-medium'}`} title={s.nome}>{s.nome}</span>
                  {s.nivel === 'conjunto' ? (
                    <span className="block truncate text-[11px] text-muted-foreground" title={s.campanha}>{s.campanha}</span>
                  ) : (
                    <span className="block text-[11px] text-muted-foreground">{s.plataforma === 'google' ? 'Google Ads' : 'Orçamento na campanha'}</span>
                  )}
                </TableCell>
                <TableCell>
                  <span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium ${sit.className}`}>{sit.label}</span>
                  {s.situacao === 'encerrado' && s.tem_substituto && <span className="mt-1 block text-[11px] text-muted-foreground">{s.plataforma === 'google' ? 'outra campanha rodando' : 'outro conjunto rodando'}</span>}
                </TableCell>
                <TableCell className="whitespace-nowrap tabular-nums">
                  {DATE_TIME.format(new Date(s.end_time)).replace(',', ' às')}
                  <span className="block text-[11px] text-muted-foreground">{timeLeft(s.end_time)} · início {DATE.format(new Date(s.start_time))}</span>
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatMetricValue(s.orcamento, 'currency', currency)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatMetricValue(s.gasto, 'currency', currency)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatMetricValue(s.restante, 'currency', currency)}</TableCell>
                <TableCell>
                  <Bar pct={s.pct_tempo} label={`Período: ${s.pct_tempo ?? '—'}% já passou`} />
                  <Bar pct={s.pct_gasto} label={`Verba: ${s.pct_gasto ?? '—'}% já gasta`} />
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMetricValue(s.media_dia, 'currency', currency)}
                  {s.necessario_dia !== null && <span className="block text-[11px] text-muted-foreground">precisa {formatMetricValue(s.necessario_dia, 'currency', currency)}</span>}
                </TableCell>
                <TableCell className="text-right">
                  <a href={adsManagerUrl(s)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap text-sm text-sky-600 hover:underline">
                    {s.plataforma === 'google' ? 'Abrir no Google' : 'Abrir na Meta'} <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
