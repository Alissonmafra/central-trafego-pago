import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import QRCode from 'qrcode'
import { ArrowLeft, Download, Image as ImageIcon, Printer, X } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { getGbpClientGeo } from '@/lib/api'

// Google aceita este link para abrir direto a caixa de avaliação do local.
const reviewUrlFor = (placeId: string) =>
  `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId.trim())}`

const PLACE_ID_RE = /^[A-Za-z0-9_-]{20,}$/

// Cores do cartão: faixa nas 4 cores do Google, nos dois lados (identidade do cartão, não da ferramenta de referência).
const BAND_COLORS = ['#2E9E4F', '#2F6FED', '#F5A623', '#E03E3E']
const SIDE = 64

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

// Ícone simples de celular com um mini QR na tela (em vez de uma ilustração de mão, mais fácil de desenhar com fidelidade no canvas).
function drawPhoneIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const w = size * 0.56
  const h = size
  const x = cx - w / 2
  const y = cy - h / 2
  ctx.save()
  ctx.strokeStyle = '#1a1a1a'
  ctx.lineWidth = size * 0.045
  ctx.lineJoin = 'round'
  drawRoundedRect(ctx, x, y, w, h, size * 0.12)
  ctx.stroke()
  const pad = size * 0.1
  const qSize = w - pad * 2
  const qx = x + pad
  const qy = y + pad * 1.4
  const cell = qSize / 5
  ctx.fillStyle = '#1a1a1a'
  const pattern = [
    [1, 1, 1, 0, 1],
    [1, 0, 1, 0, 1],
    [1, 1, 1, 0, 0],
    [0, 0, 1, 1, 1],
    [1, 0, 0, 1, 0],
  ]
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      if (pattern[row][col]) ctx.fillRect(qx + col * cell, qy + row * cell, cell, cell)
    }
  }
  ctx.fillRect(x + w / 2 - size * 0.025, y + h - size * 0.1, size * 0.05, size * 0.035)
  ctx.restore()
}

