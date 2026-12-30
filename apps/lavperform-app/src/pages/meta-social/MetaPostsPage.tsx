import {
  Box,
  Button,
  chakra,
  Flex,
  Grid,
  Icon,
  Input,
  NativeSelect,
  Stack,
  Text,
} from '@chakra-ui/react'
import { useMemo, useState } from 'react'
import { LuImages, LuSearch, LuSearchX } from 'react-icons/lu'
import { useSearchParams } from 'react-router-dom'

import { LoadingState } from '@/components'
import { useMetaPosts } from '@/hooks/queries/useMetaSocial'
import type { MetaPost } from '@/services/metaSocial.service'

import {
  EmptyState,
  ErrorState,
  IconTile,
  MetaArea,
  NewPostButton,
  Panel,
  POST_STATS,
  PostRow,
} from './components'
import {
  countPosts,
  DEFAULT_POST_FILTERS,
  filterPosts,
  FORMAT_LABELS,
  isDefaultPostView,
  PLATFORM_LABELS,
  type PostFilters,
  STATUS_LABELS,
} from './postModel'

const PAGE_SIZE = 20

const FIELDS: Array<{
  key: Exclude<keyof PostFilters, 'search'>
  label: string
  options: Array<[string, string]>
}> = [
  {
    key: 'status',
    label: 'Status',
    options: [
      ['all', 'Todos'],
      ...(
        [
          'SCHEDULED',
          'PUBLISHING',
          'PUBLISHED',
          'DRAFT',
          'FAILED',
          'CANCELLED',
        ] as const
      ).map((status): [string, string] => [status, STATUS_LABELS[status]]),
    ],
  },
  {
    key: 'platform',
    label: 'Rede',
    options: [['all', 'Todas'], ...Object.entries(PLATFORM_LABELS)],
  },
  {
    key: 'format',
    label: 'Formato',
    options: [['all', 'Todos'], ...Object.entries(FORMAT_LABELS)],
  },
  {
    key: 'sort',
    label: 'Ordenar por',
    options: [
      ['newest', 'Mais recentes'],
      ['oldest', 'Mais antigos'],
    ],
  },
]

/** Os filtros ficam no endereço para sobreviverem à volta do detalhe. */
function useFilters() {
  const [params, setParams] = useSearchParams()
  const [filters, setLocal] = useState<PostFilters>(() => {
    const initial: PostFilters = {
      ...DEFAULT_POST_FILTERS,
      search: params.get('search') ?? '',
    }
    for (const field of FIELDS) {
      const value = params.get(field.key)
      if (value && field.options.some(([option]) => option === value)) {
        Object.assign(initial, { [field.key]: value })
      }
    }
    return initial
  })
  const setFilters = (next: PostFilters) => {
    setLocal(next)
    const entries = (Object.keys(next) as Array<keyof PostFilters>)
      .filter((key) => next[key] !== DEFAULT_POST_FILTERS[key])
      .map((key) => [key, next[key]])
    setParams(new URLSearchParams(entries), { replace: true })
  }
  return [filters, setFilters] as const
}

function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor: string
  children: string
}) {
  return (
    <Text
      asChild
      color="fg.muted"
      display="block"
      fontSize="sm"
      mb={1}
    >
      <label htmlFor={htmlFor}>{children}</label>
    </Text>
  )
}

