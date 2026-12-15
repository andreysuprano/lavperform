import { Grid, Stack } from '@chakra-ui/react'
import { memo, useMemo } from 'react'
import { LuMegaphone, LuMessageCircle, LuSend, LuTarget, LuUsers } from 'react-icons/lu'

import { resolveCampaignStatus } from '@/components/features/campaigns/recurring-campaign/RecurringCampaignList/recurringCampaignList.utils'
import { useCampaigns } from '@/hooks/queries'
import type { DashCustomersInsightsProps } from '@/types'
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
import { HomeRecentCampaigns } from './HomeRecentCampaigns'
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

function campaignsSource(
  total: number,
  running: number,
  state: 'loading' | 'error' | 'ready',
): DataSourceItem {
  const base = { id: 'campaigns', icon: LuMegaphone, title: 'Campanhas' }
  if (state === 'loading') return { ...base, status: 'active', description: 'Carregando…' }
  if (state === 'error') {
    return { ...base, status: 'active', description: 'Não foi possível carregar as campanhas agora.' }
  }
  if (total === 0) {
    return {
      ...base,
      status: 'off',
      description: 'Nenhuma ainda.',
      action: { label: 'Criar campanha', href: newCampaignHref([]) },
    }
  }
  const created = total === 1 ? '1 criada' : `${formatCount(total)} criadas`
  return { ...base, status: 'active', description: `${created}, ${formatCount(running)} em andamento.` }
}

/** Início de quem só tem contatos do WhatsApp: campanhas e alcance. */
function HomeContactsViewBase({ data, storeName, companyId }: HomeContactsViewProps) {
  const contacts = data.summary.leads
  const { data: campaignsData, isError } = useCampaigns(companyId)
  const campaigns = useMemo(() => campaignsData?.data ?? [], [campaignsData?.data])
  const total = campaignsData?.meta.total ?? 0
  const campaignsState = campaignsData ? 'ready' : isError ? 'error' : 'loading'
  const currentYear = new Date().getFullYear()

  const live = getLiveCampaign(campaigns)
  const liveSent = live ? campaignMessagesSent(live) : 0
  const liveReach = reachRatio(liveSent, contacts)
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
      caption: campaignsData ? recentCampaignsCaption(campaigns.length) : 'carregando',
      icon: LuSend,
    },
    live
      ? {
          id: 'reach',
          label: 'Alcance da campanha no ar',
          value: formatReach(liveReach),
          caption: `${formatCount(liveSent)} de ${formatCount(contacts)}`,
          icon: LuTarget,
          badge: liveReach < LOW_REACH ? 'Baixo' : undefined,
        }
      : {
          id: 'reach',
          label: 'Alcance da campanha no ar',
          value: '—',
          caption: 'nenhuma campanha no ar',
          icon: LuTarget,
          muted: true,
        },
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
