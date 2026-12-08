import { positionColor } from '@/lib/ranking/local-spec'
import type { GridCell } from '@/lib/ranking/local-analysis'

export function downloadGridPng(cells: GridCell[], size: number, title: string, fileName: string) {
  const canvas = document.createElement('canvas')
  const width = 900
  const top = 90
  const cellSize = (width - 40) / size
  canvas.width = width
  canvas.height = top + cellSize * size + 20
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#111827'
  ctx.font = '600 22px system-ui, sans-serif'
  ctx.fillText(title, 20, 40)
  ctx.font = '14px system-ui, sans-serif'
  ctx.fillStyle = '#6b7280'
  ctx.fillText('Posição do negócio em cada ponto da grade (20+ = fora do top 20)', 20, 64)
  for (const c of cells) {
    const cx = 20 + c.col * cellSize + cellSize / 2
    const cy = top + c.row * cellSize + cellSize / 2
    const r = cellSize * 0.42
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fillStyle = positionColor(c.rank)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.font = `600 ${Math.max(10, Math.round(cellSize * 0.32))}px system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(c.rank == null || c.rank > 20 ? '20+' : String(c.rank), cx, cy)
  }
  const a = document.createElement('a')
  a.href = canvas.toDataURL('image/png')
  a.download = fileName
  a.click()
}
