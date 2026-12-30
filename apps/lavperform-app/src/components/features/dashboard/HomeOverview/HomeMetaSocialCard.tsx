import {
  Button,
  Card,
  chakra,
  Flex,
  Grid,
  HStack,
  Icon,
  Stack,
  Text,
} from '@chakra-ui/react'
import { memo } from 'react'
import { FaMeta } from 'react-icons/fa6'
import { LuPlus } from 'react-icons/lu'
import { Link as RouterLink } from 'react-router-dom'

import { useAuth } from '@/context/AuthContext'
import {
  useMetaPosts,
  useMetaSocialAvailability,
  useMetaSocialStatus,
} from '@/hooks/queries/useMetaSocial'
import {
  ConnectionLink,
  ErrorState,
  Notice,
  POST_STATS,
  PostRow,
} from '@/pages/meta-social/components'
import { BRAND, META_BLUE, META_ROUTES } from '@/pages/meta-social/metaArea'
import { countPosts, upcomingPosts } from '@/pages/meta-social/postModel'

import { HomeSectionTitle, useHomeCardProps } from './homeCard'

function MetaMark() {
  return (
    <Flex
      align="center"
      bg="bg.muted"
      borderRadius="lg"
      boxSize={10}
      flexShrink={0}
      justify="center"
    >
      <Icon
        boxSize={5}
        color={META_BLUE}
      >
        <FaMeta />
      </Icon>
    </Flex>
  )
}

function Banner({
  title,
  subtitle,
  action,
  primary,
}: {
  title: string
  subtitle: string
  action: string
  primary?: boolean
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
            <MetaMark />
            <HomeSectionTitle
              subtitle={subtitle}
              title={title}
            />
          </HStack>
          <Button
            asChild
            bg={primary ? BRAND : undefined}
            color={primary ? 'white' : undefined}
            flexShrink={0}
            variant={primary ? undefined : 'outline'}
          >
            <RouterLink to={META_ROUTES.connection}>{action}</RouterLink>
          </Button>
        </Flex>
      </Card.Body>
    </Card.Root>
  )
}

function HomeMetaSocialCardBase() {
  const { selectedCompany } = useAuth()
  const companyId = selectedCompany?.id ?? ''
  const cardProps = useHomeCardProps()
  const availability = useMetaSocialAvailability(companyId)
  const available = availability.data?.available === true
  const status = useMetaSocialStatus(companyId, available)
  const selection = status.data?.selection
  const posts = useMetaPosts(companyId, available && Boolean(selection))

  if (!available || !status.data?.configured) return null

  if (!status.data.connected) {
    return (
      <Banner
        action="Conectar redes sociais"
        primary
        subtitle="Crie e agende posts para o Facebook e o Instagram da loja."
        title="Conecte suas redes sociais"
      />
    )
  }
  if (!selection) {
    return (
      <Banner
        action="Escolher página"
        subtitle="Falta escolher a página da loja para começar a publicar."
        title="Redes Sociais"
      />
    )
  }

  const counts = countPosts(posts.data ?? [])
  const upcoming = upcomingPosts(posts.data ?? []).slice(0, 3)
  const instagram = selection.page.instagramAccount?.username

  return (
    <Stack gap={3}>
      <Flex
        align={{ base: 'stretch', sm: 'center' }}
        direction={{ base: 'column', sm: 'row' }}
        gap={3}
        justify="space-between"
      >
        <HStack gap={3}>
          <MetaMark />
          <HomeSectionTitle
            subtitle={
              instagram
                ? `${selection.page.name} · @${instagram}`
                : selection.page.name
            }
            title="Redes Sociais"
          />
        </HStack>
        <Flex
          flexShrink={0}
          gap={2}
        >
          <Button
            asChild
            size="sm"
            variant="outline"
          >
            <RouterLink to={META_ROUTES.posts}>Ver posts</RouterLink>
          </Button>
          <Button
            asChild
            bg={BRAND}
            color="white"
            size="sm"
          >
            <RouterLink to={META_ROUTES.composer}>
              <LuPlus />
              Novo post
            </RouterLink>
          </Button>
        </Flex>
      </Flex>
      {status.data.needsAttention ? (
        <Notice
          action={<ConnectionLink label="Reconectar" />}
          tone="warning"
        >
          O acesso à conta da Meta expirou. Reconecte para continuar publicando.
        </Notice>
      ) : null}
      {posts.isError && !posts.data ? (
        <ErrorState
          error={posts.error}
          onRetry={() => void posts.refetch()}
          title="Não foi possível carregar os posts"
        />
      ) : (
        <Grid
          gap={3}
          templateColumns={{ base: 'minmax(0, 1fr)', lg: '1.1fr 0.9fr' }}
        >
          <Grid
            gap={3}
            templateColumns="1fr 1fr"
          >
            {POST_STATS.map((stat) => (
              <chakra.a
                _hover={{ textDecoration: 'none' }}
                asChild
                display="block"
                key={stat.key}
              >
                <RouterLink to={META_ROUTES.postsWithStatus(stat.status)}>
                  <Card.Root
                    _hover={{ borderColor: 'border.emphasized' }}
                    h="full"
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
                        <Icon
                          boxSize={4}
                          color="colorPalette.fg"
                          colorPalette={stat.palette}
                        >
                          <stat.icon />
                        </Icon>
                        <Text
                          fontSize="sm"
                          fontWeight="medium"
                        >
                          {stat.label}
                        </Text>
                      </HStack>
                      <Text
                        fontSize="2xl"
                        fontWeight="bold"
                      >
                        {posts.data
                          ? counts[stat.key].toLocaleString('pt-BR')
                          : '—'}
                      </Text>
                      <Text
                        color="fg.muted"
                        fontSize="xs"
                      >
                        {stat.description}
                      </Text>
                    </Card.Body>
                  </Card.Root>
                </RouterLink>
              </chakra.a>
            ))}
          </Grid>
          <Card.Root
            size="sm"
            {...cardProps}
          >
            <Card.Body
              gap={2}
              p={4}
            >
              <Flex
                align="center"
                justify="space-between"
              >
                <Text fontWeight="semibold">Próximos agendamentos</Text>
                <Button
                  asChild
                  size="xs"
                  variant="ghost"
                >
                  <RouterLink to={META_ROUTES.calendar}>
                    Ver calendário
                  </RouterLink>
                </Button>
              </Flex>
              {posts.data && upcoming.length === 0 ? (
                <Text
                  color="fg.muted"
                  fontSize="sm"
                >
                  Nenhum post agendado. Que tal planejar o próximo?
                </Text>
              ) : (
                <Stack
                  gap={1}
                  mx={-2}
                >
                  {upcoming.map((post) => (
                    <PostRow
                      compact
                      key={post.id}
                      post={post}
                    />
                  ))}
                </Stack>
              )}
            </Card.Body>
          </Card.Root>
        </Grid>
      )}
    </Stack>
  )
}

export const HomeMetaSocialCard = memo(HomeMetaSocialCardBase)
