import { useMutation, useQuery } from '@tanstack/react-query'
import { Check, ExternalLink, Globe, KeyRound, MapPin, Phone, ShieldCheck, Star } from 'lucide-react'
import { useState } from 'react'
import { getGbpPlacePhotos, requestGbpSegmentPhotos } from '@/lib/api'
import { CompetitorsMap } from '@/components/gbp-check/CompetitorsMap'
import { RequestAccessModal } from '@/components/gbp-check/RequestAccessModal'

// Card de informação (doc 24, §7.11): branco, borda 1px #E2E8F0, raio 16px, padding 16px.
function InfoCard({ icon: Icon, label, value, href }: { icon: typeof MapPin; label: string; value: string; href?: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-2xl border p-4 text-xs" style={{ borderColor: '#E2E8F0' }}>
      <Icon className="mt-0.5 size-4 shrink-0" style={{ color: '#718096' }} aria-hidden />
      <div className="min-w-0">
        <div className="text-[12px] font-semibold uppercase tracking-[.5px]" style={{ color: '#718096' }}>{label}</div>
        {href ? (
          <a href={href} target="_blank" rel="noreferrer" className="break-words text-[13px] font-medium text-primary hover:underline">{value}</a>
        ) : (
          <div className="break-words text-[13px] font-medium" style={{ color: '#2D3748' }}>{value}</div>
        )}
      </div>
    </div>
  )
}

// Divisória com um check verde no centro (doc 24, §7.10).
function Divider() {
  return (
    <div className="flex items-center gap-2">
      <span className="h-px flex-1" style={{ background: 'linear-gradient(90deg,transparent,#CBD5E0)' }} />
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[#00AA66]"><Check className="size-3" strokeWidth={3} aria-hidden /></span>
      <span className="h-px flex-1" style={{ background: 'linear-gradient(90deg,#CBD5E0,transparent)' }} />
    </div>
  )
}

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex" aria-hidden>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`size-4 ${value >= n - 0.25 ? 'fill-amber-400 text-amber-400' : 'fill-muted text-muted'}`} />
      ))}
    </span>
  )
}

