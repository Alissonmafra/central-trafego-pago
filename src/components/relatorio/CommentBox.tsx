import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createReportComment, deleteReportComment, getReportComments } from '@/lib/api'

export function CommentBox({ locationId, module }: { locationId: number; module: string }) {
  const queryClient = useQueryClient()
  const key = ['report-comments', locationId]
  const comments = useQuery({ queryKey: key, queryFn: () => getReportComments(locationId), enabled: locationId > 0 })
  const mine = (comments.data ?? []).filter((c) => c.module === module)
  const [body, setBody] = useState('')

  const add = useMutation({
    mutationFn: () => createReportComment({ gmb_location_id: locationId, module, section: module, body: body.trim(), author: null }),
    onSuccess: () => {
      setBody('')
      queryClient.invalidateQueries({ queryKey: key })
    },
  })
  const remove = useMutation({
    mutationFn: (id: number) => deleteReportComment(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  })

  return (
    <div className="space-y-2 rounded-md border border-dashed p-3 print:hidden">
      <p className="text-xs font-medium text-muted-foreground">Comentário da agência (aparece no PDF abaixo desta seção)</p>
      {mine.map((c) => (
        <div key={c.id} className="flex items-start justify-between gap-2 rounded bg-muted/40 p-2 text-sm">
          <span>{c.body}</span>
          <Button size="sm" variant="ghost" onClick={() => remove.mutate(c.id)} disabled={remove.isPending}>Excluir</Button>
        </div>
      ))}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (body.trim()) add.mutate() }}>
        <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Escreva um comentário" aria-label="Comentário da agência" />
        <Button type="submit" size="sm" variant="outline" disabled={!body.trim() || add.isPending}>Adicionar</Button>
      </form>
    </div>
  )
}
