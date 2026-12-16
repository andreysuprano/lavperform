import { Grid, Stack } from '@chakra-ui/react'
import { memo, useMemo } from 'react'
import { LuMegaphone, LuMessageCircle, LuSend, LuTarget, LuUsers } from 'react-icons/lu'

import { resolveCampaignStatus } from '@/components/features/campaigns/recurring-campaign/RecurringCampaignList/recurringCampaignList.utils'
import { useCampaigns } from '@/hooks/queries'
import type { DashCustomersInsightsProps, RecurringCampaign } from '@/types'
import {
  campaignMessagesSent,
  formatCampaignPeriod,
  formatReach,
  getContactsActions,
  getContactsHeadline,
  getLiveCampaign,
  LOW_REACH,
  reachRatio,
} from '@/utils/dashboard/homeCampaigns'
import { formatCompactCount, formatCount, newCampaignHref } from '@/utils/dashboard/homeOverview'

import { type DataSourceItem, HomeDataSources } from './HomeDataSources'
import { HomeHero } from './HomeHero'
import { HomeKpiRow, type KpiItem } from './HomeKpiRow'
import { HomeNextActions } from './HomeNextActions'
import { type CampaignsLoadState, HomeRecentCampaigns } from './HomeRecentCampaigns'
import { HOME_MAIN_GRID, REVENUE_KPI, UPCOMING_SOURCES } from './homeSources'

type HomeContactsViewProps = {
  data: DashCustomersInsightsProps
  storeName: string
  companyId: string | undefined
}

function messagesText(sent: number): string {
  return sent === 1 ? '1 mensagem enviada' : `${formatCount(sent)} mensagens enviadas`
}

function recentCampaignsCaption(count: number): string {
  if (count === 0) return 'nenhuma campanha ainda'
  if (count === 1) return 'na campanha mais recente'
  return `nas ${count} campanhas mais recentes`
}

function campaignsSource(total: number, running: number, state: CampaignsLoadState): DataSourceItem {
  const base = { id: 'campaigns', icon: LuMegaphone, title: 'Campanhas' }
  if (state === 'loading') return { ...base, status: 'active', description: 'Carregando…' }
  if (state === 'error') {
    return { ...base, status: 'active', description: 'Não foi possível carregar as campanhas agora.' }
  }
  if (total === 0) {
    return {
      ...base,
      status: 'off',
      badgeLabel: 'Nenhuma ainda',
      description: 'Crie a primeira para ver quem volta.',
      action: { label: 'Criar campanha', href: newCampaignHref([]) },
    }
  }
  const created = total === 1 ? '1 criada' : `${formatCount(total)} criadas`
  return { ...base, status: 'active', description: `${created}, ${formatCount(running)} em andamento.` }
}

const REACH_LABEL = 'Alcance da campanha no ar'

/** `live` undefined = campanhas ainda não carregadas (ou falharam); null = nenhuma no ar. */
function reachKpi(
  live: RecurringCampaign | null | undefined,
  sent: number,
  contacts: number,
  unavailableCaption: string,
): KpiItem {
  const base = { id: 'reach', label: REACH_LABEL, icon: LuTarget }
  if (live === undefined) return { ...base, value: '—', caption: unavailableCaption, muted: true }
  if (live === null) return { ...base, value: '—', caption: 'nenhuma campanha no ar', muted: true }
  const ratio = reachRatio(sent, contacts)
  return {
    ...base,
    value: formatReach(ratio),
    caption: `${formatCount(sent)} de ${formatCount(contacts)}`,
    badge: ratio < LOW_REACH ? 'Baixo' : undefined,
  }
}

/** Início de quem só tem contatos do WhatsApp: campanhas e alcance. */
function HomeContactsViewBase({ data, storeName, companyId }: HomeContactsViewProps) {
  const contacts = data.summary.leads
  const { data: campaignsData, isError } = useCampaigns(companyId)
  const campaigns = useMemo(() => campaignsData?.data ?? [], [campaignsData?.data])
  const total = campaignsData?.meta.total ?? 0
  const campaignsState: CampaignsLoadState = campaignsData ? 'ready' : isError ? 'error' : 'loading'
  const unavailableCaption = campaignsState === 'error' ? 'não foi possível carregar' : 'carregando'
  const currentYear = new Date().getFullYear()

  const live = getLiveCampaign(campaigns)
  const liveSent = live ? campaignMessagesSent(live) : 0
  const running = campaigns.filter((c) => resolveCampaignStatus(c) === 'IN_PROGRESS').length
  const totalSent = campaigns.reduce((sum, c) => sum + campaignMessagesSent(c), 0)

  const sources: DataSourceItem[] = [
    {
      id: 'whatsapp',
      icon: LuMessageCircle,
      title: 'Contatos do WhatsApp',
      status: 'active',
      description: `${formatCount(contacts)} contatos importados da sua lavanderia.`,
    },
    campaignsSource(total, running, campaignsState),
    ...UPCOMING_SOURCES,
  ]

  const kpis: KpiItem[] = [
    {
      id: 'contacts',
      label: 'Contatos na base',
      value: formatCompactCount(contacts),
      caption: 'vindos do WhatsApp da loja',
      icon: LuUsers,
      highlight: true,
    },
    {
      id: 'sent',
      label: 'Mensagens enviadas',
      value: campaignsData ? formatCompactCount(totalSent) : '—',
      caption: campaignsData ? recentCampaignsCaption(campaigns.length) : unavailableCaption,
      icon: LuSend,
    },
    reachKpi(campaignsData ? live : undefined, liveSent, contacts, unavailableCaption),
    REVENUE_KPI,
  ]

  return (
    <Stack gap={6}>
      <HomeHero
        aside={
          live
            ? {
                label: 'Campanha no ar agora',
                value: live.name,
                caption: `${messagesText(liveSent)} ${formatCampaignPeriod(live.startDate, null, currentYear)}`,
              }
            : null
        }
        eyebrow={storeName.toLocaleUpperCase('pt-BR')}
        subtitle="Sua base já está aqui. Crie uma campanha com cupom para ver quem volta."
        title={getContactsHeadline(contacts)}
      />
      <HomeDataSources items={sources} />
      <HomeKpiRow items={kpis} />
      <Grid
        alignItems="start"
        gap={4}
        templateColumns={HOME_MAIN_GRID}
      >
        <HomeRecentCampaigns
          campaigns={campaigns}
          contacts={contacts}
          status={campaignsState}
        />
        <HomeNextActions
          actions={getContactsActions(campaigns, contacts)}
          subtitle={`Para a ${storeName} começar a medir quem volta.`}
        />
      </Grid>
    </Stack>
  )
}

export const HomeContactsView = memo(HomeContactsViewBase)
