import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, KeyRound, Plus, ShieldCheck, Trash2, XCircle } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { createEmployee, deleteEmployee, getEmployees, setEmployeeActive, setEmployeePassword } from '@/lib/api'
import { getSession } from '@/lib/auth'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import type { Employee } from '@/types'

export default function Funcionarios() {
  const session = getSession()
  const queryClient = useQueryClient()
  const { data: employees, isLoading } = useQuery({ queryKey: ['employees'], queryFn: getEmployees })

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const [passwordTarget, setPasswordTarget] = useState<Employee | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null)

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['employees'] })

  const create = useMutation({
    mutationFn: () => createEmployee(name.trim(), email.trim(), password, isAdmin),
    onSuccess: () => {
      invalidate()
      setName('')
      setEmail('')
      setPassword('')
      setIsAdmin(false)
      setFormError(null)
    },
    onError: () => setFormError('Não foi possível cadastrar — confira se o e-mail já não está em uso.'),
  })

  const toggleActive = useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) => setEmployeeActive(id, active),
    onSuccess: invalidate,
  })

  const removeEmployee = useMutation({
    mutationFn: (id: number) => deleteEmployee(id),
    onSuccess: () => {
      invalidate()
      setDeleteTarget(null)
    },
  })

  if (!session?.is_admin) {
    return (
      <AppShell title="Funcionários" subtitle="Acesso ao sistema">
        <p className="py-12 text-center text-sm text-muted-foreground">Só administradores podem gerenciar funcionários.</p>
      </AppShell>
    )
  }

  return (
    <AppShell title="Funcionários" subtitle="Quem tem login pra entrar no sistema">
      <div className="mb-6 rounded-lg border bg-card p-4">
        <h3 className="mb-3 text-sm font-semibold">Novo funcionário</h3>
        <form
          className="grid grid-cols-1 gap-3 md:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim() && email.trim() && password.length >= 6) create.mutate()
            else setFormError('Preencha nome, e-mail e uma senha com pelo menos 6 caracteres.')
          }}
        >
          <Input placeholder="Nome" value={name} onChange={(e) => setName(e.target.value)} />
          <Input type="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input type="password" placeholder="Senha (mín. 6 caracteres)" value={password} onChange={(e) => setPassword(e.target.value)} />
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" checked={isAdmin} onChange={(e) => setIsAdmin(e.target.checked)} />
              Administrador
            </label>
            <Button type="submit" size="sm" disabled={create.isPending} className="ml-auto">
              <Plus className="size-3.5" /> Adicionar
            </Button>
          </div>
        </form>
        {formError && <p className="mt-2 text-xs text-red-600">{formError}</p>}
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>E-mail</TableHead>
              <TableHead>Nível</TableHead>
              <TableHead>Último login</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={6}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))}
            {!isLoading &&
              (employees ?? []).map((emp) => {
                const isSelf = emp.id === session.employee_id
                return (
                  <TableRow key={emp.id}>
                    <TableCell className="font-medium">{emp.name}</TableCell>
                    <TableCell className="text-muted-foreground">{emp.email}</TableCell>
                    <TableCell>
                      {emp.is_admin ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700">
                          <ShieldCheck className="size-3.5" /> Administrador
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">Funcionário</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {emp.last_login_at ? new Date(emp.last_login_at).toLocaleString('pt-BR') : 'Nunca'}
                    </TableCell>
                    <TableCell>
                      {emp.is_active ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                          <Check className="size-3" /> Ativo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-xs font-medium text-gray-600">
                          <XCircle className="size-3" /> Desativado
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => setPasswordTarget(emp)} title="Trocar senha">
                          <KeyRound className="size-3.5" /> Senha
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={toggleActive.isPending || isSelf}
                          onClick={() => toggleActive.mutate({ id: emp.id, active: !emp.is_active })}
                          title={isSelf ? 'Você não pode desativar sua própria conta' : undefined}
                        >
                          {emp.is_active ? 'Desativar' : 'Reativar'}
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          disabled={isSelf}
                          onClick={() => setDeleteTarget(emp)}
                          title={isSelf ? 'Você não pode excluir sua própria conta' : 'Excluir funcionário'}
                        >
                          <Trash2 className="size-3.5 text-red-500" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
          </TableBody>
        </Table>
      </div>

      {passwordTarget && <ChangePasswordDialog employee={passwordTarget} onClose={() => setPasswordTarget(null)} />}

      {deleteTarget && (
        <Dialog open onOpenChange={(v) => !v && setDeleteTarget(null)}>
          <DialogContent className="max-w-sm">
            <DialogTitle>Excluir funcionário</DialogTitle>
            <p className="text-sm">
              Tem certeza que quer excluir <strong>{deleteTarget.name}</strong> ({deleteTarget.email})? O login dele vai parar de funcionar
              imediatamente. Essa ação não pode ser desfeita.
            </p>
            {removeEmployee.isError && <p className="text-xs text-red-600">Não foi possível excluir.</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                Cancelar
              </Button>
              <Button
                variant="destructive"
                disabled={removeEmployee.isPending}
                onClick={() => removeEmployee.mutate(deleteTarget.id)}
              >
                {removeEmployee.isPending ? 'Excluindo...' : 'Excluir de vez'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </AppShell>
  )
}

function ChangePasswordDialog({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const [newPassword, setNewPassword] = useState('')
  const [done, setDone] = useState(false)

  const mutation = useMutation({
    mutationFn: () => setEmployeePassword(employee.id, newPassword),
    onSuccess: () => setDone(true),
  })

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogTitle>Trocar senha — {employee.name}</DialogTitle>
        {done ? (
          <>
            <p className="text-sm text-emerald-700">
              Senha alterada. Avise <strong>{employee.name}</strong> da nova senha — ele(a) vai precisar dela pra entrar de novo (a sessão
              atual dele(a), se estiver logado(a), continua valendo até expirar).
            </p>
            <div className="flex justify-end">
              <Button onClick={onClose}>Fechar</Button>
            </div>
          </>
        ) : (
          <>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Nova senha (mín. 6 caracteres)</label>
            <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoFocus />
            {mutation.isError && <p className="text-xs text-red-600">Não foi possível trocar a senha.</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={onClose}>
                Cancelar
              </Button>
              <Button disabled={newPassword.length < 6 || mutation.isPending} onClick={() => mutation.mutate()}>
                {mutation.isPending ? 'Salvando...' : 'Trocar senha'}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
