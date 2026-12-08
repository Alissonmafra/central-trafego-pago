import { useState } from 'react'
import { ExternalLink, ImageOff, Play } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { formatMetricValue } from '@/lib/metrics'
import { CHANNEL_INFO } from '@/lib/objective'
import { getFreshAdPreview } from '@/lib/api'
import type { AggregatedCreative } from '@/lib/aggregate'

const TYPE_LABEL: Record<string, string> = {
  VIDEO: 'Vídeo',
  PHOTO: 'Imagem',
  SHARE: 'Post',
  STATUS: 'Texto',
  PAGE: 'Página',
  CAROUSEL: 'Carrossel',
}

interface CreativeCardProps {
  creative: AggregatedCreative
  currency?: string
  metaAccountId?: string
}

export function CreativeCard({ creative: c, currency: currencyProp, metaAccountId: metaAccountIdProp }: CreativeCardProps) {
  const currency = c.currency ?? currencyProp
  const metaAccountId = c.metaAccountId ?? metaAccountIdProp
  const isVideo = c.objectType === 'VIDEO' && c.videoId
  // imageUrl é a imagem original em resolução alta; thumbnailUrl é uma miniatura pequena que a
  // Meta gera pra preview — ficava borrada ao esticar pro tamanho do card (o modal ampliado, mais
  // abaixo, já preferia imageUrl corretamente, só o card pequeno tinha a prioridade invertida).
  // Para vídeo a Meta não expõe imageUrl mesmo, então cai pra thumbnailUrl normalmente.
  const preview = c.imageUrl || c.thumbnailUrl
  const adsManagerUrl = `https://adsmanager.facebook.com/adsmanager/manage/ads?act=${metaAccountId}&selected_ad_ids=${c.metaAdId}`
  // Anúncios de engajamento/branding (sem canal de leads/vendas/whatsapp identificado) não têm
  // um "resultado" de conversão de verdade — a Meta não expõe "seguidores conquistados" nem
  // "visitas ao perfil" como ação atribuível ao anúncio via API. Nesse caso mostramos cliques e
  // engajamento com a publicação (o que a própria Meta otimiza nessas campanhas), em vez de
  // inventar um número de "resultado" que não existe.
  const channelInfo = c.channel ? CHANNEL_INFO[c.channel] : null
  const resultLabel = channelInfo?.resultLabel ?? 'Resultados'

  // O link de prévia (iframe) que a Meta devolve expira rápido — às vezes em poucas horas —
  // então o valor sincronizado 1x por dia sempre acaba ficando velho. Em vez de confiar nele,
  // busca uma prévia fresca toda vez que o modal abre.
  const [freshPreviewUrl, setFreshPreviewUrl] = useState<string | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)

  async function handleOpenChange(open: boolean) {
    if (!open || !c.metaAdId) return
    setPreviewLoading(true)
    setPreviewError(null)
    try {
      const res = await getFreshAdPreview(c.metaAdId)
      if (res.ok && res.previewUrl) {
        setFreshPreviewUrl(res.previewUrl)
      } else {
        setFreshPreviewUrl(null)
        setPreviewError(res.error ?? 'Não foi possível carregar a prévia agora.')
      }
    } catch {
      setFreshPreviewUrl(null)
      setPreviewError('Não foi possível carregar a prévia agora.')
    } finally {
      setPreviewLoading(false)
    }
  }

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="relative aspect-square w-full bg-muted">
        {preview ? (
          <Dialog onOpenChange={handleOpenChange}>
            <DialogTrigger render={<button type="button" className="group relative block size-full cursor-zoom-in" />}>
              {/* Sem loading="lazy": nesse card ele fica fora da viewport com frequência (grid
                  "Criativos em destaque"), e o navegador nunca busca a imagem antes do
                  window.print() disparar — resultado: card em branco no PDF exportado. */}
              <img src={preview} alt={c.name} className="size-full object-cover" />
              {isVideo && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/20 transition group-hover:bg-black/35">
                  <div className="flex size-10 items-center justify-center rounded-full bg-white/90">
                    <Play className="size-5 translate-x-0.5 fill-black text-black" />
                  </div>
                </div>
              )}
            </DialogTrigger>
            <DialogContent className="max-w-md sm:max-w-md">
              <DialogTitle className="truncate">{c.name}</DialogTitle>
              {previewLoading ? (
                <div className="flex h-[500px] items-center justify-center text-sm text-muted-foreground">Carregando prévia…</div>
              ) : freshPreviewUrl ? (
                <iframe
                  src={freshPreviewUrl}
                  title={c.name}
                  className="h-[500px] w-full rounded-lg border-0"
                  allow="autoplay"
                />
              ) : previewError && !isVideo ? (
                // Prévia em iframe indisponível — imagem estática ainda é confiável (não expira
                // como o link do iframe), então mostra ela em vez de deixar o modal vazio.
                <div className="space-y-2">
                  <img src={c.imageUrl || preview} alt={c.name} className="max-h-[70vh] w-full rounded-lg object-contain" />
                  <p className="text-center text-xs text-muted-foreground">Prévia interativa indisponível agora — mostrando a imagem do anúncio.</p>
                </div>
              ) : isVideo ? (
                <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed py-16 text-center">
                  <p className="text-sm text-muted-foreground">
                    Preview em qualidade real ainda não disponível pra esse anúncio.
                  </p>
                  <a
                    href={adsManagerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <ExternalLink className="size-3" /> Assistir no Meta Ads Manager
                  </a>
                </div>
              ) : (
                <img src={c.imageUrl || preview} alt={c.name} className="max-h-[70vh] w-full rounded-lg object-contain" />
              )}
            </DialogContent>
          </Dialog>
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <ImageOff className="size-8" />
          </div>
        )}
        <Badge variant="secondary" className="absolute left-2 top-2 backdrop-blur">
          {TYPE_LABEL[c.objectType ?? ''] ?? c.objectType ?? '—'}
        </Badge>
        {c.groupedAdCount != null && c.groupedAdCount > 1 && (
          <Badge
            variant="secondary"
            className="absolute right-2 top-2 backdrop-blur"
            title={`Este anúncio está em ${c.groupedAdCount} conjuntos de anúncios diferentes — números somados`}
          >
            {c.groupedAdCount}x conjuntos
          </Badge>
        )}
      </div>
      <CardContent className="p-3">
        <p className="truncate text-sm font-medium" title={c.name}>
          {c.name}
        </p>
        <p className="truncate text-xs text-muted-foreground" title={c.campaignName ?? undefined}>
          {c.campaignName ?? 'Sem campanha'}
        </p>

        <div className="mt-2.5 grid grid-cols-2 gap-x-2 gap-y-1.5 text-xs">
          <Metric label="Gasto" value={formatMetricValue(c.spend, 'currency', currency)} />
          <Metric label="CTR" value={c.ctr !== null ? c.ctr.toFixed(2) + '%' : '—'} />
          {c.channel ? (
            <>
              <Metric label={resultLabel} value={formatMetricValue(c.results, 'decimal')} />
              <Metric label={`Custo por ${resultLabel.toLowerCase()}`} value={formatMetricValue(c.costPerResult, 'currency', currency)} />
            </>
          ) : (
            <>
              <Metric label="Cliques" value={formatMetricValue(c.clicks, 'integer')} />
              <Metric label="Engajamento" value={formatMetricValue(c.engagement, 'integer')} />
              <Metric label="Custo/engajamento" value={formatMetricValue(c.costPerEngagement, 'currency', currency)} />
            </>
          )}
          {isVideo && (
            <>
              <Metric label="Hook Rate" value={c.hookRate !== null ? c.hookRate.toFixed(1) + '%' : '—'} />
              <Metric label="Hold Rate" value={c.holdRate !== null ? c.holdRate.toFixed(1) + '%' : '—'} />
            </>
          )}
        </div>

        <a
          href={adsManagerUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-2.5 flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ExternalLink className="size-3" />
          {c.groupedAdCount != null && c.groupedAdCount > 1 ? 'Abrir a cópia de maior gasto no Meta Ads' : 'Abrir no Meta Ads'}
        </a>
      </CardContent>
    </Card>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="font-semibold tabular-nums">{value}</div>
      <div className="text-muted-foreground">{label}</div>
    </div>
  )
}
