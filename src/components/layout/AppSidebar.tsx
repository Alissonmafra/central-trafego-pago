import { useLayoutEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  FileBarChart,
  Target,
  Images,
  TrendingUp,
  Wallet,
  TriangleAlert,
  ChartNoAxesCombined,
  Brain,
  Lightbulb,
  Settings,
  Megaphone,
  UserCog,
  LogOut,
  Search,
  Activity,
  CalendarCheck,
  MessageCircle,
  MapPin,
  Calculator,
  Check,
  Filter,
  Send,
  CalendarRange,
  CalendarClock,
  Layers,
  BookOpen,
  CircleHelp,
  Compass,
  UserSearch,
  Map as MapIcon,
} from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { getAdSchedules, getGbpPostsToReview } from '@/lib/api'
import { needsAttention } from '@/lib/adSchedules'
import { getSession, logout } from '@/lib/auth'

interface NavItem {
  title: string
  to: string
  icon: React.ComponentType<{ className?: string }>
}

interface NavSection {
  label: string
  items: NavItem[]
  // Seções do Google Meu Negócio ficam destacadas como um bloco único.
  gbp?: boolean
  // Seções do Meta Ads ficam destacadas como um bloco único, em azul.
  meta?: boolean
  // Seções do Google Ads ficam destacadas como um bloco único, em âmbar.
  ads?: boolean
  // Seções do GA4 ficam destacadas como um bloco único, em roxo.
  ga4?: boolean
  // Seção de Social Media fica destacada como um bloco único, em rosa.
  social?: boolean
}

