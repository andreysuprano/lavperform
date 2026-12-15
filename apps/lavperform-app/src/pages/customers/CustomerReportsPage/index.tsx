import { Heading, Stack, Text } from '@chakra-ui/react'
import { LuFileChartColumn } from 'react-icons/lu'

import {
  AppContentLayout,
  DashboardOpsMetrics,
  DashboardTodaySales,
  DashboardTopCustomersRank,
} from '@/components'

/** Relatórios do dia, que saíram da Início porque mudam a cada venda. */
export function CustomerReportsPage() {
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

        <DashboardTopCustomersRank />

        <DashboardTodaySales />
      </Stack>
    </AppContentLayout>
  )
}
