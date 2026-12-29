import { Button, Card, SimpleGrid, Stack, Text } from '@chakra-ui/react'
import { memo, useMemo } from 'react'
import { Link as RouterLink } from 'react-router-dom'

import { useAuth } from '@/context/AuthContext'
import {
  useGoogleBusinessProfileReport,
  useGoogleMeuNegocioStatus,
} from '@/hooks/queries/useGoogleMeuNegocio'
import { parseGoogleProfileReport } from '@/pages/google-business/parseGoogleProfileReport'

import { HomeSectionTitle, useHomeCardProps } from './homeCard'

function daysAgo(days: number) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date.toISOString().slice(0, 10)
}

function formatCount(value: number) {
  return value.toLocaleString('pt-BR')
}

function HomeGoogleCardBase() {
  const { selectedCompany } = useAuth()
  const companyId = selectedCompany?.id ?? ''
  const cardProps = useHomeCardProps()
  const status = useGoogleMeuNegocioStatus(companyId)
  const startDate = daysAgo(30)
  const endDate = daysAgo(1)
  const ready = Boolean(
    status.data?.connected && status.data.selection.locationId
  )
  const report = useGoogleBusinessProfileReport(
    companyId,
    startDate,
    endDate,
    ready
  )
  const parsed = useMemo(
    () => parseGoogleProfileReport(report.data?.data),
    [report.data?.data]
  )

  if (status.isLoading || !status.data?.configured) return null

  if (!status.data.connected) {
    return (
      <Card.Root
        size="sm"
        {...cardProps}
      >
        <Card.Body
          gap={3}
          p={{ base: 4, md: 5 }}
        >
          <HomeSectionTitle
            subtitle="Veja impressões, ligações, rotas e cliques no site da sua loja."
            title="Conecte o Google Meu Negócio"
          />
          <Button
            alignSelf="flex-start"
            asChild
            bg="#093A58"
            color="white"
          >
            <RouterLink to="/google-meu-negocio">Conectar Google</RouterLink>
          </Button>
        </Card.Body>
      </Card.Root>
    )
  }

  if (!status.data.selection.locationId) {
    return (
      <Card.Root
        size="sm"
        {...cardProps}
      >
        <Card.Body
          gap={3}
          p={{ base: 4, md: 5 }}
        >
          <HomeSectionTitle
            subtitle="Falta escolher o perfil da loja para mostrar os números."
            title="Google Meu Negócio"
          />
          <Button
            alignSelf="flex-start"
            asChild
            variant="outline"
          >
            <RouterLink to="/google-meu-negocio">Escolher perfil</RouterLink>
          </Button>
        </Card.Body>
      </Card.Root>
    )
  }

  const items = [
    { label: 'Impressões', value: parsed.totals.impressions },
    { label: 'Ligações', value: parsed.totals.calls },
    { label: 'Rotas', value: parsed.totals.directions },
    { label: 'Site', value: parsed.totals.website },
  ]

  return (
    <Card.Root
      size="sm"
      {...cardProps}
    >
      <Card.Body
        gap={4}
        p={{ base: 4, md: 5 }}
      >
        <HomeSectionTitle
          subtitle="Últimos 30 dias"
          title="Google Meu Negócio"
        />
        <SimpleGrid
          columns={{ base: 2, md: 4 }}
          gap={3}
        >
          {items.map((item) => (
            <Stack
              gap={0}
              key={item.label}
            >
              <Text
                color="fg.muted"
                fontSize="sm"
              >
                {item.label}
              </Text>
              <Text
                fontSize="xl"
                fontWeight="semibold"
              >
                {report.data ? formatCount(item.value) : '—'}
              </Text>
            </Stack>
          ))}
        </SimpleGrid>
        <Button
          alignSelf="flex-start"
          asChild
          size="sm"
          variant="outline"
        >
          <RouterLink to="/google-meu-negocio/relatorios">
            Ver relatórios
          </RouterLink>
        </Button>
      </Card.Body>
    </Card.Root>
  )
}

export const HomeGoogleCard = memo(HomeGoogleCardBase)