const SECTIONS: NavSection[] = [
  { label: 'Visão Geral', items: [{ title: 'Visão Geral', to: '/', icon: LayoutDashboard }] },
  {
    label: 'Relatórios',
    items: [
      { title: 'Relatórios', to: '/relatorios', icon: FileBarChart },
      { title: 'Gastos', to: '/gastos-ia', icon: Wallet },
    ],
  },
  {
    label: 'Meta Ads',
    meta: true,
    items: [
      { title: 'Clientes', to: '/clientes', icon: Users },
      { title: 'Campanhas', to: '/campanhas', icon: Target },
      { title: 'Conjuntos', to: '/conjuntos', icon: Layers },
      { title: 'Vencimentos', to: '/vencimentos', icon: CalendarClock },
      { title: 'Criativos', to: '/criativos', icon: Images },
      { title: 'Funil Sua Agência', to: '/funil-agencia', icon: Filter },
      { title: 'Performance', to: '/performance', icon: TrendingUp },
    ],
  },
  {
    label: 'Google Ads',
    ads: true,
    items: [
      { title: 'Contas Google Ads', to: '/google-ads', icon: Search },
      { title: 'Campanhas', to: '/google-ads/campanhas', icon: Target },
      { title: 'Grupos de anúncios', to: '/google-ads/grupos', icon: Layers },
    ],
  },
  { label: 'Google Meu Negócio', gbp: true, items: [{ title: 'Localizações', to: '/gbp', icon: MapPin }] },
  {
    label: 'Análise de saúde',
    gbp: true,
    items: [
      { title: 'Análise completa', to: '/gbp-check', icon: Calculator },
      { title: 'Análise manual', to: '/gbp-check/manual', icon: Check },
      { title: 'Pendências por cliente', to: '/gbp/pendencias', icon: Check },
    ],
  },
  {
    label: 'Extensão GBP Check',
    gbp: true,
    items: [
      { title: 'Pré-análise de perfil', to: '/gbp/pre-analise', icon: Search },
      { title: 'Análise de categorias', to: '/gbp/analise-categorias', icon: Search },
      { title: 'Análise de concorrentes', to: '/gbp/analise-concorrentes', icon: Users },
      { title: 'Explorar negócios', to: '/gbp/explorar', icon: MapPin },
      { title: 'Explorar por palavra-chave', to: '/gbp/explorar-negocios', icon: Compass },
      { title: 'Buscar leads', to: '/gbp/buscar-leads', icon: UserSearch },
      { title: 'Análise de avaliações', to: '/gbp/analise-avaliacoes', icon: MessageCircle },
      { title: 'Análise de postagens', to: '/gbp/analise-postagens', icon: CalendarCheck },
    ],
  },
  {
    label: 'Ranking',
    gbp: true,
    items: [
      { title: 'Ranking em grade', to: '/gbp/ranking', icon: MapPin },
      { title: 'Histórico de análises', to: '/gbp/ranking/historico', icon: FileBarChart },
    ],
  },
  {
    label: 'Métricas',
    gbp: true,
    items: [
      { title: 'Insights do perfil', to: '/gbp/metricas/insights', icon: Activity },
      { title: 'Palavras-chave', to: '/gbp/metricas/palavras-chave', icon: Search },
      { title: 'Evolução da análise', to: '/gbp/metricas/evolucao', icon: Activity },
    ],
  },
  {
    label: 'Gerenciador',
    gbp: true,
    items: [
      { title: 'Gerenciar avaliações', to: '/gbp/avaliacoes', icon: MessageCircle },
      { title: 'Respostas automáticas', to: '/gbp/respostas', icon: MessageCircle },
      { title: 'Gerenciar postagens', to: '/gbp/postagens', icon: CalendarCheck },
      { title: 'Aprovar postagens', to: '/gbp/aprovar-postagens', icon: Check },
      { title: 'Postagens do mês', to: '/gbp/postagens-do-mes', icon: CalendarCheck },
    ],
  },
  {
    label: 'Ferramentas',
    gbp: true,
    items: [
      { title: 'Relatório avançado', to: '/gbp-check/relatorio', icon: FileBarChart },
      { title: 'Relatório de desempenho', to: '/gbp/relatorio-avancado', icon: ChartNoAxesCombined },
      { title: 'Cartões de avaliação', to: '/gbp/cartoes-avaliacao', icon: Images },
      { title: 'Criar proposta', to: '/gbp/propostas', icon: Wallet },
      { title: 'Pesquisar categoria', to: '/gbp/categorias', icon: Search },
      { title: 'Gestão de locais', to: '/gbp-check/locais', icon: MapPin },
      { title: 'Estatísticas de uso', to: '/gbp-check/estatisticas', icon: Calculator },
      { title: 'Preferências', to: '/gbp/preferencias', icon: Settings },
    ],
  },
  {
    label: 'GA4',
    ga4: true,
    items: [{ title: 'Contas GA4', to: '/ga4', icon: Activity }],
  },
  {
    label: 'Social Media',
    social: true,
    items: [
      { title: 'Nova postagem', to: '/social/nova-postagem', icon: Send },
      { title: 'Planner', to: '/social/planner', icon: CalendarRange },
      { title: 'Postagens Orgânicas', to: '/programacao-conteudo', icon: CalendarCheck },
    ],
  },
  {
    label: 'Gestão',
    items: [
      { title: 'Financeiro', to: '/financeiro', icon: Wallet },
      { title: 'Alertas', to: '/alertas', icon: TriangleAlert },
      { title: 'Relatórios WhatsApp', to: '/relatorios-whatsapp', icon: MessageCircle },
      { title: 'Comparativos', to: '/comparativos', icon: ChartNoAxesCombined },
    ],
  },
  {
    label: 'Inteligência',
    items: [
      { title: 'Diagnósticos', to: '/diagnosticos', icon: Brain },
      { title: 'Oportunidades', to: '/oportunidades', icon: Lightbulb },
    ],
  },
  {
    label: 'Ajuda',
    items: [
      { title: 'Central de ajuda', to: '/ajuda', icon: CircleHelp },
      { title: 'Atlas do sistema', to: '/ajuda/atlas', icon: MapIcon },
      { title: 'Manual completo', to: '/ajuda/manual', icon: BookOpen },
    ],
  },
  { label: 'Sistema', items: [{ title: 'Configurações', to: '/configuracoes', icon: Settings }] },
]

