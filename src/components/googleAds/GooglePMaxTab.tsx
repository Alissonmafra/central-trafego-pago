import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getGoogleAssetGroupAssets, getGoogleAssetGroups } from '@/lib/api'
import { Skeleton } from '@/components/ui/skeleton'
import { campaignStatusLabel } from '@/lib/googleAds/labels'

const FIELD_TYPE_LABELS: Record<string, string> = {
  HEADLINE: 'Título',
  LONG_HEADLINE: 'Título longo',
  DESCRIPTION: 'Descrição',
  BUSINESS_NAME: 'Nome do negócio',
  MARKETING_IMAGE: 'Imagem de marketing',
  SQUARE_MARKETING_IMAGE: 'Imagem quadrada',
  LOGO: 'Logo',
  YOUTUBE_VIDEO: 'Vídeo do YouTube',
  CALL_TO_ACTION_SELECTION: 'Chamada para ação',
}

function fieldTypeLabel(v: string | null): string {
  if (!v) return 'Outro'
  return FIELD_TYPE_LABELS[v] ?? v
}

export function GooglePMaxTab({ accountId }: { accountId: number }) {
  const groupsQuery = useQuery({ queryKey: ['google-asset-groups', accountId], queryFn: () => getGoogleAssetGroups(accountId) })
  const assetsQuery = useQuery({ queryKey: ['google-asset-group-assets', accountId], queryFn: () => getGoogleAssetGroupAssets(accountId) })

  const assetsByGroup = useMemo(() => {
    const map = new Map<number, typeof assetsQuery.data>()
    for (const a of assetsQuery.data ?? []) {
      const list = map.get(a.asset_group_id) ?? []
      list.push(a)
      map.set(a.asset_group_id, list)
    }
    return map
  }, [assetsQuery.data])

  const isLoading = groupsQuery.isLoading || assetsQuery.isLoading

  if (isLoading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 2 }).map((_, i) => (
          <Skeleton key={i} className="h-40 rounded-xl" />
        ))}
      </div>
    )
  }

  const groups = groupsQuery.data ?? []

  if (groups.length === 0) {
    return <p className="py-12 text-center text-sm text-muted-foreground">Sem grupos de recursos de Performance Max nessa conta.</p>
  }

  return (
    <div className="space-y-6">
      <p className="text-xs text-muted-foreground">
        O Google Ads não atribui métricas de performance individuais por Asset Group nem por asset da forma como atribui a
        campanhas — os números de investimento/conversão dessas campanhas aparecem na Visão Geral, agregados por campanha.
      </p>
      {groups.map((g) => {
        const assets = assetsByGroup.get(g.asset_group_id) ?? []
        const images = assets.filter((a) => a.asset_type === 'IMAGE')
        const videos = assets.filter((a) => a.youtube_video_id)
        const texts = assets.filter((a) => a.text_content)
        return (
          <div key={g.asset_group_id} className="rounded-lg border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="font-medium">{g.asset_group_name ?? `Grupo de recursos ${g.google_asset_group_id}`}</p>
                <p className="text-xs text-muted-foreground">{g.campaign_name}</p>
              </div>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                  g.status === 'ENABLED' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-gray-200 bg-gray-50 text-gray-600'
                }`}
              >
                {campaignStatusLabel(g.status)}
              </span>
            </div>

            {images.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {images.map((img) => (
                  <img key={img.id} src={img.image_url ?? undefined} alt="" className="size-20 rounded object-cover" />
                ))}
              </div>
            )}

            {videos.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {videos.map((v) => (
                  <img
                    key={v.id}
                    src={`https://img.youtube.com/vi/${v.youtube_video_id}/mqdefault.jpg`}
                    alt=""
                    className="h-20 rounded object-cover"
                  />
                ))}
              </div>
            )}

            {texts.length > 0 && (
              <div className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                {texts.map((t) => (
                  <div key={t.id} className="flex items-baseline gap-2">
                    <span className="w-28 shrink-0 text-xs text-muted-foreground">{fieldTypeLabel(t.field_type)}</span>
                    <span className="truncate">{t.text_content}</span>
                  </div>
                ))}
              </div>
            )}

            {assets.length === 0 && <p className="text-xs text-muted-foreground">Sem assets sincronizados ainda.</p>}
          </div>
        )
      })}
    </div>
  )
}
