import {
  Box,
  Button,
  Flex,
  Input,
  SimpleGrid,
  Stack,
  Table,
  Text,
} from '@chakra-ui/react'
import { useEffect, useState } from 'react'
import { LuChartColumn } from 'react-icons/lu'

import { AppContentLayout } from '@/components'
import { useAuth } from '@/context/AuthContext'
import {
  useGoogleAdsReport,
  useGoogleBusinessProfileReport,
  useGoogleMeuNegocioStatus,
} from '@/hooks/queries/useGoogleMeuNegocio'

import { GoogleAreaGate, googleErrorMessage } from '../googleArea'

function daysAgo(days: number) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date.toISOString().slice(0, 10)
}

function metricValue(value: unknown) {
  if (typeof value === 'number') return String(value)
  if (typeof value === 'string') return value
  return JSON.stringify(value)
}

export function GoogleReportsPage() {
  const { selectedCompany } = useAuth()
  const companyId = selectedCompany?.id ?? ''
  const status = useGoogleMeuNegocioStatus(companyId)
  const [startDate, setStartDate] = useState(daysAgo(30))
  const [endDate, setEndDate] = useState(daysAgo(1))
  const [requested, setRequested] = useState(false)
  const [error, setError] = useState('')
  const canLoadProfile = Boolean(
    status.data?.connected && status.data.selection.locationId
  )
  const canLoadAds = Boolean(
    canLoadProfile && status.data?.selection.adsCustomerId
  )
  const profile = useGoogleBusinessProfileReport(
    companyId,
    startDate,
    endDate,
    requested && canLoadProfile
  )
  const ads = useGoogleAdsReport(
    companyId,
    startDate,
    endDate,
    requested && canLoadAds
  )

  useEffect(() => {
    setRequested(false)
    setError('')
    setStartDate(daysAgo(30))
    setEndDate(daysAgo(1))
  }, [companyId])

  const gate = GoogleAreaGate({
    isError: status.isError,
    isLoading: status.isLoading,
    needLocation: true,
    status: status.data,
  })

  async function refresh() {
    setError('')
    setRequested(true)
    try {
      if (canLoadProfile) await profile.refetch()
      if (canLoadAds) await ads.refetch()
    } catch (err) {
      setError(googleErrorMessage(err, 'Falha ao carregar relatórios'))
    }
  }

  return (
    <AppContentLayout
      icon={<LuChartColumn />}
      title="Relatórios"
    >
      {gate ?? (
        <Stack gap={4}>
          <Flex
            align="end"
            gap={3}
            wrap="wrap"
          >
            <Box>
              <Text
                fontSize="sm"
                mb={1}
              >
                Início
              </Text>
              <Input
                onChange={(event) => setStartDate(event.target.value)}
                type="date"
                value={startDate}
              />
            </Box>
            <Box>
              <Text
                fontSize="sm"
                mb={1}
              >
                Fim
              </Text>
              <Input
                onChange={(event) => setEndDate(event.target.value)}
                type="date"
                value={endDate}
              />
            </Box>
            <Button
              bg="#093A58"
              color="white"
              loading={profile.isFetching || ads.isFetching}
              onClick={() => {
                void refresh()
              }}
            >
              Atualizar
            </Button>
          </Flex>
          {error ? <Text color="red.600">{error}</Text> : null}
          <Box
            borderColor="border"
            borderRadius="xl"
            borderWidth="1px"
            p={4}
          >
            <Text
              fontWeight="semibold"
              mb={3}
            >
              Google Meu Negócio
            </Text>
            {profile.data?.data ? (
              <SimpleGrid
                columns={{ base: 1, md: 3 }}
                gap={3}
              >
                {Object.entries(profile.data.data).map(([metric, value]) => (
                  <Box
                    borderColor="border"
                    borderRadius="lg"
                    borderWidth="1px"
                    key={metric}
                    p={3}
                  >
                    <Text
                      color="fg.muted"
                      fontSize="sm"
                    >
                      {metric}
                    </Text>
                    <Text fontWeight="semibold">{metricValue(value)}</Text>
                  </Box>
                ))}
              </SimpleGrid>
            ) : (
              <Text color="fg.muted">
                Escolha o período e clique em Atualizar.
              </Text>
            )}
          </Box>
          <Box
            borderColor="border"
            borderRadius="xl"
            borderWidth="1px"
            p={4}
          >
            <Text
              fontWeight="semibold"
              mb={3}
            >
              Google Ads
            </Text>
            {!status.data?.selection.adsCustomerId ? (
              <Text>Selecione a conta do Google Ads em Conexão</Text>
            ) : ads.data?.campaigns ? (
              <Table.Root size="sm">
                <Table.Header>
                  <Table.Row>
                    <Table.ColumnHeader>Campanha</Table.ColumnHeader>
                    <Table.ColumnHeader>Impressões</Table.ColumnHeader>
                    <Table.ColumnHeader>Cliques</Table.ColumnHeader>
                    <Table.ColumnHeader>Custo</Table.ColumnHeader>
                    <Table.ColumnHeader>Conversões</Table.ColumnHeader>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {ads.data.campaigns.map((campaign) => (
                    <Table.Row key={campaign.id}>
                      <Table.Cell>{campaign.name}</Table.Cell>
                      <Table.Cell>{campaign.impressions}</Table.Cell>
                      <Table.Cell>{campaign.clicks}</Table.Cell>
                      <Table.Cell>
                        {(Number(campaign.costMicros ?? 0) / 1_000_000).toFixed(
                          2
                        )}
                      </Table.Cell>
                      <Table.Cell>{campaign.conversions}</Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Root>
            ) : (
              <Text color="fg.muted">
                Escolha o período e clique em Atualizar.
              </Text>
            )}
          </Box>
        </Stack>
      )}
    </AppContentLayout>
  )
}
