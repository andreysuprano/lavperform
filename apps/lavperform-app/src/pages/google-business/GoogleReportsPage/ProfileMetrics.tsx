import { Box, Flex, Grid, Icon, SimpleGrid, Stack, Text } from '@chakra-ui/react'
import type { IconType } from 'react-icons'
import {
  LuEye,
  LuGlobe,
  LuMapPin,
  LuMessageCircle,
  LuNavigation,
  LuPhone,
  LuSearch,
} from 'react-icons/lu'

import type { GoogleProfileTotals } from '../parseGoogleProfileReport'

type Metric = {
  key: keyof GoogleProfileTotals
  label: string
  description: string
  icon: IconType
  palette: string
  /** Mostra quanto o item representa do total de impressões. */
  share?: boolean
  /** Mostra a divisão entre celular e computador. */
  devices?: boolean
}

const GROUPS: Array<{ title: string; metrics: Metric[] }> = [
  {
    title: 'Quem encontrou sua loja',
    metrics: [
      {
        key: 'impressions',
        label: 'Impressões',
        description: 'Visualizações do perfil somando Busca e Maps.',
        icon: LuEye,
        palette: 'cyan',
        devices: true,
      },
      {
        key: 'search',
        label: 'Busca',
        description: 'Visualizações nos resultados da Pesquisa Google.',
        icon: LuSearch,
        palette: 'purple',
        share: true,
      },
      {
        key: 'maps',
        label: 'Maps',
        description: 'Visualizações do perfil no Google Maps.',
        icon: LuMapPin,
        palette: 'red',
        share: true,
      },
    ],
  },
  {
    title: 'O que os clientes fizeram',
    metrics: [
      {
        key: 'calls',
        label: 'Ligações',
        description: 'Cliques no botão de ligar do perfil.',
        icon: LuPhone,
        palette: 'green',
      },
      {
        key: 'directions',
        label: 'Rotas',
        description: 'Pedidos de rota para chegar até a loja.',
        icon: LuNavigation,
        palette: 'orange',
      },
      {
        key: 'website',
        label: 'Site',
        description: 'Cliques no link do site que aparece no perfil.',
        icon: LuGlobe,
        palette: 'blue',
      },
      {
        key: 'messages',
        label: 'Mensagens',
        description: 'Cliques no botão de mensagem, como o WhatsApp.',
        icon: LuMessageCircle,
        palette: 'teal',
      },
    ],
  },
]

function MetricCard({
  metric,
  totals,
}: {
  metric: Metric
  totals: GoogleProfileTotals
}) {
  const value = totals[metric.key]
  const searchPercent =
    totals.impressions > 0
      ? Math.round((totals.search / totals.impressions) * 100)
      : 0
  // O complemento evita que Busca e Maps somem 99% ou 101%.
  const percent =
    metric.share && totals.impressions > 0
      ? metric.key === 'search'
        ? searchPercent
        : 100 - searchPercent
      : null
  const showDevices = Boolean(metric.devices) && totals.impressions > 0
  const hasFooter = showDevices || percent !== null
  return (
    <Grid
      alignItems="center"
      bg="bg.panel"
      borderColor="border"
      borderRadius="xl"
      borderWidth="1px"
      colorPalette={metric.palette}
      columnGap={3}
      p={{ base: 3, sm: 4 }}
      rowGap={0.5}
      templateColumns={{ base: 'auto 1fr auto', sm: 'auto 1fr' }}
      templateRows={{ sm: hasFooter ? 'auto auto 1fr auto' : 'auto auto 1fr' }}
    >
      <Flex
        align="center"
        bg="colorPalette.subtle"
        borderRadius="lg"
        boxSize={10}
        color="colorPalette.fg"
        gridRow="span 2"
        justify="center"
      >
        <Icon boxSize={5}>
          <metric.icon />
        </Icon>
      </Flex>
      <Text
        alignSelf="end"
        color="fg.muted"
        fontSize="sm"
        fontWeight="medium"
        gridColumn={2}
        gridRow={1}
      >
        {metric.label}
      </Text>
      <Text
        alignSelf={{ base: 'center', sm: 'start' }}
        fontSize="2xl"
        fontVariantNumeric="tabular-nums"
        fontWeight="bold"
        gridColumn={{ base: 3, sm: 2 }}
        gridRow={{ base: '1 / span 2', sm: 2 }}
        lineHeight="1.2"
      >
        {value.toLocaleString('pt-BR')}
      </Text>
      <Text
        alignSelf="start"
        color="fg.muted"
        fontSize={{ base: 'xs', sm: 'sm' }}
        gridColumn={{ base: 2, sm: '1 / -1' }}
        gridRow={{ base: 2, sm: 3 }}
        lineHeight="short"
        mt={{ sm: 2.5 }}
      >
        {metric.description}
      </Text>
      {showDevices ? (
        <Text
          alignSelf="end"
          color="fg.muted"
          fontSize="xs"
          gridColumn="1 / -1"
          mt={{ base: 2, sm: 2.5 }}
        >
          {`${totals.mobile.toLocaleString('pt-BR')} no celular · ${totals.desktop.toLocaleString('pt-BR')} no computador`}
        </Text>
      ) : null}
      {percent === null ? null : (
        <Flex
          align="center"
          alignSelf="end"
          gap={2}
          gridColumn="1 / -1"
          mt={{ base: 2, sm: 2.5 }}
        >
          <Box
            aria-hidden
            bg="bg.muted"
            borderRadius="full"
            flex={1}
            h="6px"
            overflow="hidden"
          >
            <Box
              bg="colorPalette.solid"
              borderRadius="full"
              h="full"
              w={`${percent}%`}
            />
          </Box>
          <Text
            color="fg.muted"
            fontSize="xs"
            whiteSpace="nowrap"
          >
            {percent}% do total
          </Text>
        </Flex>
      )}
    </Grid>
  )
}

export function ProfileMetrics({ totals }: { totals: GoogleProfileTotals }) {
  return (
    <Stack gap={5}>
      {GROUPS.map((group) => (
        <Stack
          gap={2}
          key={group.title}
        >
          <Text
            color="fg.muted"
            fontSize="sm"
            fontWeight="medium"
          >
            {group.title}
          </Text>
          <SimpleGrid
            columns={
              group.metrics.length === 3
                ? { base: 1, md: 3 }
                : { base: 1, sm: 2, lg: 4 }
            }
            gap={3}
          >
            {group.metrics.map((metric) => (
              <MetricCard
                key={metric.key}
                metric={metric}
                totals={totals}
              />
            ))}
          </SimpleGrid>
        </Stack>
      ))}
    </Stack>
  )
}
