import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { getReportSettings, saveReportSettings, type ReportSettings } from '@/lib/api'

const EMPTY: ReportSettings = { agency_name: '', phone: '', website: '', email: '', address: '', logo_url: '', include_cover: true }

function SettingsForm({ initial, onDone }: { initial: ReportSettings; onDone: () => void }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState<ReportSettings>(() => ({
    ...EMPTY,
    ...Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, typeof v === 'boolean' ? v : v ?? ''])),
  }))
  const save = useMutation({
    mutationFn: () => saveReportSettings(form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-settings'] })
      onDone()
    },
  })

  const field = (key: Exclude<keyof ReportSettings, 'include_cover'>, label: string, placeholder?: string) => (
    <label className="space-y-1 text-sm" key={key}>
      <span className="font-medium">{label}</span>
      <Input value={form[key] ?? ''} placeholder={placeholder} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  )

  return (
    <>
      <div className="grid gap-3">
        {field('agency_name', 'Nome da agência', 'Sua Agência')}
        {field('phone', 'Telefone')}
        {field('email', 'E-mail')}
        {field('website', 'Site')}
        {field('address', 'Endereço')}
        {field('logo_url', 'URL do logo', 'https://…/logo.png')}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.include_cover} onChange={(e) => setForm({ ...form, include_cover: e.target.checked })} />
        Incluir capa nos PDFs
      </label>
      {save.isError && <p className="text-sm text-red-700">Não foi possível salvar. Tente novamente.</p>}
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>Cancelar</Button>
        <Button onClick={() => save.mutate()} disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar'}</Button>
      </DialogFooter>
    </>
  )
}

export function ReportSettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const settings = useQuery({ queryKey: ['report-settings'], queryFn: getReportSettings, enabled: open })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Dados da agência no relatório</DialogTitle>
          <DialogDescription>Aparecem na capa do PDF e na página pública. Deixe em branco o que não quer mostrar.</DialogDescription>
        </DialogHeader>
        {settings.data && <SettingsForm key={settings.dataUpdatedAt} initial={settings.data} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
