import { Star, MapPin, ExternalLink, Phone, Clock, Check } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { getGbpLocation, getGbpMediaThumbs, getGbpReviewSummaries, getGbpStarCounts } from '@/lib/api'
import { useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { CompetitorsMap } from '@/components/gbp-check/CompetitorsMap'
import { DescriptionAssistant } from '@/components/gbp-check/DescriptionAssistant'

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

export function ProfileCard({ locationId }: { locationId: number }) {
  const location = useQuery({ queryKey: ['gbp-location', locationId], queryFn: () => getGbpLocation(locationId), enabled: Number.isFinite(locationId) })
  const media = useQuery({ queryKey: ['gbp-media-thumbs', locationId], queryFn: () => getGbpMediaThumbs(locationId), enabled: Number.isFinite(locationId) })
  const summary = useQuery({ queryKey: ['gbp-review-summaries'], queryFn: getGbpReviewSummaries, enabled: Number.isFinite(locationId) })
  const stars = useQuery({ queryKey: ['gbp-star-counts', locationId], queryFn: () => getGbpStarCounts(locationId), enabled: Number.isFinite(locationId) })
  const [showHours, setShowHours] = useState(false)

  if (location.isLoading) return <Skeleton className="h-96 w-full rounded-lg" />
  // Hooks acima; os cálculos abaixo não são hooks.
  const loc = location.data
  if (!loc) return null
  const s = summary.data?.find((r) => r.gmb_location_id === locationId)
  const cover = media.data?.find((m) => m.category === 'COVER')?.thumbnail_url
  const logo = media.data?.find((m) => m.category === 'LOGO' || m.category === 'PROFILE')?.thumbnail_url
  const searchUrl = `https://www.google.com/search?q=${encodeURIComponent([loc.title, loc.locality].filter(Boolean).join(' '))}`
  const rating = s?.avg_rating ?? null
  const totalReviews = s?.total_reviews ?? 0
  const starTotal = stars.data?.length ?? 0

  return (
    <aside className="overflow-hidden rounded-[32px] border bg-card shadow-lg shadow-black/5" aria-label="Perfil da empresa">
      <div className="relative h-[200px] bg-muted">
        {cover ? (
          <img src={cover} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          <div className="flex size-full items-center justify-center text-xs text-muted-foreground">Sem foto de capa</div>
        )}
        <div className="absolute -bottom-12 left-6 flex size-[100px] items-center justify-center overflow-hidden rounded-full border-4 border-card bg-background text-3xl font-semibold shadow">
          {logo ? (
            <img src={logo} alt="" className="size-full object-cover" loading="lazy" />
          ) : (
            <span>{loc.title.slice(0, 1)}</span>
          )}
        </div>
      </div>
      <div className="space-y-4 p-6 pt-16">
        <div>
          <h1 className="text-2xl font-extrabold" style={{ color: '#2D3748' }}>{loc.title}</h1>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-xl font-bold tabular-nums" style={{ color: '#2D3748' }}>{rating != null ? rating.toFixed(1).replace('.', ',') : '—'}</span>
            <Stars value={rating ?? 0} />
            <span className="text-sm" style={{ color: '#718096' }}>({totalReviews} avaliações)</span>
          </div>
          <div className="mt-1 text-base" style={{ color: '#4A5568' }}>
            {loc.primary_category ?? 'Sem categoria'}
            {(loc.locality || loc.administrative_area) && ` • ${[loc.locality, loc.administrative_area].filter(Boolean).join(' · ')}`}
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">Selo de verificado: não disponível pela API</p>
        </div>

        <div className="flex gap-2">
          <a href={searchUrl} target="_blank" rel="noreferrer" className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[20px] border px-4 py-2 text-[13px] font-medium" style={{ background: '#F7FAFC', borderColor: '#E2E8F0', color: '#4A5568' }}>
            Ver na Pesquisa <ExternalLink className="size-3" aria-hidden />
          </a>
          {loc.maps_uri && (
            <a href={loc.maps_uri} target="_blank" rel="noreferrer" className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[20px] border px-4 py-2 text-[13px] font-medium" style={{ background: '#F7FAFC', borderColor: '#E2E8F0', color: '#4A5568' }}>
              Ver no Maps <ExternalLink className="size-3" aria-hidden />
            </a>
          )}
        </div>

        {loc.description && <p className="text-sm leading-relaxed" style={{ color: '#4A5568' }}>{loc.description}</p>}

        {/* Sugerir ou melhorar descrição (doc 25, §1.1): botão roxo logo abaixo da descrição. */}
        <DescriptionAssistant locationId={locationId} currentDescription={loc.description ?? null} />

        <Divider />

        <div className="space-y-2">
          {loc.address_lines && <InfoCard icon={MapPin} label="Endereço" value={loc.address_lines} />}
          {loc.primary_phone && <InfoCard icon={Phone} label="Telefone" value={loc.primary_phone} />}
          {/* Terceiro card: Horário de funcionamento no lugar de Website (doc 25, §1.1), com "Ver horários" por dia. */}
          <div className="flex items-start gap-2.5 rounded-2xl border p-4 text-xs" style={{ borderColor: '#E2E8F0' }}>
            <Clock className="mt-0.5 size-4 shrink-0" style={{ color: '#718096' }} aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-semibold uppercase tracking-[.5px]" style={{ color: '#718096' }}>Horário de funcionamento</div>
              {loc.regular_hours != null ? (
                <>
                  <button type="button" className="text-[13px] font-medium text-primary hover:underline" aria-expanded={showHours} onClick={() => setShowHours((v) => !v)}>
                    {showHours ? 'Ocultar horários' : 'Ver horários'}
                  </button>
                  {showHours && <HoursList hours={loc.regular_hours} />}
                </>
              ) : (
                <div className="text-[13px] font-medium" style={{ color: '#2D3748' }}>Não informado</div>
              )}
            </div>
          </div>
        </div>
        {loc.latitude != null && loc.longitude != null && (
          <CompetitorsMap pins={[{ lat: loc.latitude, lng: loc.longitude, label: loc.title, subject: true }]} className="h-[280px] w-full overflow-hidden rounded-2xl border" />
        )}

        <div className="space-y-3 rounded-2xl border bg-card p-4" style={{ borderColor: '#E2E8F0' }}>
          <div className="flex items-center gap-2">
            <span className="text-[32px] font-extrabold tabular-nums" style={{ color: '#2D3748' }}>{rating != null ? rating.toFixed(1).replace('.', ',') : '—'}</span>
            <div>
              <Stars value={rating ?? 0} />
              <div className="text-xs" style={{ color: '#718096' }}>{totalReviews} avaliações</div>
            </div>
          </div>
          <div className="space-y-1.5">
            {[5, 4, 3, 2, 1].map((n) => {
              const count = stars.data?.filter((r) => r.star_rating === n).length ?? 0
              const max = Math.max(1, starTotal)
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
      </div>
    </aside>
  )
}

const DAY_PT: Record<string, string> = {
  MONDAY: 'Segunda', TUESDAY: 'Terça', WEDNESDAY: 'Quarta', THURSDAY: 'Quinta', FRIDAY: 'Sexta', SATURDAY: 'Sábado', SUNDAY: 'Domingo',
}

function HoursList({ hours }: { hours: unknown }) {
  const periods = ((hours as { periods?: { openDay: string; openTime?: { hours?: number; minutes?: number }; closeDay?: string; closeTime?: { hours?: number; minutes?: number } }[] }) ?? {}).periods ?? []
  if (periods.length === 0) return <p className="mt-1 text-muted-foreground">Horário não informado.</p>
  const fmt = (t?: { hours?: number; minutes?: number }) => (t ? `${String(t.hours ?? 0).padStart(2, '0')}:${String(t.minutes ?? 0).padStart(2, '0')}` : '')
  return (
    <ul className="mt-2 space-y-0.5 text-muted-foreground">
      {periods.map((p, i) => (
        <li key={i}>
          {DAY_PT[p.openDay] ?? p.openDay}: {fmt(p.openTime)} – {fmt(p.closeTime)}
        </li>
      ))}
    </ul>
  )
}
