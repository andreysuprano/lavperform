import {
  Box,
  Button,
  Flex,
  Grid,
  Icon,
  Input,
  Spinner,
  Stack,
  Text,
  Textarea,
} from '@chakra-ui/react'
import { type FormEvent, useState } from 'react'
import {
  LuArrowLeft,
  LuBan,
  LuCopy,
  LuExternalLink,
  LuImage,
  LuPencil,
  LuSend,
  LuTrash2,
} from 'react-icons/lu'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { LoadingState } from '@/components'
import { useShellMode } from '@/components/layout/AppLayout/useShellMode'
import { useMetaPost, useMetaPostAction } from '@/hooks/queries/useMetaSocial'
import type {
  MetaPost,
  UpdateMetaPostBody,
} from '@/services/metaSocial.service'

import {
  ConfirmDialog,
  ConnectionLink,
  ErrorState,
  MediaView,
  MetaArea,
  Notice,
  Panel,
  PlatformIcon,
  PrimaryButton,
  StatusBadge,
} from './components'
import { captionError, captionLimit, scheduleError } from './composer'
import {
  META_ROUTES,
  metaErrorAction,
  metaErrorMessage,
  notify,
} from './metaArea'
import {
  formatDateTime,
  formatOf,
  PLATFORM_LABELS,
  platformOf,
  postActions,
  postDateLabel,
  targetName,
  toLocalInput,
  typeLabel,
} from './postModel'

function EditForm({
  post,
  onSave,
  onClose,
}: {
  post: MetaPost
  onSave: (body: UpdateMetaPostBody) => Promise<unknown>
  onClose: () => void
}) {
  const actions = postActions(post)
  const platform = platformOf(post.type)
  const hasCaption = formatOf(post.type) !== 'story'
  // Um horário que já passou não pode ser reaproveitado.
  const initialSchedule =
    post.scheduledAt && new Date(post.scheduledAt) > new Date()
      ? toLocalInput(new Date(post.scheduledAt))
      : ''
  const [message, setMessage] = useState(post.message ?? '')
  const [schedule, setSchedule] = useState(initialSchedule)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<{
    message: string
    connection?: boolean
  } | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const text = message.trim()
    const body: UpdateMetaPostBody = {}
    if (hasCaption) {
      const invalid =
        post.type === 'FACEBOOK_FEED' && !text && !post.link
          ? 'Escreva o texto do post.'
          : captionError(text, [platform])
      if (invalid) return setError({ message: invalid })
      if (text !== (post.message ?? '')) body.message = text
    }
    if (actions.reschedule) {
      if (schedule) {
        const invalid = scheduleError(new Date(schedule), [post.type])
        if (invalid) return setError({ message: invalid })
      }
      if (schedule !== initialSchedule || (post.scheduledAt && !schedule)) {
        body.scheduledAt = schedule ? new Date(schedule).toISOString() : null
      }
    }
    if (Object.keys(body).length === 0) return onClose()
    setSaving(true)
    setError(null)
    try {
      await onSave(body)
      notify('Alterações salvas.')
      onClose()
    } catch (err) {
      setError({
        message: metaErrorMessage(
          err,
          'Não foi possível salvar. Tente novamente.'
        ),
        connection: metaErrorAction(err) === 'connection',
      })
      setSaving(false)
    }
  }

  return (
    <Stack
      as="form"
      gap={3}
      onSubmit={submit}
    >
      {hasCaption ? (
        <Stack gap={1}>
          <Text
            asChild
            fontSize="sm"
            fontWeight="medium"
          >
            <label htmlFor="meta-edit-caption">Legenda</label>
          </Text>
          <Textarea
            id="meta-edit-caption"
            onChange={(event) => setMessage(event.target.value)}
            rows={6}
            value={message}
          />
          <Text
            color="fg.muted"
            fontSize="xs"
            textAlign="right"
          >
            {message.trim().length.toLocaleString('pt-BR')} /{' '}
            {captionLimit([platform]).toLocaleString('pt-BR')}
          </Text>
        </Stack>
      ) : null}
      {actions.reschedule ? (
        <Stack gap={1}>
          <Text
            asChild
            fontSize="sm"
            fontWeight="medium"
          >
            <label htmlFor="meta-edit-schedule">Data e horário</label>
          </Text>
          <Flex
            gap={2}
            wrap="wrap"
          >
            <Input
              id="meta-edit-schedule"
              maxW="280px"
              min={toLocalInput(new Date())}
              onChange={(event) => setSchedule(event.target.value)}
              type="datetime-local"
              value={schedule}
            />
            {schedule ? (
              <Button
                onClick={() => setSchedule('')}
                variant="ghost"
              >
                Tirar agendamento
              </Button>
            ) : null}
          </Flex>
          <Text
            color="fg.muted"
            fontSize="xs"
          >
            Sem data, o post fica salvo como rascunho.
          </Text>
        </Stack>
      ) : null}
      {error ? (
        <Notice
          action={error.connection ? <ConnectionLink /> : undefined}
          tone="error"
        >
          {error.message}
        </Notice>
      ) : null}
      <Flex gap={2}>
        <PrimaryButton
          loading={saving}
          type="submit"
        >
          Salvar alterações
        </PrimaryButton>
        <Button
          disabled={saving}
          onClick={onClose}
          variant="ghost"
        >
          Descartar
        </Button>
      </Flex>
    </Stack>
  )
}

