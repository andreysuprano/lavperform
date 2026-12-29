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
import { useEffect, useMemo, useState } from 'react'
import { FcGoogle } from 'react-icons/fc'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { AppContentLayout } from '@/components'
import { useAuth } from '@/context/AuthContext'
import {
  useGoogleAdsReport,
  useGoogleBusinessProfileReport,
  useGoogleMeuNegocioStatus,
  useGoogleSearchKeywords,
} from '@/hooks/queries/useGoogleMeuNegocio'
import { RechartsFrame, useRechartsTheme } from '@/hooks/useRechartsTheme'

import { GoogleAreaGate, googleErrorMessage } from '../googleArea'
import { GooglePageShell } from '../GooglePageShell'
import { parseGoogleProfileReport } from '../parseGoogleProfileReport'

function daysAgo(days: number) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date.toISOString().slice(0, 10)
}

function formatCount(value: number) {
  return value.toLocaleString('pt-BR')
}

function MetricCard({ label, value }: { label: string; value: number }) {
  return (
    <Box
      bg="bg"
      borderColor="border"
      borderRadius="lg"
      borderWidth="1px"
      p={3}
    >
      <Text
        color="fg.muted"
        fontSize="sm"
      >
        {label}
      </Text>
      <Text
        fontSize="2xl"
        fontWeight="semibold"
      >
        {formatCount(value)}
      </Text>
    </Box>
  )
}

export function GoogleReportsPage() {
  const { selectedCompany } = useAuth()
  const companyId = selectedCompany?.id ?? ''
  const status = useGoogleMeuNegocioStatus(companyId)
  const chart = useRechartsTheme()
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
  const month = endDate.slice(0, 7)
  const keywords = useGoogleSearchKeywords(
    companyId,
    month,
    month,
    requested && canLoadProfile
  )
  const parsed = useMemo(
    () => parseGoogleProfileReport(profile.data?.data),
    [profile.data?.data]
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
      if (canLoadProfile) await keywords.refetch()
      if (canLoadAds) await ads.refetch()
    } catch (err) {
      setError(googleErrorMessage(err, 'Falha ao carregar relatórios'))
    }
  }

  return (
    <AppContentLayout
      icon={<FcGoogle />}
      title="Relatórios"
    >
      <GooglePageShell wide>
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
                loading={
                  profile.isFetching || ads.isFetching || keywords.isFetching
                }
                onClick={() => {
                  void refresh()
                }}
              >
                Atualizar
              </Button>
            </Flex>
            {error ? <Text color="red.600">{error}</Text> : null}
            <Box
              bg="bg.panel"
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
                <Stack gap={4}>
                  <SimpleGrid
                    columns={{ base: 2, md: 3 }}
                    gap={3}
                  >
                    <MetricCard
                      label="Impressões"
                      value={parsed.totals.impressions}
                    />
                    <MetricCard
                      label="Busca"
                      value={parsed.totals.search}
                    />
                    <MetricCard
                      label="Maps"
                      value={parsed.totals.maps}
                    />
                    <MetricCard
                      label="Ligações"
                      value={parsed.totals.calls}
                    />
                    <MetricCard
                      label="Rotas"
                      value={parsed.totals.directions}
                    />
                    <MetricCard
                      label="Site"
                      value={parsed.totals.website}
                    />
                    <MetricCard
                      label="Mensagens"
                      value={parsed.totals.messages}
                    />
                  </SimpleGrid>
                  <RechartsFrame h="280px">
                    <ResponsiveContainer
                      height="100%"
                      width="100%"
                    >
                      <LineChart data={parsed.series}>
                        <CartesianGrid
                          stroke={chart.gridStroke}
                          strokeDasharray="3 3"
                        />
                        <XAxis dataKey="date" />
                        <YAxis allowDecimals={false} />
                        <Tooltip contentStyle={chart.tooltipStyle} />
                        <Legend />
                        <Line
                          dataKey="impressions"
                          dot={false}
                          name="Impressões"
                          stroke={chart.primary}
                          strokeWidth={2}
                          type="monotone"
                        />
                        <Line
                          dataKey="calls"
                          dot={false}
                          name="Ligações"
                          stroke="#0F9D58"
                          strokeWidth={2}
                          type="monotone"
                        />
                        <Line
                          dataKey="directions"
                          dot={false}
                          name="Rotas"
                          stroke="#F4B400"
                          strokeWidth={2}
                          type="monotone"
                        />
                        <Line
                          dataKey="website"
                          dot={false}
                          name="Site"
                          stroke="#4285F4"
                          strokeWidth={2}
                          type="monotone"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </RechartsFrame>
                  <Box>
                    <Text
                      fontWeight="semibold"
                      mb={2}
                    >
                      Palavras buscadas
                    </Text>
                    {(keywords.data?.keywords ?? []).length === 0 ? (
                      <Text color="fg.muted">
                        Nenhuma palavra buscada neste mês.
                      </Text>
                    ) : (
                      <Stack gap={2}>
                        {(keywords.data?.keywords ?? []).map((item) => (
                          <Flex
                            justify="space-between"
                            key={item.keyword}
                          >
                            <Text>{item.keyword}</Text>
                            <Text fontWeight="semibold">
                              {item.threshold
                                ? `menos de ${item.threshold}`
                                : formatCount(item.value)}
                            </Text>
                          </Flex>
                        ))}
                      </Stack>
                    )}
                  </Box>
                </Stack>
              ) : (
                <Text color="fg.muted">
                  Escolha o período e clique em Atualizar.
                </Text>
              )}
            </Box>
            <Box
              bg="bg.panel"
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
      </GooglePageShell>
    </AppContentLayout>
  )
}