// Card separado (doc 24, §7.13): nota grande + distribuição com barra em gradiente amarelo→laranja.
function DistributionCard({ rating, reviewCount, distribution }: { rating: number | null; reviewCount: number | null; distribution: Record<string, number> | null }) {
  if (!distribution) return null
  const max = Math.max(1, ...Object.values(distribution))
  return (
    <div className="space-y-3 rounded-2xl border bg-card p-4" style={{ borderColor: '#E2E8F0' }}>
      <div className="flex items-center gap-2">
        <span className="text-[32px] font-extrabold tabular-nums" style={{ color: '#2D3748' }}>{rating != null ? rating.toFixed(1).replace('.', ',') : '—'}</span>
        <div>
          <Stars value={rating ?? 0} />
          <div className="text-xs" style={{ color: '#718096' }}>{reviewCount ?? 0} avaliações</div>
        </div>
      </div>
      <div className="space-y-1.5">
        {[5, 4, 3, 2, 1].map((n) => {
          const count = distribution[String(n)] ?? 0
          return (
            <div key={n} className="flex items-center gap-2 text-xs">
              <span className="w-3 tabular-nums" style={{ color: '#4A5568' }}>{n}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full" style={{ background: '#E2E8F0' }}>
                <div className="h-2 rounded-full" style={{ width: `${Math.round((count / max) * 100)}%`, background: 'linear-gradient(90deg,#FFD93D,#FB923C)' }} />
              </div>
              <span className="w-12 text-right tabular-nums" style={{ color: '#4A5568' }}>({count.toLocaleString('pt-BR')})</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function ExternalProfileCard({
  title,
  placeId,
  locality,
  administrativeArea,
  category,
  rating,
  reviewCount,
  address,
  phone,
  website,
  lat,
  lng,
  businessInfo,
  description,
}: {
  title: string
  placeId: string | null
  locality: string | null
  administrativeArea: string | null
  category: string | null
  rating: number | null
  reviewCount: number | null
  address?: string | null
  phone?: string | null
  website?: string | null
  lat?: number | null
  lng?: number | null
  businessInfo?: { logoUrl: string | null; coverUrl: string | null; claimed: boolean | null; distribution: Record<string, number> | null } | null
  description?: string | null
}) {
  const cover = useQuery({
    queryKey: ['gbp-external-cover', placeId],
    enabled: !!placeId,
    staleTime: Infinity,
    queryFn: async () => (await getGbpPlacePhotos([placeId!]))[0]?.url ?? null,
  })
  // A busca da foto é paga (Google Places), então só acontece quando a pessoa clica.
  const fetchCover = useMutation({
    mutationFn: async (id: string) => {
      await requestGbpSegmentPhotos([id])
      await cover.refetch()
    },
  })
  const [requestAccessOpen, setRequestAccessOpen] = useState(false)
  const coverUrl = businessInfo?.coverUrl ?? cover.data ?? null
  const distribution = businessInfo?.distribution ?? null
  const initial = title.trim().charAt(0).toUpperCase() || '?'
  const searchUrl = `https://www.google.com/search?q=${encodeURIComponent([title, locality].filter(Boolean).join(' '))}`
  const mapsUrl = placeId ? `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}` : null

  return (
    <section aria-label="Dados do perfil" className="overflow-hidden rounded-[32px] border bg-card shadow-lg shadow-black/5">
      <div className="relative h-[200px] bg-muted">
        {coverUrl ? (
          <img src={coverUrl} alt={`Foto de ${title}`} className="size-full object-cover" />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-1 text-xs text-muted-foreground">
            <span>Sem foto de capa</span>
            {placeId && cover.isSuccess && (
              <button type="button" className="text-primary hover:underline disabled:opacity-60" disabled={fetchCover.isPending} onClick={() => fetchCover.mutate(placeId)}>
                {fetchCover.isPending ? 'Buscando foto…' : 'Buscar foto (tem custo)'}
              </button>
            )}
            {fetchCover.isError && fetchCover.variables === placeId && <span role="alert" className="text-red-600">Não foi possível buscar a foto.</span>}
            {fetchCover.isSuccess && fetchCover.variables === placeId && cover.data === null && <span>O Google não devolveu foto para este perfil.</span>}
          </div>
        )}
        <div className="absolute -bottom-12 left-6 flex size-[100px] items-center justify-center overflow-hidden rounded-full border-4 border-card bg-muted text-3xl font-semibold shadow">
          {businessInfo?.logoUrl ? <img src={businessInfo.logoUrl} alt={`Logotipo de ${title}`} className="size-full object-cover" /> : initial}
        </div>
      </div>
      <div className="space-y-4 p-6 pt-16">
        <div>
          <h1 className="text-2xl font-extrabold" style={{ color: '#2D3748' }}>{title}</h1>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-xl font-bold tabular-nums" style={{ color: '#2D3748' }}>{rating != null ? rating.toFixed(1).replace('.', ',') : '—'}</span>
            <Stars value={rating ?? 0} />
            <span className="text-sm" style={{ color: '#718096' }}>({reviewCount ?? 0} avaliações)</span>
          </div>
          <div className="mt-1 text-base" style={{ color: '#4A5568' }}>{category ?? 'Sem categoria'}</div>
          {(locality || administrativeArea) && (
            <div className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3" aria-hidden /> {[locality, administrativeArea].filter(Boolean).join(' · ')}
            </div>
          )}
          {businessInfo?.claimed === true ? (
            <p className="mt-1.5 flex items-center gap-1 text-sm font-semibold text-[#00AA66]"><ShieldCheck className="size-3.5" aria-hidden /> Verificado</p>
          ) : businessInfo?.claimed === false ? (
            <p className="mt-1.5 text-sm text-muted-foreground">Não verificado</p>
          ) : null}
        </div>

        <div className="flex gap-2">
          <a href={searchUrl} target="_blank" rel="noreferrer" className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[20px] border px-4 py-2 text-[13px] font-medium" style={{ background: '#F7FAFC', borderColor: '#E2E8F0', color: '#4A5568' }}>
            Ver na Pesquisa <ExternalLink className="size-3" aria-hidden />
          </a>
          {mapsUrl && (
            <a href={mapsUrl} target="_blank" rel="noreferrer" className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[20px] border px-4 py-2 text-[13px] font-medium" style={{ background: '#F7FAFC', borderColor: '#E2E8F0', color: '#4A5568' }}>
              Ver no Maps <ExternalLink className="size-3" aria-hidden />
            </a>
          )}
        </div>

        {/* Botão "Solicitar acesso" (doc 24, §7.8): abre o convite para o cliente adicionar a agência como gerente. */}
        <button
          type="button"
          onClick={() => setRequestAccessOpen(true)}
          className="flex h-[46px] w-full items-center justify-center gap-2 rounded-[40px] text-[14px] font-semibold text-white shadow-[0_4px_12px_rgba(0,0,0,.1)]"
          style={{ background: 'linear-gradient(135deg,#4A5568,#2D3748)' }}
        >
          <KeyRound className="size-4" aria-hidden /> Solicitar acesso
        </button>
        <RequestAccessModal open={requestAccessOpen} onOpenChange={setRequestAccessOpen} locationTitle={title} />

        {description && <p className="text-sm leading-relaxed" style={{ color: '#4A5568' }}>{description}</p>}

        <Divider />

        <div className="space-y-2">
          {address && <InfoCard icon={MapPin} label="Endereço" value={address} />}
          {phone && <InfoCard icon={Phone} label="Telefone" value={phone} />}
          {website && <InfoCard icon={Globe} label="Website" value={website} href={website} />}
        </div>
        {lat != null && lng != null && (
          <CompetitorsMap pins={[{ lat, lng, label: title, subject: true }]} className="h-[280px] w-full overflow-hidden rounded-2xl border" />
        )}

        <DistributionCard rating={rating} reviewCount={reviewCount} distribution={distribution} />
      </div>
    </section>
  )
}