export default function GbpReviewCards() {
  const locations = useQuery({ queryKey: ['gbp-client-geo'], queryFn: getGbpClientGeo })
  const [locationId, setLocationId] = useState<number | null>(null)
  const [placeId, setPlaceId] = useState('')
  const [customTitle, setCustomTitle] = useState('')
  const [footerText, setFooterText] = useState('Volte sempre!')
  const [logoUrl, setLogoUrl] = useState<string | null>(null)
  // Ao escolher o local, preenche o Place ID salvo nele.
  const pickLocation = (id: number) => {
    setLocationId(id)
    const l = (locations.data ?? []).find((x) => x.id === id)
    setPlaceId(l?.place_id ?? '')
    setCustomTitle(l?.title ?? '')
  }
  const [qr, setQr] = useState<{ url: string; dataUrl: string } | null>(null)
  const [cardDataUrl, setCardDataUrl] = useState<string | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const selected = locations.data?.find((l) => l.id === (locationId ?? locations.data?.[0]?.id))
  const effectivePlaceId = placeId || selected?.place_id || ''
  const trimmed = effectivePlaceId.trim()
  const validPlaceId = PLACE_ID_RE.test(trimmed)
  const url = useMemo(() => (validPlaceId ? reviewUrlFor(trimmed) : null), [trimmed, validPlaceId])
  const title = customTitle.trim() || selected?.title || ''
  // Só vale o QR gerado para o link atual; enquanto o novo não chega, nada é exibido.
  const qrDataUrl = url && qr?.url === url ? qr.dataUrl : null

  useEffect(() => {
    if (!url) return
    let cancelled = false
    QRCode.toDataURL(url, { margin: 1, width: 640, color: { dark: '#111111', light: '#ffffff' } })
      .then((dataUrl) => { if (!cancelled) setQr({ url, dataUrl }) })
      .catch(() => { if (!cancelled) setQr(null) })
    return () => { cancelled = true }
  }, [url])

  // Logo do cliente: só fica no navegador, não é enviada a lugar nenhum — serve só para desenhar o cartão.
  const handleLogoFile = (file: File | undefined) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setLogoUrl(typeof reader.result === 'string' ? reader.result : null)
    reader.readAsDataURL(file)
  }

  // Desenha o cartão digital (PNG), no modelo com faixas coloridas, estrelas, selo "Escaneie o QR CODE" e logo do cliente.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !qrDataUrl) return
    let cancelled = false

    async function draw() {
      const ctx = canvas!.getContext('2d')
      if (!ctx) return
      const W = 1080
      const H = 1350
      canvas!.width = W
      canvas!.height = H

      const [qrImg, logoImg] = await Promise.all([
        loadImage(qrDataUrl!),
        logoUrl ? loadImage(logoUrl).catch(() => null) : Promise.resolve(null),
      ])
      if (cancelled) return

      // fundo e moldura
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, W, H)
      ctx.strokeStyle = '#E2E8F0'
      ctx.lineWidth = 2
      ctx.strokeRect(1, 1, W - 2, H - 2)

      // faixas coloridas nas duas bordas
      const bandH = H / BAND_COLORS.length
      BAND_COLORS.forEach((color, i) => {
        ctx.fillStyle = color
        ctx.fillRect(0, i * bandH, SIDE, bandH)
        ctx.fillRect(W - SIDE, i * bandH, SIDE, bandH)
      })

      const cx = W / 2
      ctx.textAlign = 'center'

      // título
      ctx.fillStyle = '#1a1a1a'
      ctx.font = '700 52px system-ui, sans-serif'
      ctx.fillText('Avalie o nosso atendimento', cx, 190)
      ctx.font = '800 72px system-ui, sans-serif'
      ctx.fillText('no GOOGLE', cx, 272)
      ctx.font = '600 46px system-ui, sans-serif'
      ctx.fillStyle = '#4b5563'
      ctx.fillText(title || 'meu negócio', cx, 330, W - SIDE * 2 - 100)

      // estrelas
      ctx.fillStyle = '#FBBF24'
      ctx.font = '64px system-ui, sans-serif'
      ctx.fillText('★ ★ ★ ★ ★', cx, 410)

      // caixa pontilhada do QR
      const qrBoxSize = 620
      const qrBoxX = cx - qrBoxSize / 2
      const qrBoxY = 460
      ctx.save()
      ctx.setLineDash([14, 10])
      ctx.strokeStyle = '#1a1a1a'
      ctx.lineWidth = 4
      drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 24)
      ctx.stroke()
      ctx.restore()
      const qrSize = qrBoxSize - 80
      ctx.drawImage(qrImg, cx - qrSize / 2, qrBoxY + 40, qrSize, qrSize)

      // selo "Escaneie o QR CODE"
      const pillY = qrBoxY + qrBoxSize + 36
      const pillW = 420
      const pillH = 70
      ctx.fillStyle = '#F5C84C'
      drawRoundedRect(ctx, cx - pillW / 2, pillY, pillW, pillH, pillH / 2)
      ctx.fill()
      ctx.fillStyle = '#1a1a1a'
      ctx.font = '700 34px system-ui, sans-serif'
      ctx.fillText('ESCANEIE O QR CODE', cx, pillY + 45)

      // logo circular (cliente) + ícone de celular
      const rowY = pillY + pillH + 140
      const logoR = 95
      const logoCx = cx - 160
      if (logoImg) {
        ctx.save()
        ctx.beginPath()
        ctx.arc(logoCx, rowY, logoR, 0, Math.PI * 2)
        ctx.closePath()
        ctx.clip()
        const scale = Math.max((logoR * 2) / logoImg.width, (logoR * 2) / logoImg.height)
        const iw = logoImg.width * scale
        const ih = logoImg.height * scale
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(logoCx - logoR, rowY - logoR, logoR * 2, logoR * 2)
        ctx.drawImage(logoImg, logoCx - iw / 2, rowY - ih / 2, iw, ih)
        ctx.restore()
        ctx.beginPath()
        ctx.arc(logoCx, rowY, logoR, 0, Math.PI * 2)
        ctx.lineWidth = 6
        ctx.strokeStyle = '#E03E3E'
        ctx.stroke()
      } else {
        ctx.beginPath()
        ctx.arc(logoCx, rowY, logoR, 0, Math.PI * 2)
        ctx.fillStyle = '#F7FAFC'
        ctx.fill()
        ctx.lineWidth = 6
        ctx.strokeStyle = '#E03E3E'
        ctx.stroke()
        ctx.fillStyle = '#94A3B8'
        ctx.font = '600 28px system-ui, sans-serif'
        ctx.fillText('sua logo', logoCx, rowY + 10)
      }
      drawPhoneIcon(ctx, cx + 160, rowY, 170)

      // rodapé
      ctx.fillStyle = '#1a1a1a'
      ctx.font = '700 48px system-ui, sans-serif'
      ctx.fillText(footerText || 'Volte sempre!', cx, rowY + 190)

      if (!cancelled) setCardDataUrl(canvas!.toDataURL('image/png'))
    }

    draw()
    return () => { cancelled = true }
  }, [qrDataUrl, title, footerText, logoUrl])

  const downloadPng = () => {
    canvasRef.current?.toBlob((blob) => {
      if (!blob) return
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `avaliacao-${(selected?.title ?? 'local').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`
      a.click()
      URL.revokeObjectURL(a.href)
    }, 'image/png')
  }

  return (
    <AppShell title="Cartões de avaliação" subtitle="QR code para o cliente avaliar direto no Google">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground print:hidden">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      {locations.isLoading && <Skeleton className="h-72 w-full rounded-lg" />}

      {!locations.isLoading && (
        <div className="grid gap-6 lg:grid-cols-[360px_1fr] print:block">
          <section className="space-y-4 print:hidden" aria-label="Configuração">
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Local</span>
              <select
                className="h-9 w-full rounded-md border bg-background px-2"
                value={selected?.id ?? ''}
                onChange={(e) => pickLocation(Number(e.target.value))}
              >
                {(locations.data ?? []).map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
              </select>
            </label>

            <label className="block space-y-1 text-sm">
              <span className="font-medium">Place ID do local</span>
              <input
                className="h-9 w-full rounded-md border bg-background px-2 font-mono text-xs"
                value={effectivePlaceId}
                onChange={(e) => setPlaceId(e.target.value)}
                placeholder="ChIJ..."
                spellCheck={false}
                autoComplete="off"
              />
              <span className="block text-xs text-muted-foreground">
                {trimmed === '' ? 'Cole o Place ID. Ele não é salvo.' : validPlaceId ? 'Place ID válido.' : 'Formato inválido. Confira o valor copiado.'}
              </span>
            </label>

            <label className="block space-y-1 text-sm">
              <span className="font-medium">Nome no cartão (opcional)</span>
              <Input value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} placeholder={selected?.title ?? 'Nome personalizado…'} />
            </label>

            <label className="block space-y-1 text-sm">
              <span className="font-medium">Texto final</span>
              <Input value={footerText} onChange={(e) => setFooterText(e.target.value)} placeholder="Volte sempre!" />
            </label>

            <div className="space-y-1.5">
              <span className="block text-sm font-medium">Logo do cliente (opcional)</span>
              <div className="flex items-center gap-2">
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-sm font-medium hover:bg-muted">
                  <ImageIcon className="size-3.5" aria-hidden /> Escolher imagem
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => handleLogoFile(e.target.files?.[0])} />
                </label>
                {logoUrl && (
                  <button type="button" className="inline-flex size-9 items-center justify-center rounded-md border text-muted-foreground hover:bg-muted" aria-label="Remover logo" onClick={() => setLogoUrl(null)}>
                    <X className="size-3.5" aria-hidden />
                  </button>
                )}
              </div>
              <span className="block text-xs text-muted-foreground">Fica só no seu navegador; não é enviada a lugar nenhum.</span>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={downloadPng} disabled={!url}>
                <Download className="size-3.5" aria-hidden /> Baixar PNG digital
              </Button>
              <Button size="sm" variant="outline" onClick={() => window.print()} disabled={!url}>
                <Printer className="size-3.5" aria-hidden /> Imprimir cartão
              </Button>
            </div>
            {url && <p className="break-all text-xs text-muted-foreground">Link: {url}</p>}
          </section>

          <section className="space-y-4" aria-label="Prévia do cartão">
            {!url && (
              <div className="flex h-72 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground print:hidden">
                Informe o Place ID para gerar o QR code.
              </div>
            )}
            {url && qrDataUrl && (
              <>
                <canvas ref={canvasRef} className="mx-auto h-auto w-full max-w-[420px] rounded-lg border print:hidden" aria-label="Prévia do cartão digital" />
                {/* Versão para impressão: A4, o próprio PNG do cartão. Largura em vez de altura fixa
                 * (180mm) para caber com folga mesmo com as margens padrão do diálogo de impressão —
                 * usar altura fixa perto do limite da página cortava o cartão (bug relatado 2026-10-29). */}
                {cardDataUrl && (
                  <div className="hidden print:flex print:justify-center">
                    <img src={cardDataUrl} alt="Cartão de avaliação" className="w-[180mm]" />
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </AppShell>
  )
}
