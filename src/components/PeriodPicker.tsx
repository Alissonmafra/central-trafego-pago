import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { formatDateBR, PERIOD_LABELS, resolvePreset, type DateRange, type PeriodPreset } from '@/lib/period'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const PRESETS: PeriodPreset[] = ['today', 'yesterday', 'last7', 'last14', 'last30', 'thisMonth', 'lastMonth', 'thisYear', 'custom']

interface PeriodPickerProps {
  value: PeriodPreset
  onChange: (preset: PeriodPreset) => void
  compare?: boolean
  onCompareChange?: (v: boolean) => void
  showCompare?: boolean
  customRange?: DateRange
  onCustomRangeChange?: (range: DateRange) => void
}

export function PeriodPicker({
  value,
  onChange,
  compare = false,
  onCompareChange,
  showCompare = true,
  customRange,
  onCustomRangeChange,
}: PeriodPickerProps) {
  // Data real do preset selecionado, sempre visível ao lado — pra dar pra conferir na hora contra
  // o Gerenciador de Anúncios sem ter que adivinhar o que "Últimos 30 dias" significa hoje.
  const resolved = value === 'custom' ? customRange : resolvePreset(value)

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={value} onValueChange={(v) => onChange((v ?? 'last7') as PeriodPreset)}>
        <SelectTrigger className="w-44">
          <SelectValue>{(v: PeriodPreset) => PERIOD_LABELS[v]}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {PRESETS.map((p) => (
            <SelectItem key={p} value={p}>
              {PERIOD_LABELS[p]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {resolved?.start && resolved?.end && (
        <span className="whitespace-nowrap text-xs text-muted-foreground">
          {formatDateBR(resolved.start)} – {formatDateBR(resolved.end)}
        </span>
      )}

      {value === 'custom' && onCustomRangeChange && (
        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            className="h-8 w-36"
            value={customRange?.start ?? ''}
            onChange={(e) => onCustomRangeChange({ start: e.target.value, end: customRange?.end ?? e.target.value })}
          />
          <span className="text-xs text-muted-foreground">até</span>
          <Input
            type="date"
            className="h-8 w-36"
            value={customRange?.end ?? ''}
            onChange={(e) => onCustomRangeChange({ start: customRange?.start ?? e.target.value, end: e.target.value })}
          />
        </div>
      )}

      {showCompare && onCompareChange && (
        <Button
          type="button"
          variant={compare ? 'default' : 'outline'}
          size="sm"
          onClick={() => onCompareChange(!compare)}
          className={cn('whitespace-nowrap')}
        >
          Comparar com período anterior
        </Button>
      )}
    </div>
  )
}
