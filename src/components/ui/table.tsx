import * as React from "react"

import { cn } from "@/lib/utils"

function Table({ className, ...props }: React.ComponentProps<"table">) {
  // Barra de rolagem horizontal "espelhada", grudada no rodapé da JANELA — só aparece quando a
  // barra nativa do container (que fica no fim da tabela) está fora da tela. A 1ª versão (ago/2026)
  // mostrava sempre que a tabela tinha overflow horizontal, mesmo em tabelas curtas cuja barra
  // nativa já estava visível — apareciam duas juntas, redundantes, e foi removida (09/2026). A 2ª
  // versão (29/10, manhã) usava `position: sticky`, frágil com os wrappers extras ao redor de
  // <Table>, nunca ficava visível. A 3ª versão (29/10, tarde) trocou pra `position: fixed`
  // calculado via JS, mas só recalculava em "scroll"/"resize" da janela — como os dados da tabela
  // chegam depois (fetch assíncrono), o cálculo inicial via com a tabela ainda vazia/curta e nunca
  // era refeito sem o usuário rolar ou redimensionar a janela primeiro, então nunca aparecia
  // (relatado pelo Admin de novo, mesmo dia). Esta versão recalcula tudo — tamanho da tabela E
  // visibilidade — numa função só, disparada pelo ResizeObserver (cobre dado chegando) e por
  // scroll (ouvido direto no <main> que realmente rola, sem depender de bubbling/capture em window).
  const containerRef = React.useRef<HTMLDivElement>(null)
  const tableRef = React.useRef<HTMLTableElement>(null)
  const mirrorRef = React.useRef<HTMLDivElement>(null)
  const [scrollWidth, setScrollWidth] = React.useState(0)
  const [mirrorRect, setMirrorRect] = React.useState<{ left: number; width: number } | null>(null)
  const syncSourceRef = React.useRef<"container" | "mirror" | null>(null)

  React.useEffect(() => {
    const tableEl = tableRef.current
    const containerEl = containerRef.current
    if (!tableEl || !containerEl) return

    const recompute = () => {
      setScrollWidth(tableEl.scrollWidth)
      const rect = containerEl.getBoundingClientRect()
      const vh = window.innerHeight || document.documentElement.clientHeight
      const nativeHidden = rect.bottom > vh && rect.top < vh
      setMirrorRect(nativeHidden ? { left: rect.left, width: rect.width } : null)
    }

    recompute()
    const ro = new ResizeObserver(recompute)
    ro.observe(tableEl)
    ro.observe(containerEl)

    const scrollTarget = containerEl.closest("main") ?? window
    scrollTarget.addEventListener("scroll", recompute, { passive: true })
    window.addEventListener("resize", recompute)
    return () => {
      ro.disconnect()
      scrollTarget.removeEventListener("scroll", recompute)
      window.removeEventListener("resize", recompute)
    }
  }, [])

  const handleContainerScroll = () => {
    if (syncSourceRef.current === "mirror") {
      syncSourceRef.current = null
      return
    }
    if (mirrorRef.current && containerRef.current) {
      syncSourceRef.current = "container"
      mirrorRef.current.scrollLeft = containerRef.current.scrollLeft
    }
  }
  const handleMirrorScroll = () => {
    if (syncSourceRef.current === "container") {
      syncSourceRef.current = null
      return
    }
    if (mirrorRef.current && containerRef.current) {
      syncSourceRef.current = "mirror"
      containerRef.current.scrollLeft = mirrorRef.current.scrollLeft
    }
  }

  const isScrollable = mirrorRect != null && scrollWidth > mirrorRect.width + 1

  return (
    <div className="relative w-full">
      <div
        ref={containerRef}
        data-slot="table-container"
        className="relative w-full overflow-x-auto"
        onScroll={handleContainerScroll}
      >
        <table
          ref={tableRef}
          data-slot="table"
          className={cn("w-full caption-bottom text-sm", className)}
          {...props}
        />
      </div>
      {isScrollable && mirrorRect && (
        <div
          ref={mirrorRef}
          onScroll={handleMirrorScroll}
          aria-hidden="true"
          className="fixed bottom-0 z-50 overflow-x-auto overflow-y-hidden bg-background/90 backdrop-blur-sm"
          style={{ left: mirrorRect.left, width: mirrorRect.width, height: 14 }}
        >
          <div style={{ width: scrollWidth, height: 1 }} />
        </div>
      )}
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted",
        className
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
