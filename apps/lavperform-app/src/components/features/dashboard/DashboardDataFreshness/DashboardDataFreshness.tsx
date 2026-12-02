import { HStack, Text } from '@chakra-ui/react'
import { LuClock } from 'react-icons/lu'

import { useAuth } from '@/context/AuthContext'
import { useDashboardDataFreshness } from '@/hooks/queries'
import { getDataFreshnessLabel } from '@/utils/dashboard/dataFreshness'

/** Selo da home: quando a última informação chegou e de onde veio. */
export function DashboardDataFreshness() {
  const { selectedCompany } = useAuth()
  const { data } = useDashboardDataFreshness(selectedCompany?.id)

  const label = getDataFreshnessLabel(data)
  if (!label) return null

  return (
    <HStack
      color="fg.muted"
      gap={1.5}
    >
      <LuClock aria-hidden />
      <Text fontSize="sm">{label}</Text>
    </HStack>
  )
}
