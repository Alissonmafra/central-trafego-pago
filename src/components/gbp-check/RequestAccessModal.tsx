import { useEffect, useState } from 'react'
import { Check, Copy, Mail } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const AGENCY_EMAIL_KEY = 'gbp_agency_google_email'

// Convite de acesso (doc 24, §7.8 e §8): a referência fala em "fluxo de convite OAuth", mas o Google não
// oferece um link de consentimento para Perfil da Empresa — o caminho real é o cliente adicionar a conta
// Google da agência como gerente. Esta tela monta a mensagem pronta e deixa copiar ou enviar por e-mail.
function buildMessage(locationTitle: string, agencyEmail: string) {
  const email = agencyEmail.trim() || '[e-mail da conta Google da agência]'
  return [
    `Olá! Para cuidarmos do perfil "${locationTitle}" no Google, preciso que você me adicione como gerente do Perfil da Empresa.`,
    '',
    'É rápido, veja como:',
    '1. Acesse business.google.com e entre com a conta Google do negócio.',
    '2. Abra o menu "Usuários" (ícone de pessoas).',
    '3. Clique em "Convidar usuários" e cole este e-mail:',
    `   ${email}`,
    '4. Escolha o nível de acesso "Gerente" e confirme o convite.',
    '',
    'Assim que você convidar, eu aceito e já consigo acompanhar e melhorar o perfil por aqui. Qualquer dúvida, me chama!',
  ].join('\n')
}

export function RequestAccessModal({ open, onOpenChange, locationTitle }: { open: boolean; onOpenChange: (v: boolean) => void; locationTitle: string }) {
  const [agencyEmail, setAgencyEmail] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    try {
      setAgencyEmail(localStorage.getItem(AGENCY_EMAIL_KEY) ?? '')
    } catch {
      // sem storage disponível: campo fica vazio, sem travar a tela.
    }
  }, [open])

  const message = buildMessage(locationTitle, agencyEmail)

  const saveAgencyEmail = (value: string) => {
    setAgencyEmail(value)
    try {
      localStorage.setItem(AGENCY_EMAIL_KEY, value)
    } catch {
      // idem acima.
    }
  }

  const copy = async () => {
    await navigator.clipboard.writeText(message)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  const mailtoHref = `mailto:${encodeURIComponent(clientEmail)}?subject=${encodeURIComponent(`Acesso ao Perfil da Empresa no Google — ${locationTitle}`)}&body=${encodeURIComponent(message)}`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>🔑 Solicitar acesso</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <p className="text-muted-foreground">
            O Google não tem um link de autorização para o Perfil da Empresa. O caminho é pedir para o cliente adicionar a conta Google da
            agência como gerente. Preencha os dados abaixo e envie o convite pronto.
          </p>
          <label className="block space-y-1.5" htmlFor="ra-agency-email">
            <span className="text-xs font-medium text-muted-foreground">E-mail da conta Google da agência (quem vai ser convidado)</span>
            <Input id="ra-agency-email" type="email" placeholder="contato@example.com" value={agencyEmail} onChange={(e) => saveAgencyEmail(e.target.value)} />
          </label>
          <label className="block space-y-1.5" htmlFor="ra-client-email">
            <span className="text-xs font-medium text-muted-foreground">E-mail do cliente (opcional, só para enviar por e-mail)</span>
            <Input id="ra-client-email" type="email" placeholder="cliente@empresa.com" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} />
          </label>
          <label className="block space-y-1.5" htmlFor="ra-message">
            <span className="text-xs font-medium text-muted-foreground">Mensagem</span>
            <textarea id="ra-message" readOnly value={message} rows={9} className="w-full resize-none rounded-md border bg-muted/30 p-3 text-xs leading-relaxed" />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={copy}>
              {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} {copied ? 'Copiado' : 'Copiar mensagem'}
            </Button>
            <Button variant="outline" disabled={!clientEmail.trim()} onClick={() => { window.location.href = mailtoHref }}>
              <Mail className="size-4" aria-hidden /> Enviar por e-mail
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
