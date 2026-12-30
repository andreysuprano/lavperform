import {
  Box,
  Button,
  chakra,
  Flex,
  Grid,
  Icon,
  IconButton,
  Stack,
  Text,
} from '@chakra-ui/react'
import { useMemo, useState } from 'react'
import {
  LuCalendarDays,
  LuChevronLeft,
  LuChevronRight,
  LuPlus,
} from 'react-icons/lu'
import { Link } from 'react-router-dom'

import { LoadingState } from '@/components'
import {
  addMonths,
  type CalendarCell,
  monthLabel,
  monthWeeks,
  weekdayLabels,
} from '@/components/features/social-publishing/monthGrid'
import { useShellMode } from '@/components/layout/AppLayout/useShellMode'
import { useMetaPosts } from '@/hooks/queries/useMetaSocial'
import type { MetaPlatform, MetaPost } from '@/services/metaSocial.service'

import {
  ErrorState,
  MetaArea,
  NewPostButton,
  Panel,
  PlatformIcon,
  PostRow,
  PrimaryButton,
} from './components'
import { BRAND, META_ROUTES } from './metaArea'
import {
  dayKey,
  formatTime,
  PLATFORM_LABELS,
  platformOf,
  postDate,
  postsByDay,
  postSummary,
  STATUS_COLORS,
  STATUS_LABELS,
} from './postModel'

const VISIBLE_PER_DAY = 3

const longDay = (day: string) =>
  new Date(`${day}T12:00`).toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
  })

const monthOf = (day: string) => ({
  year: Number(day.slice(0, 4)),
  monthIndex: Number(day.slice(5, 7)) - 1,
})

function DayNumber({ cell, today }: { cell: CalendarCell; today: boolean }) {
  return (
    <Flex
      align="center"
      bg={today ? BRAND : undefined}
      borderRadius="full"
      boxSize={7}
      color={today ? 'white' : cell.inMonth ? 'fg' : 'fg.subtle'}
      fontSize="sm"
      fontWeight={today ? 'bold' : 'medium'}
      justify="center"
    >
      {cell.day}
    </Flex>
  )
}

function DayCell({
  cell,
  posts,
  today,
}: {
  cell: CalendarCell
  posts: MetaPost[]
  today: string
}) {
  const [expanded, setExpanded] = useState(false)
  const canCreate = cell.date >= today
  const shown = expanded ? posts : posts.slice(0, VISIBLE_PER_DAY)
  return (
    <Box
      bg={cell.inMonth ? 'bg.panel' : 'bg.subtle'}
      className="group"
      minH="120px"
      minW={0}
      p={1.5}
      position="relative"
    >
      {canCreate ? (
        <chakra.a
          _hover={{ bg: 'bg.subtle' }}
          asChild
          inset={0}
          position="absolute"
        >
          <Link
            aria-label={`Criar post em ${longDay(cell.date)}`}
            to={META_ROUTES.composerOn(cell.date)}
          >
            <Icon
              _groupHover={{ opacity: 1 }}
              boxSize={4}
              color="fg.muted"
              opacity={0}
              position="absolute"
              right={2}
              top={3}
            >
              <LuPlus />
            </Icon>
          </Link>
        </chakra.a>
      ) : null}
      <Stack
        gap={1}
        pointerEvents="none"
        position="relative"
      >
        <DayNumber
          cell={cell}
          today={cell.date === today}
        />
        {shown.map((post) => (
          <chakra.a
            _hover={{ textDecoration: 'none', filter: 'brightness(0.95)' }}
            alignItems="center"
            asChild
            bg="colorPalette.subtle"
            borderRadius="md"
            color="colorPalette.fg"
            colorPalette={STATUS_COLORS[post.status]}
            display="flex"
            fontSize="xs"
            gap={1}
            key={post.id}
            pointerEvents="auto"
            px={1.5}
            py={0.5}
            title={`${STATUS_LABELS[post.status]} · ${postSummary(post)}`}
          >
            <Link to={META_ROUTES.post(post.id)}>
              <PlatformIcon
                platform={platformOf(post.type)}
                size={3}
              />
              <Text
                as="span"
                flexShrink={0}
                fontWeight="semibold"
              >
                {formatTime(postDate(post))}
              </Text>
              <Text
                as="span"
                truncate
              >
                {postSummary(post)}
              </Text>
            </Link>
          </chakra.a>
        ))}
        {posts.length > VISIBLE_PER_DAY ? (
          <chakra.button
            color="fg.muted"
            cursor="pointer"
            fontSize="xs"
            onClick={() => setExpanded(!expanded)}
            pointerEvents="auto"
            textAlign="left"
            type="button"
          >
            {expanded
              ? 'Mostrar menos'
              : `+${posts.length - VISIBLE_PER_DAY} posts`}
          </chakra.button>
        ) : null}
      </Stack>
    </Box>
  )
}

