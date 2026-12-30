import { lazy, type ReactNode,Suspense, useEffect } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'

import { AppLayout, LoadingState } from '@/components'
import { MorePage } from '@/components/layout/AppLayout/MorePage'
import { StoreSwitchPage } from '@/components/layout/AppLayout/StoreSwitchPage'
import { useAuth } from '@/context/AuthContext'
import { DetailClientsPage } from '@/pages/customers/DetailClientsPage'
import { RfvAttributionWindowPage } from '@/pages/customers/RfvAttributionWindowPage'
import { RequireAdmin } from '@/routes/RequireAdmin'
import { RequireDefaultTheme } from '@/routes/RequireDefaultTheme'
import {
  trafficHomePath,
  trafficRouteRedirect,
} from '@/utils/tracking/traffic-access'
import { WhitelabelRoutes } from '@/whitelabel/routes/whitelabel.routes'

// Lazy loading das páginas
const Home = lazy(() =>
  import('@/pages/dashboard/DashboardPage/').then((module) => ({
    default: module.Home,
  }))
)
const CustomersPage = lazy(() =>
  import('@/pages/customers/CustomersPage').then((module) => ({
    default: module.CustomersPage,
  }))
)
const BaseDeClientesPage = lazy(() =>
  import('@/pages/customers/BaseDeClientesPage').then((module) => ({
    default: module.BaseDeClientesPage,
  }))
)
const AudiencesPage = lazy(() =>
  import('@/pages/customers/AudiencesPage').then((module) => ({
    default: module.AudiencesPage,
  }))
)
const CustomSendListsPage = lazy(() =>
  import('@/pages/customers/CustomSendListsPage').then((module) => ({
    default: module.CustomSendListsPage,
  }))
)
const CustomerReportsPage = lazy(() =>
  import('@/pages/customers/CustomerReportsPage').then((module) => ({
    default: module.CustomerReportsPage,
  }))
)
const CustomerInsightsPage = lazy(() =>
  import('@/pages/customers/CustomerInsightsPage').then((module) => ({
    default: module.CustomerInsightsPage,
  }))
)
const CampaignIndexPage = lazy(() =>
  import('@/pages/campaign/CampaignIndexPage').then((module) => ({
    default: module.CampaignIndexPage,
  }))
)
const RecurringCampaignPage = lazy(() =>
  import('@/pages/campaign/RecurringCampaignPage').then((module) => ({
    default: module.RecurringCampaignPage,
  }))
)
const ScheduledDispatchesPage = lazy(() =>
  import('@/pages/campaign/ScheduledDispatchesPage').then((module) => ({
    default: module.ScheduledDispatchesPage,
  }))
)
const CreativesPage = lazy(() =>
  import('@/pages/campaign/CreativesPage').then((module) => ({
    default: module.CreativesPage,
  }))
)
const CouponsPage = lazy(() =>
  import('@/pages/campaign/CouponsPage').then((module) => ({
    default: module.CouponsPage,
  }))
)
const AttributionWindowPage = lazy(() =>
  import('@/pages/campaign/AttributionWindowPage').then((module) => ({
    default: module.AttributionWindowPage,
  }))
)
const ClientPage = lazy(() =>
  import('@/pages/organization/ClientPage').then((module) => ({
    default: module.ClientPage,
  }))
)
const MyPage = lazy(() =>
  import('@/pages/organization/MyPage').then((module) => ({
    default: module.MyPage,
  }))
)
const SettingsPage = lazy(() =>
  import('@/pages/settings/SettingsPage').then((module) => ({
    default: module.SettingsPage,
  }))
)
const BillingPage = lazy(() =>
  import('@/pages/settings/BillingPage').then((module) => ({
    default: module.BillingPage,
  }))
)
const WalletPage = lazy(() =>
  import('@/pages/settings/WalletPage').then((module) => ({
    default: module.WalletPage,
  }))
)
const RenitencyPage = lazy(() =>
  import('@/pages/settings/RenitencyPage').then((module) => ({
    default: module.RenitencyPage,
  }))
)
const BrandIdentityPage = lazy(() =>
  import('@/pages/settings/BrandIdentityPage').then((module) => ({
    default: module.BrandIdentityPage,
  }))
)
const SocialGeneratorPage = lazy(() =>
  import('@/pages/social/SocialGeneratorPage').then((module) => ({
    default: module.SocialGeneratorPage,
  }))
)
const SocialVariationsPage = lazy(() =>
  import('@/pages/social/SocialVariationsPage').then((module) => ({
    default: module.SocialVariationsPage,
  }))
)
const SocialPostDetailPage = lazy(() =>
  import('@/pages/social/SocialPostDetailPage').then((module) => ({
    default: module.SocialPostDetailPage,
  }))
)
const SocialEditorPage = lazy(() =>
  import('@/pages/social/SocialEditorPage').then((module) => ({
    default: module.SocialEditorPage,
  }))
)
const SocialRevisionPage = lazy(() =>
  import('@/pages/social/SocialRevisionPage').then((module) => ({
    default: module.SocialRevisionPage,
  }))
)
const SocialCalendarPage = lazy(() =>
  import('@/pages/social/SocialCalendarPage').then((module) => ({
    default: module.SocialCalendarPage,
  }))
)
const GoogleBusinessPage = lazy(() =>
  import('@/pages/social/GoogleBusinessPage').then((module) => ({
    default: module.GoogleBusinessPage,
  }))
)
const IntegrationPage = lazy(() =>
  import('@/pages/settings/IntegrationPage').then((module) => ({
    default: module.IntegrationPage,
  }))
)
const AdminIndexPage = lazy(() =>
  import('@/pages/admin/AdminIndexPage').then((module) => ({
    default: module.AdminIndexPage,
  }))
)
const AdminCompanyPage = lazy(() =>
  import('@/pages/admin/AdminCompanyPage').then((module) => ({
    default: module.AdminCompanyPage,
  }))
)
const AdminCreditsPage = lazy(() =>
  import('@/pages/admin/AdminCreditsPage').then((module) => ({
    default: module.AdminCreditsPage,
  }))
)
const AdminDefaultProductsPage = lazy(() =>
  import('@/pages/admin/AdminDefaultProductsPage').then((module) => ({
    default: module.AdminDefaultProductsPage,
  }))
)
const AdminCoursePage = lazy(() =>
  import('@/pages/admin/AdminCoursePage').then((module) => ({
    default: module.AdminCoursePage,
  }))
)
const AdminCarrouselPage = lazy(() =>
  import('@/pages/admin/AdminCarrouselPage').then((module) => ({
    default: module.AdminCarrouselPage,
  }))
)
const AdminWeekEventsPage = lazy(() =>
  import('@/pages/admin/AdminWeekEventsPage').then((module) => ({
    default: module.AdminWeekEventsPage,
  }))
)
const AdminPartnerPage = lazy(() =>
  import('@/pages/admin/partners').then((module) => ({
    default: module.AdminPartnerPage,
  }))
)
const AcademyIndexPage = lazy(() =>
  import('@/pages/academy/AcademyIndexPage').then((module) => ({
    default: module.AcademyIndexPage,
  }))
)
const AcademyCoursePage = lazy(() =>
  import('@/pages/academy/AcademyCoursePage').then((module) => ({
    default: module.AcademyCoursePage,
  }))
)
const AcademyLessonPage = lazy(() =>
  import('@/pages/academy/AcademyLessonPage').then((module) => ({
    default: module.AcademyLessonPage,
  }))
)
const ChannelsPage = lazy(() =>
  import('@/pages/channels/ChannelsPage').then((module) => ({
    default: module.ChannelsPage,
  }))
)
const WhatsAppBusinessAPIPage = lazy(() =>
  import('@/pages/channels/WhatsAppBusinessAPIPage').then((module) => ({
    default: module.WhatsAppBusinessAPIPage,
  }))
)
const FoodAdsIndexPage = lazy(() =>
  import('@/pages/foodads/FoodAdsIndexPage').then((module) => ({
    default: module.FoodAdsIndexPage,
  }))
)
const FoodAdsOverviewPage = lazy(() =>
  import('@/pages/foodads/FoodAdsOverviewPage').then((module) => ({
    default: module.FoodAdsOverviewPage,
  }))
)
const TrafficReportPage = lazy(() =>
  import('@/pages/traffic/TrafficReportPage').then((module) => ({
    default: module.TrafficReportPage,
  }))
)
const PixelPage = lazy(() =>
  import('@/pages/traffic/PixelPage').then((module) => ({
    default: module.PixelPage,
  }))
)
const TagManagerPage = lazy(() =>
  import('@/pages/traffic/TagManagerPage').then((module) => ({
    default: module.TagManagerPage,
  }))
)
const GoogleConnectionPage = lazy(() =>
  import('@/pages/google-business/GoogleConnectionPage').then((module) => ({
    default: module.GoogleConnectionPage,
  }))
)
const GoogleReportsPage = lazy(() =>
  import('@/pages/google-business/GoogleReportsPage').then((module) => ({
    default: module.GoogleReportsPage,
  }))
)
const GoogleReviewsPage = lazy(() =>
  import('@/pages/google-business/GoogleReviewsPage').then((module) => ({
    default: module.GoogleReviewsPage,
  }))
)
const GooglePostsPage = lazy(() =>
  import('@/pages/google-business/GooglePostsPage').then((module) => ({
    default: module.GooglePostsPage,
  }))
)
const MetaConnectionPage = lazy(() =>
  import('@/pages/meta-social/MetaConnectionPage').then((module) => ({
    default: module.MetaConnectionPage,
  }))
)
const MetaPostsPage = lazy(() =>
  import('@/pages/meta-social/MetaPostsPage').then((module) => ({
    default: module.MetaPostsPage,
  }))
)
const MetaComposerPage = lazy(() =>
  import('@/pages/meta-social/MetaComposerPage').then((module) => ({
    default: module.MetaComposerPage,
  }))
)
const MetaPostPage = lazy(() =>
  import('@/pages/meta-social/MetaPostPage').then((module) => ({
    default: module.MetaPostPage,
  }))
)
const MetaCalendarPage = lazy(() =>
  import('@/pages/meta-social/MetaCalendarPage').then((module) => ({
    default: module.MetaCalendarPage,
  }))
)
const FoodAdsCampaignsPage = lazy(() =>
  import('@/pages/foodads/FoodAdsCampaignsPage').then((module) => ({
    default: module.FoodAdsCampaignsPage,
  }))
)

