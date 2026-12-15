import { Stack } from '@chakra-ui/react'
import { LuPlug } from 'react-icons/lu'

import {
  AppContentLayout,
  CompanyIntegrationList,
  DashboardDataFreshness,
} from '@/components'

export const IntegrationPage = () => {
  return (
    <AppContentLayout
      icon={<LuPlug />}
      title="Integrações"
    >
      <Stack gap={4}>
        <DashboardDataFreshness />
        <CompanyIntegrationList />
      </Stack>
    </AppContentLayout>
  )
}
