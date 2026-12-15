import { Stack } from '@chakra-ui/react'
import { useCallback, useMemo } from 'react'
import { RiUserLine } from 'react-icons/ri'
import { useSearchParams } from 'react-router-dom'

import {
  AppContentLayout,
  CustomerSummaryWidget,
} from '@/components'
import { useShellMode } from '@/components/layout/AppLayout/useShellMode'
import {
  parseRfvParam,
  RFV_SEARCH_PARAM,
  serializeRfvParam,
} from '@/utils/customers/rfvSearchParam'

import { CustomerTableSection } from '../DetailClientsPage'

export function CustomersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rfvParam = searchParams.get(RFV_SEARCH_PARAM)
  const selectedSegmentations = useMemo(
    () => parseRfvParam(rfvParam),
    [rfvParam]
  )

  const handleSegmentationToggle = useCallback(
    (segmentation: string) => {
      setSearchParams(
        (prev) => {
          const current = parseRfvParam(prev.get(RFV_SEARCH_PARAM))
          const next = current.includes(segmentation)
            ? current.filter((s) => s !== segmentation)
            : [...current, segmentation]
          const params = new URLSearchParams(prev)
          const value = serializeRfvParam(next)
          if (value) {
            params.set(RFV_SEARCH_PARAM, value)
          } else {
            params.delete(RFV_SEARCH_PARAM)
          }
          return params
        },
        { replace: true }
      )
    },
    [setSearchParams]
  )

  const rfvClassifications = useMemo(
    () =>
      selectedSegmentations.length > 0 ? selectedSegmentations : undefined,
    [selectedSegmentations]
  )
  const phone = useShellMode() === 'phone'
  const segments = (
    <CustomerSummaryWidget
      onSegmentationToggle={handleSegmentationToggle}
      selectedSegmentations={selectedSegmentations}
    />
  )

  return (
    <AppContentLayout
      icon={<RiUserLine />}
      title="Clientes"
    >
      <Stack gap={4}>
        {phone ? null : segments}
        <CustomerTableSection
          filterExtra={phone ? segments : undefined}
          rfvClassifications={rfvClassifications}
        />
      </Stack>
    </AppContentLayout>
  )
}