function PostDetail({
  companyId,
  post,
}: {
  companyId: string
  post: MetaPost
}) {
  const navigate = useNavigate()
  const phone = useShellMode() === 'phone'
  const action = useMetaPostAction(companyId, post.id)
  const [editing, setEditing] = useState(false)
  const actions = postActions(post)
  const platform = platformOf(post.type)
  const network = PLATFORM_LABELS[platform]
  const published = post.status === 'PUBLISHED'

  return (
    <Grid
      alignItems="start"
      gap={5}
      templateColumns={{
        base: 'minmax(0, 1fr)',
        lg: post.media.length
          ? 'minmax(0, 1fr) minmax(0, 1fr)'
          : 'minmax(0, 760px)',
      }}
    >
      {post.media.length ? (
        <Stack
          align={{ base: 'flex-start', lg: 'stretch' }}
          direction={{ base: 'row', lg: 'column' }}
          gap={3}
          overflowX={{ base: 'auto', lg: 'visible' }}
        >
          {post.media.map((media) => (
            <Box
              borderRadius="xl"
              flexShrink={0}
              key={media.id}
              overflow="hidden"
              w={{ base: post.media.length > 1 ? '85%' : 'full', lg: 'full' }}
            >
              <MediaView
                maxH={phone ? '360px' : '560px'}
                media={media}
              />
            </Box>
          ))}
        </Stack>
      ) : null}

      <Stack gap={4}>
        <Panel>
          <Stack gap={4}>
            <Flex
              align="center"
              gap={2}
              wrap="wrap"
            >
              <PlatformIcon
                platform={platform}
                size={5}
              />
              <Text fontWeight="semibold">
                {network} · {typeLabel(post.type)}
              </Text>
              <StatusBadge status={post.status} />
            </Flex>
            <Text
              color="fg.muted"
              fontSize="sm"
              mt={-2}
            >
              {postDateLabel(post)}
            </Text>
            {post.status === 'PUBLISHING' ? (
              <Flex
                align="center"
                color="fg.muted"
                fontSize="sm"
                gap={2}
                role="status"
              >
                <Spinner size="sm" />
                Publicando no {network}. Vídeos podem levar alguns minutos.
              </Flex>
            ) : null}
            {editing ? (
              <EditForm
                onClose={() => setEditing(false)}
                onSave={(body) => action.mutateAsync({ kind: 'update', body })}
                post={post}
              />
            ) : (
              <>
                <Text
                  color={post.message ? 'fg' : 'fg.muted'}
                  overflowWrap="anywhere"
                  whiteSpace="pre-wrap"
                >
                  {post.message || 'Sem legenda.'}
                </Text>
                {post.link ? (
                  <a
                    href={post.link}
                    rel="noreferrer"
                    style={{
                      textDecoration: 'underline',
                      overflowWrap: 'anywhere',
                    }}
                    target="_blank"
                  >
                    {post.link}
                  </a>
                ) : null}
                <Flex
                  borderColor="border"
                  borderTopWidth="1px"
                  gap={2}
                  pt={4}
                  wrap="wrap"
                >
                  {actions.publish ? (
                    <ConfirmDialog
                      confirmLabel="Sim, publicar"
                      description={`O post será publicado agora no ${network}.`}
                      icon={<LuSend />}
                      onConfirm={async () => {
                        await action.mutateAsync({ kind: 'publish' })
                        notify('Post enviado para publicação.')
                      }}
                      primary
                      size="sm"
                      title="Publicar agora?"
                      trigger={
                        post.status === 'FAILED'
                          ? 'Tentar publicar de novo'
                          : 'Publicar agora'
                      }
                    />
                  ) : null}
                  {actions.edit ? (
                    <Button
                      onClick={() => setEditing(true)}
                      size="sm"
                      variant="outline"
                    >
                      <LuPencil />
                      Editar
                    </Button>
                  ) : null}
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                  >
                    <Link to={META_ROUTES.duplicate(post.id)}>
                      <LuCopy />
                      Duplicar
                    </Link>
                  </Button>
                  {actions.cancel ? (
                    <ConfirmDialog
                      confirmLabel="Sim, cancelar"
                      danger
                      description="O post não será publicado e não poderá ser editado depois. Você ainda poderá duplicá-lo."
                      icon={<LuBan />}
                      onConfirm={async () => {
                        await action.mutateAsync({ kind: 'cancel' })
                        notify('Agendamento cancelado.')
                      }}
                      size="sm"
                      title="Cancelar este agendamento?"
                      trigger="Cancelar"
                    />
                  ) : null}
                  {actions.remove ? (
                    <ConfirmDialog
                      confirmLabel="Sim, excluir"
                      danger
                      description={
                        published
                          ? `O post será apagado daqui e também do ${network}. Não dá para desfazer.`
                          : 'O post será apagado de vez. Não dá para desfazer.'
                      }
                      icon={<LuTrash2 />}
                      onConfirm={async () => {
                        await action.mutateAsync({ kind: 'delete' })
                        notify('Post excluído.')
                        navigate(META_ROUTES.posts, { replace: true })
                      }}
                      size="sm"
                      title="Excluir este post?"
                      trigger="Excluir"
                    />
                  ) : null}
                </Flex>
                {published && platform === 'INSTAGRAM' ? (
                  <Text
                    color="fg.muted"
                    fontSize="xs"
                  >
                    O Instagram não permite editar a legenda por aqui depois da
                    publicação.
                  </Text>
                ) : null}
              </>
            )}
          </Stack>
        </Panel>

        {post.targets.length && post.status !== 'DRAFT' ? (
          <Panel>
            <Stack gap={4}>
              <Text fontWeight="semibold">Resultado da publicação</Text>
              {post.targets.map((target) => (
                <Stack
                  gap={2}
                  key={target.id}
                >
                  <Flex
                    align="center"
                    gap={2}
                    wrap="wrap"
                  >
                    <PlatformIcon platform={target.platform} />
                    <Text
                      flex={1}
                      fontWeight="medium"
                      minW={0}
                      truncate
                    >
                      {targetName(target) ?? PLATFORM_LABELS[target.platform]}
                    </Text>
                    <StatusBadge
                      status={
                        target.status === 'PENDING' &&
                        post.status === 'PUBLISHING'
                          ? 'PUBLISHING'
                          : target.status
                      }
                    />
                  </Flex>
                  {target.publishedAt ? (
                    <Text
                      color="fg.muted"
                      fontSize="sm"
                    >
                      Publicado em {formatDateTime(target.publishedAt)}
                    </Text>
                  ) : null}
                  {target.errorMessage && target.status !== 'PUBLISHED' ? (
                    <Notice
                      action={
                        /reconecte/i.test(target.errorMessage) ? (
                          <ConnectionLink />
                        ) : undefined
                      }
                      tone="error"
                    >
                      {target.errorMessage}
                    </Notice>
                  ) : null}
                  {target.attempts && target.attempts > 1 ? (
                    <Text
                      color="fg.muted"
                      fontSize="xs"
                    >
                      {target.attempts} tentativas de publicação
                    </Text>
                  ) : null}
                  {target.permalink ? (
                    <Button
                      alignSelf="flex-start"
                      asChild
                      size="sm"
                      variant="outline"
                    >
                      <a
                        href={target.permalink}
                        rel="noreferrer"
                        target="_blank"
                      >
                        Ver no {PLATFORM_LABELS[target.platform]}
                        <LuExternalLink />
                      </a>
                    </Button>
                  ) : null}
                </Stack>
              ))}
            </Stack>
          </Panel>
        ) : null}
      </Stack>
    </Grid>
  )
}

