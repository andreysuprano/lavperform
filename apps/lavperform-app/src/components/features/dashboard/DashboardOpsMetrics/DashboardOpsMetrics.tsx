import { SimpleGrid, Skeleton } from '@chakra-ui/react'
import { memo, useMemo } from 'react'
import {
  LuCircleDollarSign,
  LuRefreshCw,
  LuShoppingCart,
} from 'react-icons/lu'

import { useAuth } from '@/context/AuthContext'
import { useDashboardPerformance } from '@/hooks/queries'
import { isSelfServiceModel } from '@/utils/dashboard/rankingDisplay'

import { MetricCard } from '../MetricCard/MetricCard'

function DashboardOpsMetricsBase() {
  const { selectedCompany } = useAuth()
  const companyId = selectedCompany?.id

  const {
    data: performance,
    isLoading: isLoadingPerformance,
    isPlaceholderData: isPlaceholderPerformance,
  } = useDashboardPerformance(companyId)

  const isLoading = isLoadingPerformance || isPlaceholderPerformance

  const showCycles = isSelfServiceModel(selectedCompany?.serviceModel)

  const cards = useMemo(
    () => {
      const items = [
      {
        id: 'daily-sales-amount',
        icon: LuCircleDollarSign,
        label: 'Vendas do dia',
        value: performance?.summary.dailySalesAmount ?? 0,
        valueType: 'currency-full' as const,
      },
      {
        id: 'daily-sales-count',
        icon: LuShoppingCart,
        label: 'Vendas do dia',
        value: performance?.summary.dailySalesCount ?? 0,
        valueType: 'number' as const,
      },
      ...(showCycles
        ? [
            {
              id: 'daily-cycle-count',
              icon: LuRefreshCw,
              label: 'Ciclos do dia',
              value: performance?.summary.dailyCycleCount ?? 0,
              valueType: 'number' as const,
            },
          ]
        : []),
    ]
      return items
    },
    [performance, showCycles]
  )

  const columns = showCycles
    ? { base: 1, sm: 2, md: 3 }
    : { base: 1, sm: 2 }

  if (isLoading) {
    return (
      <SimpleGrid
        columns={columns}
        gap={4}
        w="full"
      >
        {Array.from({ length: cards.length }).map((_, idx) => (
          <Skeleton
            height="96px"
            key={idx}
          />
        ))}
      </SimpleGrid>
    )
  }

  return (
    <SimpleGrid
      columns={columns}
      gap={4}
      w="full"
    >
      {cards.map(({ id, ...card }) => (
        <MetricCard
          key={id}
          {...card}
          size="sm"
        />
      ))}
    </SimpleGrid>
  )
}

const DashboardOpsMetrics = memo(
  DashboardOpsMetricsBase
) as typeof DashboardOpsMetricsBase

export { DashboardOpsMetrics }
