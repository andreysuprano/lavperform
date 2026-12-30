import {
  Box,
  Button,
  Flex,
  IconButton,
  Skeleton,
  Spinner,
  Stack,
  Table,
  Text,
} from '@chakra-ui/react'
import { useMemo, useState } from 'react'
import { FcGoogle } from 'react-icons/fc'
import { LuRefreshCw } from 'react-icons/lu'
import { Link } from 'react-router-dom'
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

import {
  AppContentLayout,
  DateRangeFilter,
  type DateRangeValue,
} from '@/components'
import { useAuth } from '@/context/AuthContext'
import {
  useGoogleAdsReport,
  useGoogleBusinessProfileReport,
  useGoogleMeuNegocioStatus,
  useGoogleSearchKeywords,
} from '@/hooks/queries/useGoogleMeuNegocio'
import { RechartsFrame, useRechartsTheme } from '@/hooks/useRechartsTheme'

import { GoogleAreaGate } from '../googleArea'
import { GooglePageShell } from '../GooglePageShell'
import { parseGoogleProfileReport } from '../parseGoogleProfileReport'
import { ProfileMetrics } from './ProfileMetrics'
import { ReportError } from './ReportError'
import {
  DEFAULT_REPORT_PERIOD,
  REPORT_MAX_RANGE_DAYS,
  REPORT_PRESETS,
  reportDates,
  reportDatesLabel,
  reportMonths,
  reportMonthsLabel,
} from './reportPeriod'

function formatCount(value: number) {
  return value.toLocaleString('pt-BR')
}

function ReportFallback({
  empty,
  fallbackError,
  query,
}: {
  empty: string
  fallbackError: string
  query: {
    error?: unknown
    isError?: boolean
    isFetching: boolean
    refetch: () => unknown
  }
}) {
  if (query.isFetching) {
    return (
      <Stack
        aria-label="Carregando relatório"
        gap={2}
        role="status"
      >
        <Skeleton h={6} />
        <Skeleton h={6} />
        <Skeleton
          h={6}
          w="60%"
        />
      </Stack>
    )
  }
  if (query.isError) {
    return (
      <ReportError
        error={query.error}
        onRetry={() => {
          void query.refetch()
        }}
        title={fallbackError}
      />
    )
  }
  return <Text color="fg.muted">{empty}</Text>
}

export function GoogleReportsPage() {
  const { selectedCompany } = useAuth()
  const companyId = selectedCompany?.id ?? ''
  const status = useGoogleMeuNegocioStatus(companyId)
  const chart = useRechartsTheme()
  const [period, setPeriod] = useState<DateRangeValue>(DEFAULT_REPORT_PERIOD)
  const { startDate, endDate } = reportDates(period)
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
    canLoadProfile
  )
  const ads = useGoogleAdsReport(
    companyId,
    startDate,
    endDate,
    canLoadAds
  )
  const months = reportMonths(startDate, endDate)
  const keywords = useGoogleSearchKeywords(
    companyId,
    months.startMonth,
    months.endMonth,
    canLoadProfile
  )
  const monthsLabel =
    keywords.data?.startMonth && keywords.data.endMonth
      ? reportMonthsLabel(keywords.data.startMonth, keywords.data.endMonth)
      : keywords.isError
        ? ''
        : months.label
  const parsed = useMemo(
    () => parseGoogleProfileReport(profile.data?.data),
    [profile.data?.data]
  )

  const gate = GoogleAreaGate({
    isError: status.isError,
    isLoading: status.isLoading,
    needLocation: true,
    status: status.data,
  })

  const isFetching =
    profile.isFetching || ads.isFetching || keywords.isFetching

  function refresh() {
    if (canLoadProfile) {
      void profile.refetch()
      void keywords.refetch()
    }
    if (canLoadAds) void ads.refetch()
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
              align={{ base: 'flex-start', sm: 'center' }}
              direction={{ base: 'column-reverse', sm: 'row' }}
              gap={{ base: 2, sm: 3 }}
              justify="space-between"
              wrap="wrap"
            >
              {period.kind === 'preset' ? (
                <Text
                  color="fg.muted"
                  fontSize="sm"
                >
                  {reportDatesLabel(startDate, endDate)}
                </Text>
              ) : null}
              <Flex
                align="center"
                direction={{ base: 'row-reverse', sm: 'row' }}
                gap={2}
                ml={{ sm: 'auto' }}
              >
                <IconButton
                  aria-label="Atualizar relatórios"
                  color="fg.muted"
                  disabled={isFetching}
                  onClick={refresh}
                  rounded="lg"
                  size="sm"
                  title="Atualizar relatórios"
                  variant="ghost"
                >
                  {isFetching ? <Spinner size="sm" /> : <LuRefreshCw />}
                </IconButton>
                <DateRangeFilter
                  colorPalette="brand"
                  maxRangeDays={REPORT_MAX_RANGE_DAYS}
                  onChange={setPeriod}
                  presets={REPORT_PRESETS}
                  value={period}
                />
              </Flex>
            </Flex>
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
                  <ProfileMetrics totals={parsed.totals} />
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
                    <Flex
                      align="baseline"
                      columnGap={2}
                      mb={2}
                      wrap="wrap"
                    >
                      <Text fontWeight="semibold">Palavras buscadas</Text>
                      <Text
                        color="fg.muted"
                        fontSize="sm"
                      >
                        {monthsLabel}
                      </Text>
                    </Flex>
                    {(keywords.data?.keywords ?? []).length === 0 ? (
                      <ReportFallback
                        empty="O Google ainda não tem palavras buscadas para este período."
                        fallbackError="Não foi possível mostrar as palavras buscadas"
                        query={keywords}
                      />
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
                <ReportFallback
                  empty="Sem dados do perfil neste período."
                  fallbackError="Não foi possível carregar o relatório do perfil"
                  query={profile}
                />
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
                <Stack
                  align="flex-start"
                  gap={3}
                >
                  <Text color="fg.muted">
                    Selecione a conta do Google Ads em Conexão
                  </Text>
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                  >
                    <Link to="/google-meu-negocio">Ir para Conexão</Link>
                  </Button>
                </Stack>
              ) : ads.data?.campaigns?.length === 0 ? (
                <Text color="fg.muted">
                  Nenhuma campanha com dados neste período.
                </Text>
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
                <ReportFallback
                  empty="Sem dados do Google Ads neste período."
                  fallbackError="Não foi possível mostrar os dados do Google Ads"
                  query={ads}
                />
              )}
            </Box>
          </Stack>
        )}
      </GooglePageShell>
    </AppContentLayout>
  )
}
