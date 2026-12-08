import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ArrowLeft } from 'lucide-react'
import { getReportSettings, saveReportSettings, type ReportSettings } from '@/lib/api'

const EMPTY: ReportSettings = { agency_name: '', phone: '', website: '', email: '', address: '', logo_url: '', include_cover: true }

// Preferências (doc 25, §17). "Contas conectadas" não tem um lugar seguro pra mostrar aqui ainda —
// a conexão com o Google é gerida fora deste painel, pela equipe técnica.
export default function GbpPreferencias() {
  const queryClient = useQueryClient()
  const settings = useQuery({ queryKey: ['report-settings'], queryFn: getReportSettings })
  const [form, setForm] = useState<ReportSettings>(EMPTY)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (settings.data) {
      setForm({
        ...EMPTY,
        ...Object.fromEntries(Object.entries(settings.data).map(([k, v]) => [k, typeof v === 'boolean' ? v : v ?? ''])),
      })
    }
  }, [settings.data])

  const save = useMutation({
    mutationFn: () => saveReportSettings(form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-settings'] })
      setSaved(true)
      window.setTimeout(() => setSaved(false), 2500)
    },
  })

  const field = (key: Exclude<keyof ReportSettings, 'include_cover'>, label: string, placeholder?: string) => (
    <label className="space-y-1 text-sm" key={key}>
      <span className="font-medium">{label}</span>
      <Input value={form[key] ?? ''} placeholder={placeholder} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  )

  return (
    <AppShell title="Preferências" subtitle="Contas conectadas e dados da agência para os relatórios">
      <Link to="/gbp" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Google Meu Negócio
      </Link>

      <div className="max-w-xl space-y-6">
        <section className="space-y-2 rounded-lg border bg-card p-4">
          <h2 className="text-sm font-semibold">Contas conectadas</h2>
          <p className="text-sm text-muted-foreground">
            A conexão com as contas do Google é gerida pela equipe técnica, fora deste painel. Se precisar conectar ou trocar uma conta, fale
            com quem administra o sistema.
          </p>
        </section>

        <section className="space-y-4 rounded-lg border bg-card p-4">
          <div>
            <h2 className="text-sm font-semibold">Preferências da agência</h2>
            <p className="text-xs text-muted-foreground">Aparecem na capa dos PDFs e no relatório público. Deixe em branco o que não quer mostrar.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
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
          <Button disabled={save.isPending} onClick={() => save.mutate()}>{save.isPending ? 'Salvando…' : saved ? 'Salvo!' : 'Salvar'}</Button>
        </section>
      </div>
    </AppShell>
  )
}
