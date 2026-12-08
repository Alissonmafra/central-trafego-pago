import { Navigate, useSearchParams } from 'react-router-dom'
import { articleForPath, helpPath } from '@/help/data'

// Botão "?" do topo: descobre o guia da tela de onde a pessoa veio.
export default function HelpGo() {
  const [params] = useSearchParams()
  const a = articleForPath(params.get('rota') ?? '')
  return <Navigate to={a ? helpPath(a.slug) : '/ajuda'} replace />
}
