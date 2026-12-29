import {
  Avatar,
  Box,
  Button,
  Card,
  Flex,
  Grid,
  HStack,
  Icon,
  Stack,
  Text,
} from '@chakra-ui/react'
import { memo, useMemo } from 'react'
import { FcGoogle } from 'react-icons/fc'
import { LuEye, LuGlobe, LuNavigation, LuPhone, LuStar } from 'react-icons/lu'
import { Link as RouterLink } from 'react-router-dom'

import { useAuth } from '@/context/AuthContext'
import {
  useGoogleBusinessProfileReport,
  useGoogleMeuNegocioStatus,
  useGoogleReviews,
} from '@/hooks/queries/useGoogleMeuNegocio'
import {
  parseGoogleProfileReport,
  starCount,
} from '@/pages/google-business/parseGoogleProfileReport'
import type { GoogleReview } from '@/services/googleMeuNegocio.service'

import { HomeSectionTitle, useHomeCardProps } from './homeCard'

function daysAgo(days: number) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date.toISOString().slice(0, 10)
}

function formatCount(value: number) {
  return value.toLocaleString('pt-BR')
}

function GoogleMark() {
  return (
    <Flex
      align="center"
      bg="bg.muted"
      borderRadius="lg"
      boxSize={10}
      flexShrink={0}
      justify="center"
    >
      <Icon boxSize={5}>
        <FcGoogle />
      </Icon>
    </Flex>
  )
}

function ReviewStars({ rating }: { rating: string | null }) {
  const count = starCount(rating)
  return (
    <HStack
      aria-label={`${count} estrelas`}
      gap={0.5}
    >
      {Array.from({ length: 5 }).map((_, index) => (
        <Icon
          boxSize={3}
          color={index < count ? '#F5B400' : 'fg.muted'}
          key={index}
        >
          <LuStar fill={index < count ? '#F5B400' : 'none'} />
        </Icon>
      ))}
    </HStack>
  )
}

function GoogleBanner({
  actionHref,
  actionLabel,
  primaryAction,
  subtitle,
  title,
}: {
  actionHref: string
  actionLabel: string
  primaryAction?: boolean
  subtitle: string
  title: string
}) {
  const cardProps = useHomeCardProps()

  return (
    <Card.Root
      size="sm"
      {...cardProps}
    >
      <Card.Body p={{ base: 4, md: 5 }}>
        <Flex
          align={{ base: 'stretch', md: 'center' }}
          direction={{ base: 'column', md: 'row' }}
          gap={4}
          justify="space-between"
        >
          <HStack
            align="flex-start"
            gap={3}
          >
            <GoogleMark />
            <HomeSectionTitle
              subtitle={subtitle}
              title={title}
            />
          </HStack>
          <Button
            asChild
            bg={primaryAction ? '#093A58' : undefined}
            color={primaryAction ? 'white' : undefined}
            flexShrink={0}
            variant={primaryAction ? undefined : 'outline'}
          >
            <RouterLink to={actionHref}>{actionLabel}</RouterLink>
          </Button>
        </Flex>
      </Card.Body>
    </Card.Root>
  )
}