function CompactCell({
  cell,
  posts,
  today,
  selected,
  onSelect,
}: {
  cell: CalendarCell
  posts: MetaPost[]
  today: string
  selected: boolean
  onSelect: () => void
}) {
  return (
    <chakra.button
      alignItems="center"
      aria-label={`${longDay(cell.date)}, ${posts.length} ${posts.length === 1 ? 'post' : 'posts'}`}
      aria-pressed={selected}
      bg={selected ? 'bg.muted' : 'bg.panel'}
      display="flex"
      flexDirection="column"
      gap={1}
      onClick={onSelect}
      py={2}
      type="button"
    >
      <DayNumber
        cell={cell}
        today={cell.date === today}
      />
      <Flex
        gap={0.5}
        h="6px"
      >
        {posts.slice(0, 3).map((post) => (
          <Box
            bg="colorPalette.solid"
            borderRadius="full"
            boxSize="6px"
            colorPalette={STATUS_COLORS[post.status]}
            key={post.id}
          />
        ))}
      </Flex>
    </chakra.button>
  )
}

function Calendar({ posts }: { posts: MetaPost[] }) {
  const phone = useShellMode() === 'phone'
  const today = dayKey(new Date())
  const [month, setMonth] = useState(() => monthOf(today))
  const [selected, setSelected] = useState(today)
  const [platform, setPlatform] = useState<MetaPlatform | 'all'>('all')
  const groups = useMemo(
    () =>
      postsByDay(
        platform === 'all'
          ? posts
          : posts.filter((post) => platformOf(post.type) === platform)
      ),
    [platform, posts]
  )
  const cells = monthWeeks(month.year, month.monthIndex).flat()

  function move(delta: number) {
    const next = addMonths(month.year, month.monthIndex, delta)
    setMonth(next)
    const first = dayKey(new Date(next.year, next.monthIndex, 1))
    setSelected(first.slice(0, 7) === today.slice(0, 7) ? today : first)
  }

  const dayPosts = groups[selected] ?? []

  return (
    <Stack gap={4}>
      <Flex
        align="center"
        gap={3}
        justify="space-between"
        wrap="wrap"
      >
        <Flex
          align="center"
          gap={2}
        >
          <IconButton
            aria-label="Mês anterior"
            onClick={() => move(-1)}
            size="sm"
            variant="outline"
          >
            <LuChevronLeft />
          </IconButton>
          <IconButton
            aria-label="Próximo mês"
            onClick={() => move(1)}
            size="sm"
            variant="outline"
          >
            <LuChevronRight />
          </IconButton>
          <Text
            aria-live="polite"
            fontSize="lg"
            fontWeight="semibold"
            mx={1}
          >
            {monthLabel(month.year, month.monthIndex)}
          </Text>
          <Button
            onClick={() => {
              setMonth(monthOf(today))
              setSelected(today)
            }}
            size="sm"
            variant="ghost"
          >
            Hoje
          </Button>
        </Flex>
        <Flex
          aria-label="Filtrar por rede"
          gap={1}
          role="group"
        >
          {(['all', 'FACEBOOK', 'INSTAGRAM'] as const).map((option) => (
            <Button
              aria-pressed={platform === option}
              key={option}
              onClick={() => setPlatform(option)}
              size="sm"
              variant={platform === option ? 'subtle' : 'ghost'}
            >
              {option === 'all' ? (
                'Todas'
              ) : (
                <>
                  <PlatformIcon platform={option} />
                  {PLATFORM_LABELS[option]}
                </>
              )}
            </Button>
          ))}
        </Flex>
      </Flex>

      <Panel
        overflow="hidden"
        p={0}
      >
        <Grid
          bg="bg.subtle"
          borderBottomWidth="1px"
          borderColor="border"
          templateColumns="repeat(7, minmax(0, 1fr))"
        >
          {weekdayLabels().map((label) => (
            <Text
              color="fg.muted"
              fontSize="xs"
              fontWeight="medium"
              key={label}
              py={2}
              textAlign="center"
            >
              {label}
            </Text>
          ))}
        </Grid>
        <Grid
          bg="border"
          gap="1px"
          templateColumns="repeat(7, minmax(0, 1fr))"
        >
          {cells.map((cell) =>
            phone ? (
              <CompactCell
                cell={cell}
                key={cell.date}
                onSelect={() => setSelected(cell.date)}
                posts={groups[cell.date] ?? []}
                selected={cell.date === selected}
                today={today}
              />
            ) : (
              <DayCell
                cell={cell}
                key={cell.date}
                posts={groups[cell.date] ?? []}
                today={today}
              />
            )
          )}
        </Grid>
      </Panel>

      <Flex
        color="fg.muted"
        fontSize="xs"
        gap={4}
        wrap="wrap"
      >
        {(['SCHEDULED', 'PUBLISHED', 'FAILED'] as const).map((status) => (
          <Flex
            align="center"
            gap={1.5}
            key={status}
          >
            <Box
              bg="colorPalette.solid"
              borderRadius="full"
              boxSize={2}
              colorPalette={STATUS_COLORS[status]}
            />
            {STATUS_LABELS[status]}
          </Flex>
        ))}
        {phone ? null : (
          <Text ml="auto">Clique em um dia para agendar um post.</Text>
        )}
      </Flex>

      {phone ? (
        <Stack gap={2}>
          <Flex
            align="center"
            justify="space-between"
          >
            <Text fontWeight="semibold">{longDay(selected)}</Text>
            {selected >= today ? (
              <PrimaryButton
                asChild
                size="sm"
              >
                <Link to={META_ROUTES.composerOn(selected)}>
                  <LuPlus />
                  Criar neste dia
                </Link>
              </PrimaryButton>
            ) : null}
          </Flex>
          {dayPosts.length === 0 ? (
            <Text
              color="fg.muted"
              fontSize="sm"
            >
              Nenhum post neste dia.
            </Text>
          ) : (
            dayPosts.map((post) => (
              <PostRow
                key={post.id}
                post={post}
              />
            ))
          )}
        </Stack>
      ) : null}
    </Stack>
  )
}

function CalendarLoader({ companyId }: { companyId: string }) {
  const posts = useMetaPosts(companyId)
  if (posts.data) return <Calendar posts={posts.data} />
  if (posts.isError) {
    return (
      <ErrorState
        error={posts.error}
        onRetry={() => void posts.refetch()}
        title="Não foi possível carregar o calendário"
      />
    )
  }
  return <LoadingState title="Carregando o calendário..." />
}

export function MetaCalendarPage() {
  return (
    <MetaArea
      action={<NewPostButton block />}
      icon={<LuCalendarDays />}
      requirePage
      title="Calendário"
      wide
    >
      {({ companyId }) => <CalendarLoader companyId={companyId} />}
    </MetaArea>
  )
}
