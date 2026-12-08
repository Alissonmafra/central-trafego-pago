import { useState } from 'react'
import { Maximize2 } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import type { Box } from '@/help/data'

export interface ImageMark { n: number; label: string; box: Box }

function Picture({ src, alt, w, h, marks, active, eager }: { src: string; alt: string; w: number; h: number; marks: ImageMark[]; active?: number | null; eager?: boolean }) {
  return (
    <div className="relative overflow-hidden">
      <img src={src} alt={alt} width={w} height={h} loading={eager ? 'eager' : 'lazy'} className="block h-auto w-full" />
      {marks.map((m) => {
        const [x, y, bw, bh] = m.box
        const on = active === m.n
        return (
          <div key={m.n} aria-hidden>
            <div
              className={`pointer-events-none absolute rounded border-2 transition-colors ${on ? 'border-red-600 bg-red-600/15' : 'border-red-500/70'}`}
              style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${bw * 100}%`, height: `${bh * 100}%` }}
            />
            <span
              className={`pointer-events-none absolute flex size-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[11px] font-bold text-white shadow ring-2 ring-white ${on ? 'scale-125 bg-red-700' : 'bg-red-600'}`}
              style={{ left: `${Math.max(1.5, x * 100)}%`, top: `${Math.max(1.5, y * 100)}%` }}
            >
              {m.n}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** Foto da tela com a numeração dos passos por cima; clique para ampliar. */
export function AnnotatedImage({ src, alt, w, h, marks = [], active, caption, eager }: { src: string; alt: string; w: number; h: number; marks?: ImageMark[]; active?: number | null; caption?: string; eager?: boolean }) {
  const [zoom, setZoom] = useState(false)
  return (
    <figure className="break-inside-avoid">
      <button type="button" onClick={() => setZoom(true)} className="group relative block w-full overflow-hidden rounded-lg border bg-muted text-left" aria-label={`Ampliar imagem: ${alt}`}>
        <Picture src={src} alt={alt} w={w} h={h} marks={marks} active={active} eager={eager} />
        <span className="absolute right-2 top-2 rounded-md bg-background/90 p-1.5 opacity-0 shadow transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 print:hidden">
          <Maximize2 className="size-4" aria-hidden />
        </span>
      </button>
      {caption && <figcaption className="mt-1.5 text-xs text-muted-foreground">{caption}</figcaption>}
      <Dialog open={zoom} onOpenChange={setZoom}>
        <DialogContent className="max-h-[94vh] max-w-[min(96vw,1400px)] overflow-auto p-3">
          <DialogTitle className="pr-8 text-sm">{alt}</DialogTitle>
          <Picture src={src} alt={alt} w={w} h={h} marks={marks} active={active} />
        </DialogContent>
      </Dialog>
    </figure>
  )
}