function sortReviews(reviews: GoogleReview[]) {
  return [...reviews].sort((left, right) => {
    const leftTime = left.createTime ? new Date(left.createTime).getTime() : 0
    const rightTime = right.createTime ? new Date(right.createTime).getTime() : 0
    return rightTime - leftTime
  })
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
  const reviews = useGoogleReviews(companyId, ready)
  const parsed = useMemo(
    () => parseGoogleProfileReport(report.data?.data),
    [report.data?.data]
  )
  const latest = useMemo(
    () => sortReviews(reviews.data?.reviews ?? []),
    [reviews.data?.reviews]
  )

  if (status.isLoading || !status.data?.configured) return null

  if (!status.data.connected) {
    return (
      <GoogleBanner
        actionHref="/google-meu-negocio"
        actionLabel="Conectar Google"
        primaryAction
        subtitle="Veja impressões, ligações, rotas e cliques no site da sua loja."
        title="Conecte o Google Meu Negócio"
      />
    )
  }

  if (!status.data.selection.locationId) {
    return (
      <GoogleBanner
        actionHref="/google-meu-negocio"
        actionLabel="Escolher perfil"
        subtitle="Falta escolher o perfil da loja para mostrar os números."
        title="Google Meu Negócio"
      />
    )
  }

  const value = (count: number) => (report.data ? formatCount(count) : '—')
  const items = [
    {
      caption: 'vezes que a loja apareceu',
      icon: LuEye,
      label: 'Impressões',
      value: value(parsed.totals.impressions),
    },
    {
      caption: 'cliques para ligar',
      icon: LuPhone,
      label: 'Ligações',
      value: value(parsed.totals.calls),
    },
    {
      caption: 'pedidos de rota',
      icon: LuNavigation,
      label: 'Rotas',
      value: value(parsed.totals.directions),
    },
    {
      caption: 'cliques no site',
      icon: LuGlobe,
      label: 'Site',
      value: value(parsed.totals.website),
    },
  ]

  return (
    <Stack gap={3}>
      <Flex
        align={{ base: 'stretch', sm: 'center' }}
        direction={{ base: 'column', sm: 'row' }}
        gap={3}
        justify="space-between"
      >
        <HStack
          align="center"
          gap={3}
        >
          <GoogleMark />
          <HomeSectionTitle
            subtitle="Últimos 30 dias"
            title="Google Meu Negócio"
          />
        </HStack>
        <Button
          asChild
          flexShrink={0}
          size="sm"
          variant="outline"
        >
          <RouterLink to="/google-meu-negocio/relatorios">
            Ver relatórios
          </RouterLink>
        </Button>
      </Flex>
      <Grid
        gap={3}
        templateColumns={{ base: '1fr', lg: '1.1fr 0.9fr' }}
      >
        <Grid
          gap={3}
          templateColumns={{ base: '1fr 1fr', md: '1fr 1fr' }}
        >
          {items.map((item) => (
            <Card.Root
              key={item.label}
              size="sm"
              {...cardProps}
            >
              <Card.Body
                gap={1}
                p={4}
              >
                <HStack
                  color="fg.muted"
                  gap={2}
                >
                  <Icon boxSize={4}>
                    <item.icon />
                  </Icon>
                  <Text
                    fontSize="sm"
                    fontWeight="medium"
                  >
                    {item.label}
                  </Text>
                </HStack>
                <Text
                  fontSize="2xl"
                  fontWeight="bold"
                >
                  {item.value}
                </Text>
                <Text
                  color="fg.muted"
                  fontSize="xs"
                >
                  {item.caption}
                </Text>
              </Card.Body>
            </Card.Root>
          ))}
        </Grid>
        <Card.Root
          size="sm"
          {...cardProps}
        >
          <Card.Body
            gap={3}
            p={4}
          >
            <Flex
              align="center"
              justify="space-between"
            >
              <Text fontWeight="semibold">Últimas avaliações</Text>
              <Button
                asChild
                size="xs"
                variant="ghost"
              >
                <RouterLink to="/google-meu-negocio/avaliacoes">
                  Ver todas
                </RouterLink>
              </Button>
            </Flex>
            <Stack
              gap={3}
              maxH="280px"
              overflowY="auto"
            >
              {latest.length === 0 ? (
                <Text
                  color="fg.muted"
                  fontSize="sm"
                >
                  Nenhuma avaliação ainda.
                </Text>
              ) : (
                latest.map((review) => {
                  const name = review.reviewerName || 'Cliente'
                  return (
                    <Box key={review.reviewId}>
                      <HStack
                        align="flex-start"
                        gap={2}
                      >
                        <Avatar.Root size="sm">
                          <Avatar.Fallback name={name} />
                          {review.reviewerPhotoUrl ? (
                            <Avatar.Image src={review.reviewerPhotoUrl} />
                          ) : null}
                        </Avatar.Root>
                        <Box minW={0}>
                          <Text
                            fontSize="sm"
                            fontWeight="semibold"
                          >
                            {name}
                          </Text>
                          <ReviewStars rating={review.starRating} />
                          <Text
                            color="fg.muted"
                            fontSize="sm"
                          >
                            {review.comment || 'Sem comentário'}
                          </Text>
                        </Box>
                      </HStack>
                    </Box>
                  )
                })
              )}
            </Stack>
          </Card.Body>
        </Card.Root>
      </Grid>
    </Stack>
  )
}

export const HomeGoogleCard = memo(HomeGoogleCardBase)
