import {
  Box,
  Button,
  chakra,
  Flex,
  Grid,
  Icon,
  Input,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
} from '@chakra-ui/react'
import { type ReactNode, useState } from 'react'
import type { IconType } from 'react-icons'
import {
  LuCalendarClock,
  LuCheck,
  LuCircleDashed,
  LuClapperboard,
  LuImagePlus,
  LuLayoutGrid,
  LuSend,
} from 'react-icons/lu'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { LoadingState } from '@/components'
import { useCreateMetaPosts, useMetaPost } from '@/hooks/queries/useMetaSocial'
import type {
  CreateMetaPostsResult,
  MetaPlatform,
  MetaSelection,
} from '@/services/metaSocial.service'

import {
  ConnectionLink,
  ErrorState,
  MetaArea,
  Notice,
  PageAvatar,
  Panel,
  PlatformIcon,
  PrimaryButton,
} from './components'
import {
  acceptsLink,
  buildCreateBody,
  captionLimit,
  composerFromPost,
  type ComposerState,
  type ComposerWhen,
  defaultSchedule,
  MAX_MEDIA,
  validateComposer,
} from './composer'
import { MediaPicker } from './MediaPicker'
import {
  META_ROUTES,
  metaErrorAction,
  metaErrorMessage,
  notify,
} from './metaArea'
import {
  FORMAT_LABELS,
  isVideo,
  PLATFORM_LABELS,
  platformOf,
  type PostFormat,
  toLocalInput,
} from './postModel'
import { accountFor, PostPreview } from './PostPreview'

const FORMATS: Array<{ value: PostFormat; icon: IconType; hint: string }> = [
  { value: 'feed', icon: LuLayoutGrid, hint: 'Fotos, vídeo ou texto' },
  { value: 'reel', icon: LuClapperboard, hint: 'Um vídeo vertical' },
  { value: 'story', icon: LuCircleDashed, hint: 'Some em 24 horas' },
]

const SUCCESS: Record<ComposerWhen, string> = {
  now: 'Post enviado para publicação.',
  schedule: 'Post agendado.',
  draft: 'Rascunho salvo.',
}

function Section({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: ReactNode
}) {
  return (
    <Panel>
      <Stack gap={3}>
        <Box>
          <Text fontWeight="semibold">{title}</Text>
          {hint ? (
            <Text
              color="fg.muted"
              fontSize="sm"
            >
              {hint}
            </Text>
          ) : null}
        </Box>
        {children}
      </Stack>
    </Panel>
  )
}

function Choice({
  selected,
  disabled,
  onClick,
  children,
}: {
  selected: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <chakra.button
      _disabled={{ cursor: 'not-allowed', opacity: 0.55 }}
      _hover={
        selected || disabled ? undefined : { borderColor: 'border.emphasized' }
      }
      alignItems="center"
      aria-pressed={selected}
      bg={selected ? 'colorPalette.subtle' : 'bg.panel'}
      borderColor={selected ? 'colorPalette.solid' : 'border'}
      borderRadius="lg"
      borderWidth="1px"
      colorPalette="blue"
      cursor="pointer"
      disabled={disabled}
      display="flex"
      gap={3}
      minW={0}
      onClick={onClick}
      p={3}
      textAlign="left"
      type="button"
    >
      {children}
    </chakra.button>
  )
}

