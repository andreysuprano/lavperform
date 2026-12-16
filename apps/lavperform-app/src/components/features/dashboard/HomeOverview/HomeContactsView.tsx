import { Grid, Stack } from '@chakra-ui/react'
import { memo, useMemo } from 'react'
import { LuSend, LuTarget, LuUsers } from 'react-icons/lu'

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
import { formatCompactCount, formatCount } from '@/utils/dashboard/homeOverview'

import { HOME_MAIN_GRID } from './homeCard'
import { HomeHero } from './HomeHero'
import { HomeKpiRow, type KpiItem } from './HomeKpiRow'
import { HomeNextActions } from './HomeNextActions'
import { type CampaignsLoadState, HomeRecentCampaigns } from './HomeRecentCampaigns'

type HomeContactsViewProps = {
  data: DashCustomersInsightsProps
  storeName: string
  storeLogo?: string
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
function HomeContactsViewBase({ data, storeName, storeLogo, companyId }: HomeContactsViewProps) {
  const contacts = data.summary.leads
  const { data: campaignsData, isError } = useCampaigns(companyId)
  const campaigns = useMemo(() => campaignsData?.data ?? [], [campaignsData?.data])
  const campaignsState: CampaignsLoadState = campaignsData ? 'ready' : isError ? 'error' : 'loading'
  const unavailableCaption = campaignsState === 'error' ? 'não foi possível carregar' : 'carregando'
  const currentYear = new Date().getFullYear()

  const live = getLiveCampaign(campaigns)
  const liveSent = live ? campaignMessagesSent(live) : 0
  const totalSent = campaigns.reduce((sum, c) => sum + campaignMessagesSent(c), 0)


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
        logo={{ name: storeName, src: storeLogo }}
        subtitle="Sua base já está aqui. Crie uma campanha com cupom para ver quem volta."
        title={getContactsHeadline(contacts)}
      />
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