function HomeRedirect() {
  const { selectedCompany } = useAuth()
  return (
    <Navigate
      replace
      to={trafficHomePath(selectedCompany?.permissions)}
    />
  )
}

function TrafficScreen({ children }: { children: ReactNode }) {
  const { selectedCompany } = useAuth()
  const location = useLocation()
  const redirect = trafficRouteRedirect(
    selectedCompany?.permissions,
    location.pathname
  )
  if (redirect) {
    return (
      <Navigate
        replace
        to={redirect}
      />
    )
  }
  return children
}

function LayoutWrapper() {
  const location = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [location.pathname])

  return (
    <AppLayout>
      <Suspense fallback={<LoadingState />}>
        <Outlet />
      </Suspense>
    </AppLayout>
  )
}

export function PrivateRoutes() {
  return (
    <Routes>
      <Route element={<LayoutWrapper />}>
        <Route
          element={<HomeRedirect />}
          path="/"
        />
        <Route
          element={
            <TrafficScreen>
              <TrafficReportPage />
            </TrafficScreen>
          }
          path="/trafego"
        />
        <Route
          element={
            <TrafficScreen>
              <TrafficReportPage />
            </TrafficScreen>
          }
          path="/trafego/conexao"
        />
        <Route
          element={
            <TrafficScreen>
              <PixelPage />
            </TrafficScreen>
          }
          path="/trafego/pixel"
        />
        <Route
          element={
            <TrafficScreen>
              <TagManagerPage />
            </TrafficScreen>
          }
          path="/trafego/gtm"
        />
        <Route
          element={<GoogleConnectionPage />}
          path="/google-meu-negocio"
        />
        <Route
          element={<GoogleReportsPage />}
          path="/google-meu-negocio/relatorios"
        />
        <Route
          element={<GoogleReviewsPage />}
          path="/google-meu-negocio/avaliacoes"
        />
        <Route
          element={<GooglePostsPage />}
          path="/google-meu-negocio/posts"
        />
        <Route
          element={<MetaConnectionPage />}
          path="/redes-sociais"
        />
        <Route
          element={<MetaPostsPage />}
          path="/redes-sociais/posts"
        />
        <Route
          element={<MetaComposerPage />}
          path="/redes-sociais/posts/novo"
        />
        <Route
          element={<MetaPostPage />}
          path="/redes-sociais/posts/:postId"
        />
        <Route
          element={<MetaCalendarPage />}
          path="/redes-sociais/calendario"
        />
        <Route
          element={<Home />}
          path="/dashboard"
        />
        <Route
          element={<MorePage />}
          path="/mais"
        />
        <Route
          element={<MorePage />}
          path="/mais/secao"
        />
        <Route
          element={<StoreSwitchPage />}
          path="/trocar-loja"
        />
        <Route
          element={<CustomersPage />}
          path="/customers"
        />
        <Route
          element={<BaseDeClientesPage />}
          path="/customers/CustomerBase"
        />
        <Route
          element={<CustomerReportsPage />}
          path="/customers/reports"
        />
        <Route
          element={<DetailClientsPage />}
          path="/customers/ClientDetails"
        />
        <Route
          element={<AudiencesPage />}
          path="/customers/audiences"
        />
        <Route
          element={<CustomSendListsPage />}
          path="/customers/custom-send-lists"
        />
        <Route
          element={<CustomerInsightsPage />}
          path="/customers/insights"
        />
        <Route
          element={<RfvAttributionWindowPage />}
          path="/customers/rfv-attribution"
        />
        <Route
          element={<CampaignIndexPage />}
          path="/campaigns"
        />
        <Route
          element={<RecurringCampaignPage />}
          path="/campaigns/recurring-campaigns"
        />
        <Route
          element={<CreativesPage />}
          path="/campaigns/templates"
        />
        <Route
          element={<Navigate replace to="/campaigns/templates" />}
          path="/campaigns/creatives"
        />
        <Route
          element={<ScheduledDispatchesPage />}
          path="/campaigns/scheduled-dispatches"
        />
        <Route
          element={<CouponsPage />}
          path="/campaigns/coupons"
        />
        <Route
          element={<AttributionWindowPage />}
          path="/campaigns/attribution-window"
        />
        <Route
          element={<AttributionWindowPage />}
          path="/settings/attribution-window"
        />
        <Route
          element={<RfvAttributionWindowPage />}
          path="/settings/rfv-attribution"
        />

        <Route
          element={<IntegrationPage />}
          path="/integrations"
        />
        <Route
          element={<ChannelsPage />}
          path="/channels"
        />
        <Route
          element={<WhatsAppBusinessAPIPage />}
          path="/channels/whatsapp-business-api"
        />
        <Route
          element={
            <RequireDefaultTheme>
              <FoodAdsIndexPage />
            </RequireDefaultTheme>
          }
          path="/foodads"
        />
        <Route
          element={
            <RequireDefaultTheme>
              <FoodAdsOverviewPage />
            </RequireDefaultTheme>
          }
          path="/foodads/overview"
        />
        <Route
          element={
            <RequireDefaultTheme>
              <FoodAdsCampaignsPage />
            </RequireDefaultTheme>
          }
          path="/foodads/campaigns"
        />
        <Route
          element={<AcademyIndexPage />}
          path="/academy"
        />
        <Route
          element={<AcademyCoursePage />}
          path="/academy/:courseId"
        />
        <Route
          element={<AcademyLessonPage />}
          path="/academy/:courseId/lesson/:lessonId"
        />
        <Route
          element={<SettingsPage />}
          path="/settings"
        />
        <Route
          element={<BillingPage />}
          path="/billing"
        />
        <Route
          element={<WalletPage />}
          path="/settings/wallet"
        />
        <Route
          element={<RenitencyPage />}
          path="/settings/renitency"
        />
        <Route
          element={<BrandIdentityPage />}
          path="/settings/brand-identity"
        />
        <Route
          element={<Navigate replace to="/social/generator" />}
          path="/social"
        />
        <Route
          element={<SocialGeneratorPage />}
          path="/social/generator"
        />
        <Route
          element={<SocialPostDetailPage />}
          path="/social/generator/:draftId"
        />
        <Route
          element={<SocialVariationsPage />}
          path="/social/variations/:draftId"
        />
        <Route
          element={<SocialRevisionPage />}
          path="/social/revise/:draftId/:variationId"
        />
        <Route
          element={<SocialEditorPage />}
          path="/social/editor/:draftId/:variationId"
        />
        <Route
          element={<SocialCalendarPage />}
          path="/social/calendario"
        />
        <Route
          element={<GoogleBusinessPage />}
          path="/social/google"
        />
        <Route
          element={<MyPage />}
          path="/my-page"
        />
        <Route
          element={
            <RequireAdmin>
              <AdminIndexPage />
            </RequireAdmin>
          }
          path="/admin"
        />
        <Route
          element={
            <RequireAdmin>
              <AdminCompanyPage />
            </RequireAdmin>
          }
          path="/admin/companies"
        />
        <Route
          element={
            <RequireAdmin>
              <AdminCreditsPage />
            </RequireAdmin>
          }
          path="/admin/credits"
        />
        <Route
          element={
            <RequireAdmin>
              <AdminDefaultProductsPage />
            </RequireAdmin>
          }
          path="/admin/credits/default-products"
        />
        <Route
          element={
            <RequireAdmin>
              <AdminCoursePage />
            </RequireAdmin>
          }
          path="/admin/courses"
        />
        <Route
          element={
            <RequireAdmin>
              <AdminCarrouselPage />
            </RequireAdmin>
          }
          path="/admin/carrousel"
        />
        <Route
          element={
            <RequireAdmin>
              <AdminWeekEventsPage />
            </RequireAdmin>
          }
          path="/admin/week-events"
        />
        <Route
          element={
            <RequireAdmin>
              <AdminPartnerPage />
            </RequireAdmin>
          }
          path="/admin/partners"
        />
        {/* Rotas whitelabel (só aparecem se whitelabel ativo) */}
        <Route
          element={<WhitelabelRoutes />}
          path="/whitelabel/*"
        />
      </Route>
      <Route
        element={<ClientPage />}
        path="/p/:slug/:pageSlug"
      />
      <Route
        element={<ClientPage />}
        path="/p/:slug"
      />
    </Routes>
  )
}
