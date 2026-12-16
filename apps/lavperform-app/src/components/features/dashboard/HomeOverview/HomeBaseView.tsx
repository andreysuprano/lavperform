import { Grid, Stack } from '@chakra-ui/react'
import { memo } from 'react'
import { LuReceipt, LuUserRoundCheck, LuUserRoundMinus, LuUserRoundPlus } from 'react-icons/lu'

import type { DashCustomersInsightsProps } from '@/types'
import {
  formatCompactCount,
  formatCount,
  getBaseActions,
  getBaseGroups,
  getBaseHeadline,
  getBaseSubtitle,
  getHistoryCount,
  getTicketInsight,
  segmentCount,
} from '@/utils/dashboard/homeOverview'

import { HomeBaseHealth } from './HomeBaseHealth'
import { HOME_MAIN_GRID } from './homeCard'
import { HomeHero } from './HomeHero'
import { HomeKpiRow, type KpiItem } from './HomeKpiRow'
import { HomeNextActions } from './HomeNextActions'

type HomeBaseViewProps = { data: DashCustomersInsightsProps; storeName: string; storeLogo?: string }

/** Início de quem tem histórico de compra: base por momento e o que fazer. */
function HomeBaseViewBase({ data, storeName, storeLogo }: HomeBaseViewProps) {
  const { patterns, segments, summary } = data
  const history = getHistoryCount(segments)
  const keep = segmentCount(segments, 'nao_posso_perder')
  const leads = summary.leads
  const ticket = getTicketInsight(patterns)


  const kpis: KpiItem[] = [
    {
      id: 'active',
      label: 'Clientes ativos',
      value: formatCompactCount(summary.activeCustomers),
      caption: 'compraram recentemente',
      icon: LuUserRoundCheck,
      highlight: true,
    },
    {
      id: 'inactive',
      label: 'Para reconquistar',
      value: formatCompactCount(summary.inactiveCustomers),
      caption: 'clientes que pararam de vir',
      icon: LuUserRoundMinus,
    },
    {
      id: 'new',
      label: 'Clientes novos',
      value: formatCompactCount(summary.newCustomers),
      caption: 'entraram na base',
      icon: LuUserRoundPlus,
    },
    ...(ticket
      ? [{ id: 'ticket', label: 'Ticket médio', value: ticket.value, caption: ticket.caption, icon: LuReceipt }]
      : []),
  ]

  return (
    <Stack gap={6}>
      <HomeHero
        aside={
          keep > 0
            ? {
                label: 'Prioridade de hoje',
                value: formatCount(keep),
                caption: 'clientes que você não pode perder estão sumindo',
              }
            : null
        }
        logo={{ name: storeName, src: storeLogo }}
        subtitle={getBaseSubtitle(summary.activeCustomers, summary.newCustomers)}
        title={getBaseHeadline(summary.inactiveCustomers)}
      />
      <HomeKpiRow items={kpis} />
      <Grid
        alignItems="start"
        gap={4}
        templateColumns={HOME_MAIN_GRID}
      >
        <HomeBaseHealth
          groups={getBaseGroups(segments)}
          history={history}
        />
        <HomeNextActions
          actions={getBaseActions(segments, leads)}
          subtitle="Ações a partir da sua base de clientes."
        />
      </Grid>
    </Stack>
  )
}

export const HomeBaseView = memo(HomeBaseViewBase)
