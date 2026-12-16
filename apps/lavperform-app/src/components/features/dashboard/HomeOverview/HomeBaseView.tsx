import { Grid, Stack } from '@chakra-ui/react'
import { memo, useMemo } from 'react'
import { LuUserPlus, LuUserRoundCheck, LuUserRoundMinus, LuUserRoundPlus, LuUsers } from 'react-icons/lu'

import type { DashCustomersInsightsProps } from '@/types'
import {
  formatCompactCount,
  formatCount,
  getBaseActions,
  getBaseGroups,
  getBaseHeadline,
  getBaseSubtitle,
  getHistoryCount,
  segmentCount,
} from '@/utils/dashboard/homeOverview'

import { HomeBaseHealth } from './HomeBaseHealth'
import { type DataSourceItem, HomeDataSources } from './HomeDataSources'
import { HomeHero } from './HomeHero'
import { HomeKpiRow, type KpiItem } from './HomeKpiRow'
import { HomeNextActions } from './HomeNextActions'
import { HOME_MAIN_GRID, REVENUE_KPI, UPCOMING_SOURCES } from './homeSources'

type HomeBaseViewProps = { data: DashCustomersInsightsProps; storeName: string }

/** Início de quem tem histórico de compra: base por momento e o que fazer. */
function HomeBaseViewBase({ data, storeName }: HomeBaseViewProps) {
  const { segments, summary } = data
  const history = getHistoryCount(segments)
  const keep = segmentCount(segments, 'nao_posso_perder')
  const leads = summary.leads

  const sources = useMemo<DataSourceItem[]>(
    () => [
      {
        id: 'customers',
        icon: LuUsers,
        title: 'Base de clientes',
        status: 'active',
        description: `${formatCount(history)} clientes com histórico de compra, separados por momento.`,
      },
      ...(leads > 0
        ? [
            {
              id: 'leads',
              icon: LuUserPlus,
              title: 'Contatos sem compra',
              status: 'active' as const,
              description: `${formatCount(leads)} contatos que ainda não lavaram na ${storeName}.`,
            },
          ]
        : []),
      ...UPCOMING_SOURCES,
    ],
    [history, leads, storeName],
  )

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
    REVENUE_KPI,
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
        eyebrow={storeName.toLocaleUpperCase('pt-BR')}
        subtitle={getBaseSubtitle(summary.activeCustomers, summary.newCustomers)}
        title={getBaseHeadline(summary.inactiveCustomers)}
      />
      <HomeDataSources items={sources} />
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