export function AppSidebar() {
  const location = useLocation()

  // A barra lateral é montada de novo em cada página. Guarda a posição da rolagem e a restaura,
  // para que a lista não volte ao topo ao trocar de tela.
  useLayoutEffect(() => {
    const el = document.querySelector<HTMLElement>('[data-sidebar="content"]')
    if (!el) return
    const saved = Number(sessionStorage.getItem('sidebar-scroll-top') ?? 0)
    if (Number.isFinite(saved) && saved > 0) el.scrollTop = saved
    const onScroll = () => {
      try {
        sessionStorage.setItem('sidebar-scroll-top', String(el.scrollTop))
      } catch {
        // Armazenamento indisponível (modo privado): a rolagem só não é lembrada.
      }
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])
  const session = getSession()
  const toReview = useQuery({ queryKey: ['gbp-posts-review'], queryFn: getGbpPostsToReview, staleTime: 60_000, enabled: session !== null })
  const reviewCount = toReview.data?.length ?? 0
  const schedules = useQuery({ queryKey: ['ad-schedules'], queryFn: () => getAdSchedules(), staleTime: 5 * 60_000, enabled: session !== null })
  const badges: Record<string, number> = {
    '/gbp/aprovar-postagens': reviewCount,
    '/vencimentos': (schedules.data ?? []).filter((x) => needsAttention(x)).length,
  }

  const sections = session?.is_admin
    ? SECTIONS.map((s) =>
        s.label === 'Sistema' ? { ...s, items: [...s.items, { title: 'Funcionários', to: '/funcionarios', icon: UserCog }] } : s,
      )
    : SECTIONS

  // Só o item mais específico fica ativo: em /gbp/avaliacoes, "Localizações" (/gbp) não acende junto.
  const activeTo = sections
    .flatMap((s) => s.items.map((i) => i.to))
    .filter((to) => location.pathname === to || (to !== '/' && to !== '/ajuda' && location.pathname.startsWith(`${to}/`)))
    .sort((a, b) => b.length - a.length)[0]

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-1.5">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Megaphone className="size-4" />
          </div>
          <span className="font-semibold tracking-tight group-data-[collapsible=icon]:hidden">
            Sua Agência
          </span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        {sections.map((section) => (
          <SidebarGroup key={section.label} className={section.gbp ? 'mx-2 mb-2 rounded-md border-l-4 border-emerald-500 bg-emerald-500/5 py-1' : section.meta ? 'mx-2 mb-2 rounded-md border-l-4 border-blue-500 bg-blue-500/5 py-1' : section.ads ? 'mx-2 mb-2 rounded-md border-l-4 border-amber-500 bg-amber-500/5 py-1' : section.ga4 ? 'mx-2 mb-2 rounded-md border-l-4 border-violet-500 bg-violet-500/5 py-1' : section.social ? 'mx-2 mb-2 rounded-md border-l-4 border-rose-500 bg-rose-500/5 py-1' : undefined}>
            <SidebarGroupLabel className={section.gbp ? 'font-semibold text-emerald-700 dark:text-emerald-400' : section.meta ? 'font-semibold text-blue-700 dark:text-blue-400' : section.ads ? 'font-semibold text-amber-700 dark:text-amber-400' : section.ga4 ? 'font-semibold text-violet-700 dark:text-violet-400' : section.social ? 'font-semibold text-rose-700 dark:text-rose-400' : undefined}>{section.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) => {
                  const active = item.to === activeTo
                  return (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton render={<NavLink to={item.to} />} isActive={active} tooltip={item.title}>
                        <item.icon />
                        <span>{item.title}</span>
                        {(badges[item.to] ?? 0) > 0 && (
                          <span className="ml-auto rounded-full bg-red-600 px-1.5 text-[10px] font-semibold leading-4 text-white">{badges[item.to]}</span>
                        )}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      {session && (
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Sair" onClick={() => logout()}>
                <LogOut />
                <span>Sair</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      )}
    </Sidebar>
  )
}
