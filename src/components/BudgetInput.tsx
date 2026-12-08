import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, Pencil, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { updateMonthlyBudget } from '@/lib/api'
import { formatMetricValue } from '@/lib/metrics'

interface BudgetInputProps {
  accountId: number
  value: number | null
  currency?: string
  /** Por padrão salva no ad_accounts (Meta). Passe uma função própria pra outras origens (ex: Google Ads). */
  onSave?: (accountId: number, value: number | null) => Promise<unknown>
  /** Query keys pra invalidar após salvar. Padrão: as usadas pelo Financeiro do Meta. */
  invalidateKeys?: (string | number)[][]
}

export function BudgetInput({
  accountId,
  value,
  currency,
  onSave = updateMonthlyBudget,
  invalidateKeys = [['accounts-financial'], ['account-financial', accountId]],
}: BudgetInputProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value !== null ? String(value) : '')
  const queryClient = useQueryClient()

  const mutation = useMutation({
    mutationFn: (v: number | null) => onSave(accountId, v),
    onSuccess: () => {
      for (const key of invalidateKeys) queryClient.invalidateQueries({ queryKey: key })
      setEditing(false)
    },
  })

  if (editing) {
    return (
      <div className="flex items-center gap-1">
        <Input
          type="number"
          step="0.01"
          className="h-7 w-24 text-xs"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          autoFocus
        />
        <Button
          size="icon-xs"
          variant="ghost"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate(draft.trim() === '' ? null : Number(draft))}
        >
          <Check className="size-3.5" />
        </Button>
        <Button size="icon-xs" variant="ghost" onClick={() => setEditing(false)}>
          <X className="size-3.5" />
        </Button>
      </div>
    )
  }

  return (
    <button
      type="button"
      className="group flex items-center gap-1.5 text-left hover:underline"
      onClick={() => {
        setDraft(value !== null ? String(value) : '')
        setEditing(true)
      }}
    >
      <span>{value !== null ? formatMetricValue(value, 'currency', currency) : 'Não configurado'}</span>
      <Pencil className="size-3 text-muted-foreground opacity-0 group-hover:opacity-100" />
    </button>
  )
}