function Composer({
  companyId,
  selection,
  initial,
}: {
  companyId: string
  selection: MetaSelection
  initial: ComposerState
}) {
  const { page } = selection
  const navigate = useNavigate()
  const create = useCreateMetaPosts(companyId)
  const [state, setState] = useState(initial)
  const [uploading, setUploading] = useState(false)
  const [sending, setSending] = useState<ComposerWhen | null>(null)
  const [error, setError] = useState<{
    message: string
    connection?: boolean
  } | null>(null)
  const [partial, setPartial] = useState<CreateMetaPostsResult | null>(null)

  const patch = (changes: Partial<ComposerState>) => {
    setError(null)
    setState((current) => ({ ...current, ...changes }))
  }

  const togglePlatform = (platform: MetaPlatform) =>
    patch({
      platforms: (['FACEBOOK', 'INSTAGRAM'] as const).filter((option) =>
        option === platform
          ? !state.platforms.includes(option)
          : state.platforms.includes(option)
      ),
    })

  function changeFormat(format: PostFormat) {
    const media =
      format === 'feed'
        ? state.media
        : state.media
            .filter((item) => format === 'story' || isVideo(item))
            .slice(0, 1)
    patch({ format, media })
  }

  async function submit(when: ComposerWhen) {
    const next = { ...state, when }
    const invalid = validateComposer(next)
    if (invalid) {
      setError({ message: invalid })
      return
    }
    setError(null)
    setPartial(null)
    setSending(when)
    try {
      const result = await create.mutateAsync(buildCreateBody(next))
      if (result.failures.length > 0) {
        setPartial(result)
        patch({ platforms: result.failures.map((failure) => failure.platform) })
        return
      }
      const failed = result.posts.some((post) => post.status === 'FAILED')
      if (failed)
        notify('A Meta recusou o agendamento. Veja o motivo no post.', 'error')
      else notify(SUCCESS[when])
      navigate(
        result.posts.length === 1
          ? META_ROUTES.post(result.posts[0].id)
          : META_ROUTES.posts,
        {
          replace: true,
        }
      )
    } catch (err) {
      setError({
        message: metaErrorMessage(
          err,
          'Não foi possível criar o post. Tente novamente.'
        ),
        connection: metaErrorAction(err) === 'connection',
      })
    } finally {
      setSending(null)
    }
  }

  const limit = captionLimit(state.platforms)
  const length = state.message.trim().length
  const scheduling = state.when === 'schedule'
  const busy = uploading || sending !== null
  const singleVideoOnInstagram =
    state.format === 'feed' &&
    state.platforms.includes('INSTAGRAM') &&
    state.media.length === 1 &&
    isVideo(state.media[0])

  return (
    <Grid
      alignItems="start"
      gap={5}
      templateColumns={{ base: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 360px' }}
    >
      <Stack gap={4}>
        <Section title="Onde publicar">
          <SimpleGrid
            columns={{ base: 1, sm: 2 }}
            gap={2}
          >
            {(['FACEBOOK', 'INSTAGRAM'] as const).map((platform) => {
              const missing = platform === 'INSTAGRAM' && !page.instagramAccount
              const selected = state.platforms.includes(platform)
              const account = accountFor(page, platform)
              return (
                <Choice
                  disabled={missing}
                  key={platform}
                  onClick={() => togglePlatform(platform)}
                  selected={selected}
                >
                  {missing ? (
                    <PlatformIcon
                      platform={platform}
                      size={8}
                    />
                  ) : (
                    <PageAvatar
                      name={account.name}
                      size="sm"
                      src={account.picture}
                    />
                  )}
                  <Box
                    flex={1}
                    minW={0}
                  >
                    <Flex
                      align="center"
                      fontSize="sm"
                      fontWeight="semibold"
                      gap={1.5}
                    >
                      <PlatformIcon
                        platform={platform}
                        size={3.5}
                      />
                      {PLATFORM_LABELS[platform]}
                    </Flex>
                    <Text
                      color="fg.muted"
                      fontSize="xs"
                      truncate
                    >
                      {missing ? 'Nenhuma conta vinculada' : account.handle}
                    </Text>
                  </Box>
                  {selected ? (
                    <Icon
                      boxSize={5}
                      color="colorPalette.fg"
                    >
                      <LuCheck />
                    </Icon>
                  ) : null}
                </Choice>
              )
            })}
          </SimpleGrid>
        </Section>

        <Section title="Formato">
          <SimpleGrid
            columns={3}
            gap={2}
          >
            {FORMATS.map((format) => (
              <Choice
                key={format.value}
                onClick={() => changeFormat(format.value)}
                selected={state.format === format.value}
              >
                <Stack
                  gap={1}
                  minW={0}
                >
                  <Icon
                    boxSize={5}
                    color="colorPalette.fg"
                  >
                    <format.icon />
                  </Icon>
                  <Text
                    fontSize="sm"
                    fontWeight="semibold"
                  >
                    {FORMAT_LABELS[format.value]}
                  </Text>
                  <Text
                    color="fg.muted"
                    fontSize="xs"
                  >
                    {format.hint}
                  </Text>
                </Stack>
              </Choice>
            ))}
          </SimpleGrid>
        </Section>

        <Section
          hint={
            state.format === 'feed'
              ? `Até ${MAX_MEDIA} mídias. No Facebook, você também pode publicar só texto.`
              : state.format === 'reel'
                ? 'Escolha um vídeo, de preferência na vertical (9:16).'
                : 'Escolha uma imagem ou um vídeo. Stories não têm legenda.'
          }
          title="Mídias"
        >
          <MediaPicker
            companyId={companyId}
            max={state.format === 'feed' ? MAX_MEDIA : 1}
            onChange={(update) => {
              setError(null)
              setState((current) => ({
                ...current,
                media: update(current.media),
              }))
            }}
            onUploading={setUploading}
            value={state.media}
            videoOnly={state.format === 'reel'}
          />
          {singleVideoOnInstagram ? (
            <Text
              color="fg.muted"
              fontSize="sm"
            >
              No Instagram, um vídeo sozinho é publicado como Reels.
            </Text>
          ) : null}
        </Section>

        {state.format === 'story' ? null : (
          <Panel>
            <Stack gap={2}>
              <Text
                asChild
                fontWeight="semibold"
              >
                <label htmlFor="meta-caption">Legenda</label>
              </Text>
              <Textarea
                id="meta-caption"
                onChange={(event) => patch({ message: event.target.value })}
                placeholder="Escreva o que você quer contar para os clientes..."
                rows={6}
                value={state.message}
              />
              <Text
                color={length > limit ? 'fg.error' : 'fg.muted'}
                fontSize="xs"
                fontVariantNumeric="tabular-nums"
                textAlign="right"
              >
                {length.toLocaleString('pt-BR')} /{' '}
                {limit.toLocaleString('pt-BR')}
              </Text>
              {acceptsLink(state) ? (
                <Stack
                  gap={1}
                  mt={2}
                >
                  <Text
                    asChild
                    fontSize="sm"
                    fontWeight="medium"
                  >
                    <label htmlFor="meta-link">Link (opcional)</label>
                  </Text>
                  <Input
                    id="meta-link"
                    onChange={(event) => patch({ link: event.target.value })}
                    placeholder="https://seusite.com.br"
                    type="url"
                    value={state.link}
                  />
                  <Text
                    color="fg.muted"
                    fontSize="xs"
                  >
                    Aparece em posts do Facebook sem mídia.
                  </Text>
                </Stack>
              ) : null}
            </Stack>
          </Panel>
        )}

        <Section title="Quando publicar">
          <SimpleGrid
            columns={2}
            gap={2}
          >
            <Choice
              onClick={() => patch({ when: 'now' })}
              selected={!scheduling}
            >
              <Icon
                boxSize={5}
                color="colorPalette.fg"
              >
                <LuSend />
              </Icon>
              <Text
                fontSize="sm"
                fontWeight="semibold"
              >
                Agora
              </Text>
            </Choice>
            <Choice
              onClick={() =>
                patch({
                  when: 'schedule',
                  scheduledAt: state.scheduledAt || defaultSchedule(null),
                })
              }
              selected={scheduling}
            >
              <Icon
                boxSize={5}
                color="colorPalette.fg"
              >
                <LuCalendarClock />
              </Icon>
              <Text
                fontSize="sm"
                fontWeight="semibold"
              >
                Agendar
              </Text>
            </Choice>
          </SimpleGrid>
          {scheduling ? (
            <Stack
              gap={1}
              maxW="320px"
            >
              <Text
                asChild
                fontSize="sm"
                fontWeight="medium"
              >
                <label htmlFor="meta-schedule">Data e horário</label>
              </Text>
              <Input
                id="meta-schedule"
                min={toLocalInput(new Date())}
                onChange={(event) => patch({ scheduledAt: event.target.value })}
                type="datetime-local"
                value={state.scheduledAt}
              />
            </Stack>
          ) : null}
        </Section>

        {partial ? (
          <Notice
            title={`Post criado no ${partial.posts.map((post) => PLATFORM_LABELS[platformOf(post.type)]).join(' e ')}, mas faltou uma rede`}
            tone="error"
          >
            {partial.failures.map((failure) => (
              <Text key={failure.platform}>
                {PLATFORM_LABELS[failure.platform]}: {failure.message}
              </Text>
            ))}
            <Text mt={1}>
              Mantivemos o formulário só com a rede que faltou.
            </Text>
            <chakra.span textDecoration="underline">
              <Link to={META_ROUTES.posts}>Ver posts</Link>
            </chakra.span>
          </Notice>
        ) : null}
        {error ? (
          <Notice
            action={error.connection ? <ConnectionLink /> : undefined}
            tone="error"
          >
            {error.message}
          </Notice>
        ) : null}

        <Flex
          gap={2}
          justify="flex-end"
          wrap="wrap"
        >
          <Button
            disabled={busy && sending !== 'draft'}
            loading={sending === 'draft'}
            onClick={() => void submit('draft')}
            variant="outline"
          >
            Salvar rascunho
          </Button>
          <PrimaryButton
            disabled={busy && (sending === null || sending === 'draft')}
            loading={sending === 'now' || sending === 'schedule'}
            onClick={() => void submit(scheduling ? 'schedule' : 'now')}
          >
            {scheduling ? <LuCalendarClock /> : <LuSend />}
            {scheduling ? 'Agendar post' : 'Publicar agora'}
          </PrimaryButton>
        </Flex>
      </Stack>

      <Box>
        <PostPreview
          page={page}
          state={state}
        />
      </Box>
    </Grid>
  )
}

function ComposerLoader({
  companyId,
  selection,
}: {
  companyId: string
  selection: MetaSelection
}) {
  const [params] = useSearchParams()
  const sourceId = params.get('de') ?? ''
  const dayParam = params.get('dia')
  const day = dayParam && /^\d{4}-\d{2}-\d{2}$/.test(dayParam) ? dayParam : null
  const source = useMetaPost(companyId, sourceId)
  const available: MetaPlatform[] = selection.page.instagramAccount
    ? ['FACEBOOK', 'INSTAGRAM']
    : ['FACEBOOK']

  let initial: ComposerState = {
    platforms: available,
    format: 'feed',
    media: [],
    message: '',
    link: '',
    when: day ? 'schedule' : 'now',
    scheduledAt: day ? defaultSchedule(day) : '',
  }

  if (sourceId) {
    if (source.isError && !source.data) {
      return (
        <ErrorState
          error={source.error}
          onRetry={() => void source.refetch()}
          title="Não foi possível carregar o post para duplicar"
        />
      )
    }
    if (!source.data) return <LoadingState title="Carregando o post..." />
    const copy = composerFromPost(source.data)
    const platforms = copy.platforms.filter((platform) =>
      available.includes(platform)
    )
    initial = { ...copy, platforms: platforms.length ? platforms : available }
  }

  return (
    <Composer
      companyId={companyId}
      initial={initial}
      key={`${sourceId}-${day}`}
      selection={selection}
    />
  )
}

export function MetaComposerPage() {
  return (
    <MetaArea
      icon={<LuImagePlus />}
      requirePage
      title="Novo post"
      wide
    >
      {({ companyId, selection }) => (
        <ComposerLoader
          companyId={companyId}
          selection={selection}
        />
      )}
    </MetaArea>
  )
}