function PostsList({ posts }: { posts: MetaPost[] }) {
  const [filters, setFilters] = useFilters()
  const [limit, setLimit] = useState(PAGE_SIZE)
  const counts = useMemo(() => countPosts(posts), [posts])
  const visible = filterPosts(posts, filters)
  const update = (next: PostFilters) => {
    setLimit(PAGE_SIZE)
    setFilters(next)
  }
  const clear = () => update(DEFAULT_POST_FILTERS)

  return (
    <Stack gap={4}>
      <Grid
        gap={3}
        templateColumns={{ base: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }}
      >
        {POST_STATS.map((stat) => {
          const active = filters.status === stat.status
          return (
            <chakra.button
              _hover={{ borderColor: 'colorPalette.solid' }}
              aria-pressed={active}
              bg={active ? 'colorPalette.subtle' : 'bg.panel'}
              borderColor={active ? 'colorPalette.solid' : 'border'}
              borderRadius="xl"
              borderWidth="1px"
              colorPalette={stat.palette}
              cursor="pointer"
              key={stat.key}
              onClick={() =>
                update({ ...filters, status: active ? 'all' : stat.status })
              }
              p={{ base: 3, md: 4 }}
              textAlign="left"
              type="button"
            >
              <Flex
                align="center"
                gap={3}
              >
                <IconTile
                  icon={stat.icon}
                  palette={stat.palette}
                />
                <Box minW={0}>
                  <Text
                    color="fg.muted"
                    fontSize="sm"
                    fontWeight="medium"
                  >
                    {stat.label}
                  </Text>
                  <Text
                    fontSize="2xl"
                    fontVariantNumeric="tabular-nums"
                    fontWeight="bold"
                    lineHeight="1.2"
                  >
                    {counts[stat.key].toLocaleString('pt-BR')}
                  </Text>
                </Box>
              </Flex>
              <Text
                color="fg.muted"
                fontSize="xs"
                mt={2}
              >
                {stat.description}
              </Text>
            </chakra.button>
          )
        })}
      </Grid>

      <Panel>
        <Grid
          gap={3}
          templateColumns={{
            base: 'repeat(2, 1fr)',
            lg: '1.6fr repeat(4, 1fr)',
          }}
        >
          <Box gridColumn={{ base: '1 / -1', lg: 'auto' }}>
            <FieldLabel htmlFor="meta-filter-search">Buscar</FieldLabel>
            <Box position="relative">
              <Icon
                boxSize={4}
                color="fg.muted"
                left={3}
                pointerEvents="none"
                position="absolute"
                top="50%"
                transform="translateY(-50%)"
                zIndex={1}
              >
                <LuSearch />
              </Icon>
              <Input
                id="meta-filter-search"
                onChange={(event) =>
                  update({ ...filters, search: event.target.value })
                }
                pl={9}
                placeholder="Texto do post"
                size="sm"
                type="search"
                value={filters.search}
              />
            </Box>
          </Box>
          {FIELDS.map((field) => (
            <Box key={field.key}>
              <FieldLabel htmlFor={`meta-filter-${field.key}`}>
                {field.label}
              </FieldLabel>
              <NativeSelect.Root size="sm">
                <NativeSelect.Field
                  id={`meta-filter-${field.key}`}
                  onChange={(event) =>
                    update({ ...filters, [field.key]: event.target.value })
                  }
                  value={filters[field.key]}
                >
                  {field.options.map(([value, label]) => (
                    <option
                      key={value}
                      value={value}
                    >
                      {label}
                    </option>
                  ))}
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Box>
          ))}
        </Grid>
        <Flex
          align="center"
          gap={2}
          justify="space-between"
          minH={8}
          mt={2}
        >
          <Text
            color="fg.muted"
            fontSize="sm"
          >
            {visible.length === posts.length
              ? `${posts.length} ${posts.length === 1 ? 'post' : 'posts'}`
              : `${visible.length} de ${posts.length} posts`}
          </Text>
          {isDefaultPostView(filters) ? null : (
            <Button
              onClick={clear}
              size="xs"
              variant="ghost"
            >
              Limpar filtros
            </Button>
          )}
        </Flex>
      </Panel>

      {visible.length === 0 ? (
        <EmptyState
          description="Tente outro termo ou remova algum filtro."
          icon={LuSearchX}
          title="Nenhum post encontrado"
        />
      ) : (
        <Stack gap={2}>
          {visible.slice(0, limit).map((post) => (
            <PostRow
              key={post.id}
              post={post}
            />
          ))}
        </Stack>
      )}
      {visible.length > limit ? (
        <Button
          alignSelf="center"
          onClick={() => setLimit(limit + PAGE_SIZE)}
          variant="outline"
        >
          Mostrar mais
        </Button>
      ) : null}
    </Stack>
  )
}

function Posts({ companyId }: { companyId: string }) {
  const posts = useMetaPosts(companyId)
  if (!posts.data) {
    return posts.isError ? (
      <ErrorState
        error={posts.error}
        onRetry={() => void posts.refetch()}
        title="Não foi possível carregar os posts"
      />
    ) : (
      <LoadingState title="Carregando os posts..." />
    )
  }
  if (posts.data.length === 0) {
    return (
      <EmptyState
        description="Crie o primeiro post para o Facebook ou o Instagram da loja."
        icon={LuImages}
        title="Nenhum post ainda"
      >
        <NewPostButton />
      </EmptyState>
    )
  }
  return <PostsList posts={posts.data} />
}

export function MetaPostsPage() {
  return (
    <MetaArea
      action={<NewPostButton block />}
      icon={<LuImages />}
      requirePage
      title="Posts"
      wide
    >
      {({ companyId }) => <Posts companyId={companyId} />}
    </MetaArea>
  )
}
