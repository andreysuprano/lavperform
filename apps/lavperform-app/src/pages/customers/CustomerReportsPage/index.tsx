import { Heading, Stack, Text } from '@chakra-ui/react'
import { LuFileChartColumn } from 'react-icons/lu'

import {
  AppContentLayout,
  DashboardOpsMetrics,
  DashboardTodaySales,
  DashboardTopCustomersRank,
  IncentivizedSalesCard,
} from '@/components'
import { useAuth } from '@/context/AuthContext'

/** Relatórios do dia, que saíram da Início porque mudam a cada venda. */
export function CustomerReportsPage() {
  const { selectedCompany } = useAuth()

  return (
    <AppContentLayout
      icon={<LuFileChartColumn />}
      title="Relatórios"
    >
      <Stack gap={8}>
        <Stack gap={3}>
          <Stack gap={0.5}>
            <Heading
              fontWeight="semibold"
              size="md"
            >
              Resumo do dia
            </Heading>
            <Text
              color="fg.muted"
              fontSize="sm"
            >
              Números que importam agora na operação.
            </Text>
          </Stack>
          <DashboardOpsMetrics />
        </Stack>

        {selectedCompany?.showIncentivizedSales === true ? (
          <IncentivizedSalesCard />
        ) : null}

        <DashboardTopCustomersRank />

        <DashboardTodaySales />
      </Stack>
    </AppContentLayout>
  )
}