function PostLoader({
  companyId,
  postId,
}: {
  companyId: string
  postId: string
}) {
  const post = useMetaPost(companyId, postId)
  if (post.data)
    return (
      <PostDetail
        companyId={companyId}
        post={post.data}
      />
    )
  if (post.isError) {
    return (
      <ErrorState
        error={post.error}
        onRetry={() => void post.refetch()}
        title="Não foi possível carregar o post"
      />
    )
  }
  return <LoadingState title="Carregando o post..." />
}

export function MetaPostPage() {
  const { postId = '' } = useParams()
  const navigate = useNavigate()
  return (
    <MetaArea
      icon={<LuImage />}
      requirePage
      title="Detalhes do post"
      wide
    >
      {({ companyId }) => (
        <Stack gap={3}>
          <Button
            alignSelf="flex-start"
            onClick={() => {
              // Volta para a lista ou o calendário de onde o usuário veio.
              if ((window.history.state?.idx ?? 0) > 0) navigate(-1)
              else navigate(META_ROUTES.posts)
            }}
            size="sm"
            variant="ghost"
          >
            <Icon>
              <LuArrowLeft />
            </Icon>
            Voltar
          </Button>
          <PostLoader
            companyId={companyId}
            key={postId}
            postId={postId}
          />
        </Stack>
      )}
    </MetaArea>
  )
}
