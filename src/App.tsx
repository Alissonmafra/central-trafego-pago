import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TooltipProvider } from '@/components/ui/tooltip'
import { isAuthenticated } from '@/lib/auth'
import Overview from '@/pages/Overview'
import Clients from '@/pages/Clients'
import ClientDetail from '@/pages/ClientDetail'
import Campaigns from '@/pages/Campaigns'
import GoogleAds from '@/pages/GoogleAds'
import GoogleCampaigns from '@/pages/GoogleCampaigns'
import GoogleAdGroups from '@/pages/GoogleAdGroups'
import GoogleAdsAccountDetail from '@/pages/GoogleAdsAccountDetail'
import Gbp from '@/pages/Gbp'
import GbpLocationDetail from '@/pages/GbpLocationDetail'
import GbpReport from '@/pages/GbpReport'
import GbpAutoReplies from '@/pages/GbpAutoReplies'
import GbpPreAnalysis from '@/pages/GbpPreAnalysis'
import GbpCheck from '@/pages/GbpCheck'
import GbpPublicReport from '@/pages/GbpPublicReport'
import GbpAdvancedPublicReport from '@/pages/GbpAdvancedPublicReport'
import GbpReviewsPublicReport from '@/pages/GbpReviewsPublicReport'
import GbpInsightsPublicReport from '@/pages/GbpInsightsPublicReport'
import GbpManualCheck from '@/pages/GbpManualCheck'
import GbpStats from '@/pages/GbpStats'
import GbpManagedLocations from '@/pages/GbpManagedLocations'
import GbpReviews from '@/pages/GbpReviews'
import GbpPosts from '@/pages/GbpPosts'
import GbpApprovePosts from '@/pages/GbpApprovePosts'
import GbpPostsThisMonth from '@/pages/GbpPostsThisMonth'
import GbpAdvancedReport from '@/pages/GbpAdvancedReport'
import GbpRelatorio from '@/pages/GbpRelatorio'
import GbpReviewCards from '@/pages/GbpReviewCards'
import AgencyProposals from '@/pages/AgencyProposals'
import GbpRankingLocal from '@/pages/GbpRankingLocal'
import GbpExplorarNegocios from '@/pages/GbpExplorarNegocios'
import GbpPreferencias from '@/pages/GbpPreferencias'
import GbpBuscarLeads from '@/pages/GbpBuscarLeads'
import GbpRankingResultado from '@/pages/GbpRankingResultado'
import GbpPendencias from '@/pages/GbpPendencias'
import GbpCategorias from '@/pages/GbpCategorias'
import GbpMetricasPalavras from '@/pages/GbpMetricasPalavras'
import GbpMetricasEvolucao from '@/pages/GbpMetricasEvolucao'
import GbpRankingHistorico from '@/pages/GbpRankingHistorico'
import GbpRankingConsumo from '@/pages/GbpRankingConsumo'
import GbpAnalisePostagens from '@/pages/GbpAnalisePostagens'
import GbpInsights from '@/pages/GbpInsights'
import GbpAnaliseAvaliacoes from '@/pages/GbpAnaliseAvaliacoes'
import GbpExplorar from '@/pages/GbpExplorar'
import GastosIA from '@/pages/GastosIA'
import GbpAnaliseCategorias from '@/pages/GbpAnaliseCategorias'
import GbpAnaliseConcorrentes from '@/pages/GbpAnaliseConcorrentes'
import Ga4 from '@/pages/Ga4'
import Ga4AccountDetail from '@/pages/Ga4AccountDetail'
import ContentCalendar from '@/pages/ContentCalendar'
import SocialPublish from '@/pages/SocialPublish'
import SocialPlanner from '@/pages/SocialPlanner'
import Creatives from '@/pages/Creatives'
import FunilAgencia from '@/pages/FunilAgencia'
import Adsets from '@/pages/Adsets'
import AdSchedules from '@/pages/AdSchedules'
import Performance from '@/pages/Performance'
import Comparatives from '@/pages/Comparatives'
import Diagnostics from '@/pages/Diagnostics'
import Opportunities from '@/pages/Opportunities'
import Financial from '@/pages/Financial'
import Alerts from '@/pages/Alerts'
import WhatsAppReports from '@/pages/WhatsAppReports'
import Reports from '@/pages/Reports'
import PublicReport from '@/pages/PublicReport'
import Sistema from '@/pages/Sistema'
import Funcionarios from '@/pages/Funcionarios'
import Login from '@/pages/Login'
import ComingSoon from '@/pages/ComingSoon'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, retry: 1 } },
})

// A ajuda é grande e pouco usada: carrega só quando alguém abre.
const HelpHome = lazy(() => import('@/pages/help/HelpHome'))
const HelpScreen = lazy(() => import('@/pages/help/HelpScreen'))
const HelpTask = lazy(() => import('@/pages/help/HelpTask'))
const HelpAtlas = lazy(() => import('@/pages/help/HelpAtlas'))
const HelpManual = lazy(() => import('@/pages/help/HelpManual'))
const HelpGo = lazy(() => import('@/pages/help/HelpGo'))

