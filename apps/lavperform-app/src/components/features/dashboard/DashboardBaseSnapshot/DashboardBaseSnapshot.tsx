import { Heading, SimpleGrid, Skeleton, Stack, Text } from '@chakra-ui/react'
import { memo, useCallback } from 'react'
import {
  LuUserRoundCheck,
  LuUserRoundMinus,
  LuUserRoundPlus,
  LuUsers,
} from 'react-icons/lu'
import { useNavigate } from 'react-router-dom'

import { CustomerSummaryWidget } from '@/components/features/customers/CustomerSummaryWidget/CustomerSummaryWidget'
import { useAuth } from '@/context/AuthContext'
import { useDashboardCustomers } from '@/hooks/queries'
import { customersHrefForSegment } from '@/utils/customers/rfvSearchParam'

import { MetricCard } from '../MetricCard/MetricCard'

const GRID_COLUMNS = { base: 1, sm: 2, lg: 4 }

/** Retrato da base na Início: números que não dependem das vendas do dia. */
function DashboardBaseSnapshotBase() {
  const { selectedCompany } = useAuth()
  const navigate = useNavigate()
  const { data, isLoading, isError } = useDashboardCustomers(
    selectedCompany?.id
  )

  const handleSegmentClick = useCallback(
    (segmentation: string) => {
      navigate(customersHrefForSegment(segmentation))
    },
    [navigate]
  )

  const renderNumbers = () => {
    if (isLoading) {
      return (
        <SimpleGrid
          columns={GRID_COLUMNS}
          gap={4}
          w="full"
        >
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton
              height="96px"
              key={idx}
            />
          ))}
        </SimpleGrid>
      )
    }

    if (isError || !data) {
      return (
        <Text
          color="fg.muted"
          fontSize="sm"
        >
          Não foi possível carregar a base agora.
        </Text>
      )
    }

    const cards = [
      { icon: LuUsers, label: 'Total de clientes', value: data.totalCustomers },
      {
        icon: LuUserRoundCheck,
        label: 'Clientes ativos',
        value: data.activeCustomers,
      },
      {
        icon: LuUserRoundMinus,
        label: 'Reconquista',
        value: data.inactiveCustomers,
      },
      { icon: LuUserRoundPlus, label: 'Novos', value: data.newCustomers },
    ]

    return (
      <SimpleGrid
        columns={GRID_COLUMNS}
        gap={4}
        w="full"
      >
        {cards.map((card) => (
          <MetricCard
            icon={card.icon}
            key={card.label}
            label={card.label}
            size="sm"
            value={card.value ?? 0}
            valueType="number"
          />
        ))}
      </SimpleGrid>
    )
  }

  return (
    <Stack gap={3}>
      <Stack gap={0.5}>
        <Heading
          fontWeight="semibold"
          size="md"
        >
          Sua base hoje
        </Heading>
        <Text
          color="fg.muted"
          fontSize="sm"
        >
          Quem são seus clientes e em que momento cada um está.
        </Text>
      </Stack>
      {renderNumbers()}
      <Stack gap={2}>
        <Text
          color="fg.muted"
          fontSize="xs"
          fontWeight="medium"
          letterSpacing="0.04em"
          textTransform="uppercase"
        >
          Segmentação RFV
        </Text>
        <CustomerSummaryWidget onSegmentationToggle={handleSegmentClick} />
      </Stack>
    </Stack>
  )
}

const DashboardBaseSnapshot = memo(
  DashboardBaseSnapshotBase
) as typeof DashboardBaseSnapshotBase

export { DashboardBaseSnapshot }
