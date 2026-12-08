import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getBusinessExplorationStatus, requestBusinessSearch } from '@/lib/api'

// "Busque negócios/leads no Google" (doc 25, §5-6): busca por palavra-chave + região, sem extensão —
// a coleta é feita pelo Google Places (busca) + DataForSEO (enriquecimento), até 20 resultados por busca.
export function BusinessSearchModal({
  open,
  onOpenChange,
  onStarted,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onStarted: (explorationId: number) => void
}) {
  const queryClient = useQueryClient()
  const [keyword, setKeyword] = useState('')
  const [locationText, setLocationText] = useState('')

  const start = useMutation({
    mutationFn: () => requestBusinessSearch({ keyword: keyword.trim(), locationText: locationText.trim() }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['business-explorations'] })
      onStarted(res.id)
      onOpenChange(false)
      setKeyword('')
      setLocationText('')
    },
  })

  const canSearch = keyword.trim().length > 0 && locationText.trim().length > 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Buscar negócios no Google</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">Palavra-chave *</span>
            <Input placeholder="Ex.: pizzaria, dentista, loja de roupas" value={keyword} onChange={(e) => setKeyword(e.target.value)} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">Região * (cidade, bairro ou endereço)</span>
            <Input placeholder="Ex.: Cidade Exemplo MG" value={locationText} onChange={(e) => setLocationText(e.target.value)} />
          </label>
          <p className="text-xs text-muted-foreground">
            Traz até 20 negócios por busca (Google Places + DataForSEO). Resultados de buscas iguais ficam em cache por 7 dias.
          </p>
          {start.isError && <p role="alert" className="text-xs text-red-600">Não foi possível iniciar a busca. Tente novamente.</p>}
          <Button className="w-full" disabled={!canSearch || start.isPending} onClick={() => start.mutate()}>
            {start.isPending ? 'Iniciando…' : 'Buscar'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// Estado "coletando" enquanto o job assíncrono roda (só leitura do banco). Passe o id apenas enquanto a busca
// estiver em andamento: ao terminar, a lista de buscas é recarregada e a tela mostra o resultado sozinha.
export function useBusinessExplorationPolling(id: number | null) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['business-exploration-status', id],
    queryFn: () => getBusinessExplorationStatus(id!),
    enabled: id !== null,
    refetchInterval: (q) => (q.state.data?.status === 'pending' || q.state.data?.status === 'running' ? 4000 : false),
  })
  const status = query.data?.status
  useEffect(() => {
    if (id !== null && (status === 'done' || status === 'error')) queryClient.invalidateQueries({ queryKey: ['business-explorations'] })
  }, [id, status, queryClient])
  return query
}
