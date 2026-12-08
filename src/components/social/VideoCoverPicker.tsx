import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { ImageIcon, Trash2, Video } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { uploadSocialMedia } from '@/lib/uploads'

// Lado maior da capa: o Instagram recomenda 1080×1920 e aceita JPEG de até 8 MB.
const COVER_MAX_SIDE = 1920
const COVER_TYPES = 'image/jpeg,image/png,image/webp'

interface VideoCoverPickerProps {
  videoFile: File
  coverUrl: string | null
  vertical: boolean
  onChange: (url: string | null) => void
  onBusyChange: (busy: boolean) => void
}

// Desenha a origem (quadro do vídeo ou imagem) num JPEG, que é o formato exigido para a capa.
function toJpeg(source: CanvasImageSource, width: number, height: number): Promise<Blob> {
  const scale = Math.min(1, COVER_MAX_SIDE / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.reject(new Error('Seu navegador não conseguiu gerar a capa.'))
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Não foi possível gerar a capa.'))), 'image/jpeg', 0.9),
  )
}

function formatTime(s: number): string {
  const m = Math.floor(s / 60)
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, '0')}`
}

export default function VideoCoverPicker({ videoFile, coverUrl, vertical, onChange, onBusyChange }: VideoCoverPickerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [src, setSrc] = useState<string | null>(null)
  const [duration, setDuration] = useState(0)
  const [time, setTime] = useState(0)
  const [seeking, setSeeking] = useState(false)
  const [unreadable, setUnreadable] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const url = URL.createObjectURL(videoFile)
    setSrc(url)
    setDuration(0)
    setTime(0)
    setUnreadable(false)
    setError(null)
    return () => URL.revokeObjectURL(url)
  }, [videoFile])

  async function save(makeBlob: () => Promise<Blob>) {
    setBusy(true)
    onBusyChange(true)
    setError(null)
    try {
      const file = new File([await makeBlob()], 'capa.jpg', { type: 'image/jpeg' })
      const { url } = await uploadSocialMedia(file, { networks: ['instagram', 'facebook'], contentType: 'feed' })
      onChange(url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar a capa.')
    } finally {
      setBusy(false)
      onBusyChange(false)
    }
  }

  function captureFrame() {
    const v = videoRef.current
    if (!v || !v.videoWidth) return
    void save(() => toJpeg(v, v.videoWidth, v.videoHeight))
  }

  function handleImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    void save(async () => {
      const bitmap = await createImageBitmap(file).catch(() => {
        throw new Error('Não foi possível abrir essa imagem. Use JPEG ou PNG.')
      })
      try {
        return await toJpeg(bitmap, bitmap.width, bitmap.height)
      } finally {
        bitmap.close()
      }
    })
  }

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div>
        <p className="text-sm font-medium">Capa do vídeo</p>
        <p className="text-[11px] text-muted-foreground">
          Escolha um momento do vídeo ou envie uma imagem pronta{vertical ? ' (ideal 1080 × 1920)' : ''}. Sem capa, a rede escolhe sozinha.
        </p>
      </div>

      <div className="flex flex-wrap gap-4">
        {!unreadable && src && (
          <div className="w-40 space-y-1">
            <p className="text-[11px] text-muted-foreground">Momento do vídeo</p>
            <video
              ref={videoRef}
              src={src}
              className="max-h-72 w-full rounded-md bg-black object-contain"
              muted
              playsInline
              preload="auto"
              onLoadedMetadata={(e) => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
              onSeeking={() => setSeeking(true)}
              onSeeked={() => setSeeking(false)}
              onError={() => setUnreadable(true)}
            />
          </div>
        )}
        {coverUrl && (
          <div className="w-40 space-y-1">
            <p className="text-[11px] text-muted-foreground">Capa escolhida</p>
            <img src={coverUrl} alt="Capa escolhida" className="max-h-72 w-full rounded-md bg-muted object-contain" />
          </div>
        )}
      </div>

      {unreadable ? (
        <p className="text-[11px] text-muted-foreground">O navegador não consegue exibir este vídeo (comum em .MOV do iPhone). Envie uma imagem como capa.</p>
      ) : (
        <div className="flex items-center gap-3">
          <input
            type="range"
            className="w-full accent-foreground"
            min={0}
            max={Math.max(0, duration - 0.05)}
            step={0.05}
            value={time}
            disabled={!duration || busy}
            aria-label="Momento do vídeo para a capa"
            onChange={(e) => {
              const t = Number(e.target.value)
              setTime(t)
              if (videoRef.current) videoRef.current.currentTime = t
            }}
          />
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{formatTime(time)}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {!unreadable && (
          <Button variant="outline" size="sm" type="button" disabled={!duration || busy || seeking} onClick={captureFrame}>
            <Video className="size-3.5" aria-hidden /> Usar este momento
          </Button>
        )}
        <label className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium hover:bg-muted ${busy ? 'pointer-events-none opacity-60' : ''}`}>
          <ImageIcon className="size-3.5" aria-hidden /> Enviar imagem
          <input type="file" accept={COVER_TYPES} className="sr-only" disabled={busy} onChange={handleImage} aria-label="Enviar imagem de capa" />
        </label>
        {coverUrl && (
          <Button variant="ghost" size="sm" type="button" disabled={busy} onClick={() => onChange(null)}>
            <Trash2 className="size-3.5" aria-hidden /> Remover capa
          </Button>
        )}
        {busy && <span className="self-center text-xs text-muted-foreground">Salvando capa…</span>}
      </div>
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
    </div>
  )
}