function RequireAuth() {
  if (!isAuthenticated()) return <Navigate to="/login" replace />
  return (
    <Suspense fallback={null}>
      <Outlet />
    </Suspense>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delay={200}>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/r/:token" element={<PublicReport />} />
            <Route path="/gbp-report/:token" element={<GbpPublicReport />} />
            <Route path="/relatorio-publico/:token" element={<GbpAdvancedPublicReport />} />
            <Route path="/relatorio-avaliacoes-publico/:token" element={<GbpReviewsPublicReport />} />
            <Route path="/relatorio-insights-publico/:token" element={<GbpInsightsPublicReport />} />
            <Route element={<RequireAuth />}>
              <Route path="/" element={<Overview />} />
              <Route path="/clientes" element={<Clients />} />
              <Route path="/clientes/:id" element={<ClientDetail />} />
              <Route path="/relatorios" element={<Reports />} />
              <Route path="/campanhas" element={<Campaigns />} />
              <Route path="/google-ads" element={<GoogleAds />} />
              <Route path="/google-ads/campanhas" element={<GoogleCampaigns />} />
              <Route path="/google-ads/grupos" element={<GoogleAdGroups />} />
              <Route path="/google-ads/:id" element={<GoogleAdsAccountDetail />} />
              <Route path="/gbp" element={<Gbp />} />
              <Route path="/gbp/respostas" element={<GbpAutoReplies />} />
              <Route path="/gbp/avaliacoes" element={<GbpReviews />} />
              <Route path="/gbp/postagens" element={<GbpPosts />} />
              <Route path="/gbp/aprovar-postagens" element={<GbpApprovePosts />} />
              <Route path="/gbp/postagens-do-mes" element={<GbpPostsThisMonth />} />
              <Route path="/gbp/relatorio-avancado" element={<GbpAdvancedReport />} />
              <Route path="/gbp/cartoes-avaliacao" element={<GbpReviewCards />} />
              <Route path="/gbp/propostas" element={<AgencyProposals />} />
              <Route path="/gbp/explorar-negocios" element={<GbpExplorarNegocios />} />
              <Route path="/gbp/preferencias" element={<GbpPreferencias />} />
              <Route path="/gbp/buscar-leads" element={<GbpBuscarLeads />} />
              <Route path="/gbp/ranking" element={<GbpRankingLocal />} />
              <Route path="/gbp/ranking/historico" element={<GbpRankingHistorico />} />
              <Route path="/gbp/ranking/consumo" element={<GbpRankingConsumo />} />
              <Route path="/gbp/ranking/:id" element={<GbpRankingResultado />} />
              <Route path="/gbp/metricas/palavras-chave" element={<GbpMetricasPalavras />} />
              <Route path="/gbp/metricas/evolucao" element={<GbpMetricasEvolucao />} />
              <Route path="/gbp/metricas/insights" element={<GbpInsights />} />
              <Route path="/gbp/analise-postagens" element={<GbpAnalisePostagens />} />
              <Route path="/gbp/analise-avaliacoes" element={<GbpAnaliseAvaliacoes />} />
              <Route path="/gbp/explorar" element={<GbpExplorar />} />
              <Route path="/gastos-ia" element={<GastosIA />} />
              <Route path="/gbp/pendencias" element={<GbpPendencias />} />
              <Route path="/gbp/categorias" element={<GbpCategorias />} />
              <Route path="/gbp/analise-categorias" element={<GbpAnaliseCategorias />} />
              <Route path="/gbp/analise-concorrentes" element={<GbpAnaliseConcorrentes />} />
              <Route path="/gbp/pre-analise" element={<GbpPreAnalysis />} />
              <Route path="/gbp-check" element={<GbpCheck />} />
              <Route path="/gbp-check/manual" element={<GbpManualCheck />} />
              <Route path="/gbp-check/relatorio" element={<GbpRelatorio />} />
              <Route path="/gbp-check/estatisticas" element={<GbpStats />} />
              <Route path="/gbp-check/locais" element={<GbpManagedLocations />} />
              <Route path="/gbp/:id" element={<GbpLocationDetail />} />
              <Route path="/gbp/:id/relatorio" element={<GbpReport />} />
              <Route path="/ga4" element={<Ga4 />} />
              <Route path="/ga4/:id" element={<Ga4AccountDetail />} />
              <Route path="/programacao-conteudo" element={<ContentCalendar />} />
              <Route path="/social/nova-postagem" element={<SocialPublish />} />
              <Route path="/social/planner" element={<SocialPlanner />} />
              <Route path="/criativos" element={<Creatives />} />
              <Route path="/funil-agencia" element={<FunilAgencia />} />
              <Route path="/conjuntos" element={<Adsets />} />
              <Route path="/vencimentos" element={<AdSchedules />} />
              <Route path="/performance" element={<Performance />} />
              <Route path="/financeiro" element={<Financial />} />
              <Route path="/alertas" element={<Alerts />} />
              <Route path="/relatorios-whatsapp" element={<WhatsAppReports />} />
              <Route path="/comparativos" element={<Comparatives />} />
              <Route path="/diagnosticos" element={<Diagnostics />} />
              <Route path="/oportunidades" element={<Opportunities />} />
              <Route path="/ajuda" element={<HelpHome />} />
              <Route path="/ajuda/ir" element={<HelpGo />} />
              <Route path="/ajuda/atlas" element={<HelpAtlas />} />
              <Route path="/ajuda/manual" element={<HelpManual />} />
              <Route path="/ajuda/tela/:slug" element={<HelpScreen />} />
              <Route path="/ajuda/tarefa/:slug" element={<HelpTask />} />
              <Route path="/configuracoes" element={<Sistema />} />
              <Route path="/funcionarios" element={<Funcionarios />} />
              <Route path="*" element={<ComingSoon title="Página não encontrada" />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  )
}
