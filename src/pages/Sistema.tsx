import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Clock, ExternalLink, RefreshCw, TriangleAlert, XCircle } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { getEvolutionHealthStatus, getGoogleTokenStatus, getMetaTokenStatus } from '@/lib/api'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import type { GoogleTokenStatus } from '@/types'

function daysUntil(iso: string | null) {
  if (!iso) return null
  const diffMs = new Date(iso).getTime() - Date.now()
  return Math.floor(diffMs / (1000 * 60 * 60 * 24))
}

function fmtDateTime(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function Sistema() {
  const { data, isLoading } = useQuery({ queryKey: ['meta-token-status'], queryFn: getMetaTokenStatus, refetchInterval: 60_000 })
  const { data: googleData, isLoading: googleLoading } = useQuery({
    queryKey: ['google-token-status'],
    queryFn: getGoogleTokenStatus,
    refetchInterval: 60_000,
  })
  const { data: evolutionData, isLoading: evolutionLoading } = useQuery({
    queryKey: ['evolution-health-status'],
    queryFn: getEvolutionHealthStatus,
    refetchInterval: 60_000,
  })

  const days = data ? daysUntil(data.data_access_expires_at) : null
  let level: 'ok' | 'warn' | 'urgent' | 'unknown' = 'unknown'
  if (days !== null) {
    if (days < 7) level = 'urgent'
    else if (days < 21) level = 'warn'
    else level = 'ok'
  }

  const CONFIG = {
    ok: { badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2, label: 'Acesso saudável' },
    warn: { badge: 'bg-amber-50 text-amber-700 border-amber-200', icon: TriangleAlert, label: 'Renovar em breve' },
    urgent: { badge: 'bg-red-50 text-red-700 border-red-200', icon: XCircle, label: 'Renovação urgente' },
    unknown: { badge: 'bg-gray-50 text-gray-600 border-gray-200', icon: TriangleAlert, label: 'Sem dados' },
  }[level]
  const Icon = CONFIG.icon

  return (
    <AppShell title="Status do Sistema" subtitle="Saúde do acesso ao Meta e das sincronizações automáticas">
      {isLoading ? (
        <Skeleton className="h-48 w-full rounded-xl" />
      ) : !data ? (
        <p className="py-12 text-center text-sm text-muted-foreground">Não foi possível carregar o status.</p>
      ) : (
        <div className="space-y-6">
          <div className={cn('rounded-xl border p-5', CONFIG.badge)}>
            <div className="flex items-start gap-3">
              <Icon className="mt-0.5 size-6 shrink-0" />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold">{CONFIG.label}</h3>
                </div>
                <p className="mt-1 text-sm">
                  {days === null
                    ? 'Ainda não sabemos a data de expiração do acesso — aguarde a próxima checagem automática (diária, 05h).'
                    : days >= 0
                      ? `O acesso do Meta aos dados das contas expira em ${days} dia${days === 1 ? '' : 's'} (${fmtDateTime(data.data_access_expires_at)}), a menos que alguém faça login novamente antes disso.`
                      : `O acesso do Meta aos dados das contas EXPIROU em ${fmtDateTime(data.data_access_expires_at)} — a sincronização provavelmente já está falhando.`}
                </p>
                {level !== 'ok' && level !== 'unknown' && (
                  <div className="mt-3 rounded-lg border border-current/20 bg-white/60 p-3 text-xs">
                    <p className="font-medium">Como renovar:</p>
                    <ol className="ml-4 mt-1 list-decimal space-y-1">
                      <li>
                        Abra o{' '}
                        <a
                          href="https://developers.facebook.com/tools/explorer/"
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 underline"
                        >
                          Graph API Explorer <ExternalLink className="size-3" />
                        </a>{' '}
                        logado com a conta do Facebook usada no pipeline.
                      </li>
                      <li>Selecione o app "Token para N8N", gere um token com as mesmas permissões de sempre e faça login/consentimento novamente.</li>
                      <li>Peça pra trocar o token na sessão de trabalho (mesmo processo já usado antes) — isso reseta o prazo de acesso aos dados por mais ~90 dias.</li>
                    </ol>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <InfoCard icon={RefreshCw} label="Última renovação automática do token" value={fmtDateTime(data.last_refreshed_at)} />
            <InfoCard icon={Clock} label="Última checagem" value={fmtDateTime(data.last_checked_at)} />
            <InfoCard
              icon={data.last_refresh_ok === false ? XCircle : CheckCircle2}
              label="Resultado da última checagem"
              value={data.last_refresh_ok === false ? `Falhou: ${data.last_refresh_error ?? 'erro desconhecido'}` : data.last_refresh_ok === true ? 'OK' : '—'}
              tone={data.last_refresh_ok === false ? 'text-red-600' : undefined}
            />
          </div>

          <div className="rounded-lg border bg-card p-4 text-xs text-muted-foreground">
            <p className="mb-1 font-medium text-foreground">O que essa tela monitora</p>
            <p>
              Um workflow automático ("Meta Token Health Check") roda todo dia às 05h: troca o token atual por um novo (renovação técnica,
              não exige login) e registra até quando o Meta permite acessar os dados das contas sem um novo login humano. O token em si
              hoje não expira sozinho — o que expira é essa "permissão de acesso aos dados", que o Meta exige renovar a cada ~90 dias por
              política de privacidade, mesmo com o token válido. Isso não tem como ser automatizado até o fim: exige um login real do
              Admin de tempos em tempos.
            </p>
          </div>

          <div>
            <h2 className="mb-3 text-base font-semibold">Acessos do Google (Google Ads, GA4 e Google Meu Negócio)</h2>
            {googleLoading ? (
              <Skeleton className="h-32 w-full rounded-xl" />
            ) : !googleData || googleData.length === 0 ? (
              <p className="text-sm text-muted-foreground">Não foi possível carregar o status dos acessos do Google.</p>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {googleData.map((s) => (
                  <GoogleServiceCard key={s.service} status={s} />
                ))}
              </div>
            )}
          </div>

          <div>
            <h2 className="mb-3 text-base font-semibold">Conexão do WhatsApp (Evolution API)</h2>
            {evolutionLoading ? (
              <Skeleton className="h-32 w-full rounded-xl" />
            ) : !evolutionData || evolutionData.length === 0 ? (
              <p className="text-sm text-muted-foreground">Não foi possível carregar o status da conexão do WhatsApp.</p>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {evolutionData.map((s) => (
                  <GoogleServiceCard key={s.service} status={s} />
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg border bg-card p-4 text-xs text-muted-foreground">
            <p className="mb-1 font-medium text-foreground">Por que essa checagem existe</p>
            <p>
              Em 22/09/2026 a instância do WhatsApp usada pelos relatórios e alertas automáticos ficou com a conexão real travada por dois
              dias sem nenhum aviso — o status que a própria Evolution API guarda dizia "conectado" o tempo todo, mesmo com os envios
              falhando de verdade. Por isso esse card não confia nesse status salvo: o workflow "Evolution Health Check" testa uma
              operação real a cada 15 minutos pra saber se a conexão está mesmo funcionando.
            </p>
          </div>

          <div className="rounded-lg border bg-card p-4 text-xs text-muted-foreground">
            <p className="mb-1 font-medium text-foreground">Por que o Google não mostra "expira em X dias"</p>
            <p>
              Diferente do Meta, o Google não informa uma data futura de expiração pro acesso — ele só quebra se for revogado manualmente
              (ex.: desconectar o app em myaccount.google.com/permissions), ficar ~6 meses sem uso, ou a senha da conta Google mudar, sem
              nenhum aviso prévio. Por isso o workflow "Google Token Health Check" roda todo dia às 05h30 tentando renovar cada um dos 3
              acessos, e só consegue avisar quando a falha já aconteceu — não com dias de antecedência.
            </p>
          </div>
        </div>
      )}
    </AppShell>
  )
}

function GoogleServiceCard({ status }: { status: GoogleTokenStatus }) {
  const level: 'ok' | 'urgent' | 'unknown' =
    status.last_refresh_ok === true ? 'ok' : status.last_refresh_ok === false ? 'urgent' : 'unknown'

  const CONFIG = {
    ok: { badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2, label: 'Acesso funcionando' },
    urgent: { badge: 'bg-red-50 text-red-700 border-red-200', icon: XCircle, label: 'Acesso falhando' },
    unknown: { badge: 'bg-gray-50 text-gray-600 border-gray-200', icon: TriangleAlert, label: 'Sem dados' },
  }[level]
  const Icon = CONFIG.icon

  return (
    <div className={cn('rounded-xl border p-4', CONFIG.badge)}>
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 size-5 shrink-0" />
        <div className="flex-1">
          <h3 className="text-sm font-semibold">{status.label}</h3>
          <p className="text-xs font-medium">{CONFIG.label}</p>
          <p className="mt-1.5 text-xs">
            {status.last_refresh_ok === false
              ? `Falhou ao renovar: ${status.last_refresh_error ?? 'erro desconhecido'}. Última vez que funcionou: ${fmtDateTime(status.last_success_at)}.`
              : status.last_refresh_ok === true
                ? `Última checagem: ${fmtDateTime(status.last_checked_at)}.`
                : 'Aguardando a próxima checagem automática (diária, 05h30).'}
          </p>
          {level === 'urgent' && (
            <div className="mt-2.5 rounded-lg border border-current/20 bg-white/60 p-2.5 text-[11px]">
              <p className="font-medium">Como resolver:</p>
              <ol className="ml-4 mt-1 list-decimal space-y-1">
                <li>Provavelmente o acesso foi revogado (senha da conta Google mudou, ou o app foi desconectado).</li>
                <li>Peça pra autorizar de novo via OAuth Playground com a mesma conta Google usada nesse serviço e passar o novo refresh token.</li>
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function InfoCard({ icon: Icon, label, value, tone }: { icon: typeof Clock; label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4" />
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p className={cn('mt-1.5 text-sm font-semibold', tone)}>{value}</p>
    </div>
  )
}
