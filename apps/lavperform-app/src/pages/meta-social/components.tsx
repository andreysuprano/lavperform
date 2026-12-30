import {
  Avatar,
  Badge,
  Box,
  type BoxProps,
  Button,
  type ButtonProps,
  chakra,
  Dialog,
  Flex,
  Icon,
  Image,
  Portal,
  Stack,
  Text,
} from '@chakra-ui/react'
import { Fragment, type ReactNode, useState } from 'react'
import type { IconType } from 'react-icons'
import { FaFacebook, FaInstagram, FaMeta } from 'react-icons/fa6'
import {
  LuCircleAlert,
  LuCircleCheck,
  LuClock,
  LuFilePen,
  LuImages,
  LuInfo,
  LuPlay,
  LuPlus,
  LuRefreshCw,
  LuTriangleAlert,
  LuType,
} from 'react-icons/lu'
import { Link } from 'react-router-dom'

import { AppContentLayout, LoadingState } from '@/components'
import { useAuth } from '@/context/AuthContext'
import { useMetaSocialStatus } from '@/hooks/queries/useMetaSocial'
import type {
  MetaMedia,
  MetaPlatform,
  MetaPost,
  MetaPostStatus,
  MetaPostTarget,
  MetaSelection,
  MetaSocialStatus,
} from '@/services/metaSocial.service'

import {
  BRAND,
  META_BLUE,
  META_ROUTES,
  metaErrorAction,
  metaErrorMessage,
} from './metaArea'
import {
  isVideo,
  PLATFORM_LABELS,
  platformOf,
  postDateLabel,
  postSummary,
  STATUS_COLORS,
  STATUS_LABELS,
  typeLabel,
} from './postModel'

export function Panel(props: BoxProps) {
  return (
    <Box
      bg="bg.panel"
      borderColor="border"
      borderRadius="xl"
      borderWidth="1px"
      p={4}
      {...props}
    />
  )
}

export function PrimaryButton(props: ButtonProps) {
  return (
    <Button
      _hover={{ bg: '#0d4d75' }}
      bg={BRAND}
      color="white"
      {...props}
    />
  )
}

export function MetaLogo() {
  return <FaMeta color={META_BLUE} />
}

export function IconTile({
  icon: Glyph,
  palette = 'blue',
  size = 10,
}: {
  icon: IconType
  palette?: string
  size?: number
}) {
  return (
    <Flex
      align="center"
      bg="colorPalette.subtle"
      borderRadius="lg"
      boxSize={size}
      color="colorPalette.fg"
      colorPalette={palette}
      flexShrink={0}
      justify="center"
    >
      <Icon boxSize={size / 2}>
        <Glyph />
      </Icon>
    </Flex>
  )
}

export function PlatformIcon({
  platform,
  size = 4,
}: {
  platform: MetaPlatform
  size?: number
}) {
  return (
    <Icon
      aria-label={PLATFORM_LABELS[platform]}
      boxSize={size}
      color={platform === 'FACEBOOK' ? META_BLUE : '#D62976'}
      flexShrink={0}
      role="img"
    >
      {platform === 'FACEBOOK' ? <FaFacebook /> : <FaInstagram />}
    </Icon>
  )
}

export function StatusBadge({ status }: { status: MetaPostTarget['status'] }) {
  return (
    <Badge
      colorPalette={STATUS_COLORS[status]}
      variant="subtle"
    >
      {STATUS_LABELS[status] ?? status}
    </Badge>
  )
}

export function PageAvatar({
  name,
  src,
  size = 'md',
}: {
  name: string
  src?: string | null
  size?: 'xs' | 'sm' | 'md' | 'lg'
}) {
  return (
    <Avatar.Root
      flexShrink={0}
      size={size}
    >
      <Avatar.Fallback name={name} />
      {src ? (
        <Avatar.Image
          referrerPolicy="no-referrer"
          src={src}
        />
      ) : null}
    </Avatar.Root>
  )
}

export function MediaThumb({
  media,
  size = '72px',
  extra = 0,
}: {
  media?: MetaMedia
  size?: string
  extra?: number
}) {
  return (
    <Flex
      align="center"
      bg="bg.muted"
      borderRadius="lg"
      boxSize={size}
      color="fg.muted"
      flexShrink={0}
      justify="center"
      overflow="hidden"
      position="relative"
    >
      {!media ? (
        <Icon boxSize={5}>
          <LuType />
        </Icon>
      ) : isVideo(media) ? (
        <>
          <chakra.video
            h="full"
            muted
            objectFit="cover"
            playsInline
            preload="metadata"
            src={`${media.publicUrl}#t=0.1`}
            w="full"
          />
          <Flex
            align="center"
            bg="blackAlpha.700"
            borderRadius="full"
            boxSize={7}
            color="white"
            justify="center"
            position="absolute"
          >
            <Icon boxSize={3.5}>
              <LuPlay />
            </Icon>
          </Flex>
        </>
      ) : (
        <Image
          alt=""
          h="full"
          loading="lazy"
          objectFit="cover"
          src={media.publicUrl}
          w="full"
        />
      )}
      {extra > 0 ? (
        <Flex
          align="center"
          bg="blackAlpha.800"
          borderRadius="md"
          bottom={1}
          color="white"
          fontSize="xs"
          gap={1}
          position="absolute"
          px={1.5}
          right={1}
        >
          <LuImages aria-hidden />+{extra}
        </Flex>
      ) : null}
    </Flex>
  )
}

export function MediaView({
  media,
  controls = true,
  maxH = '480px',
}: {
  media: MetaMedia
  controls?: boolean
  maxH?: string
}) {
  return isVideo(media) ? (
    <chakra.video
      bg="black"
      controls={controls}
      display="block"
      maxH={maxH}
      muted={!controls}
      objectFit="contain"
      playsInline
      preload="metadata"
      src={controls ? media.publicUrl : `${media.publicUrl}#t=0.1`}
      w="full"
    />
  ) : (
    <Image
      alt={media.originalName}
      bg="bg.muted"
      display="block"
      maxH={maxH}
      objectFit="contain"
      src={media.publicUrl}
      w="full"
    />
  )
}

export function Notice({
  tone = 'info',
  title,
  children,
  action,
}: {
  tone?: 'info' | 'success' | 'warning' | 'error'
  title?: string
  children?: ReactNode
  action?: ReactNode
}) {
  const { palette, Glyph } = {
    info: { palette: 'blue', Glyph: LuInfo },
    success: { palette: 'green', Glyph: LuCircleCheck },
    warning: { palette: 'orange', Glyph: LuTriangleAlert },
    error: { palette: 'red', Glyph: LuCircleAlert },
  }[tone]
  return (
    <Flex
      align="flex-start"
      bg="colorPalette.subtle"
      borderRadius="lg"
      colorPalette={palette}
      gap={3}
      p={3}
      role={tone === 'error' ? 'alert' : 'status'}
      wrap="wrap"
    >
      <Icon
        boxSize={5}
        color="colorPalette.fg"
        flexShrink={0}
        mt={0.5}
      >
        <Glyph />
      </Icon>
      <Stack
        flex="1 1 220px"
        fontSize="sm"
        gap={0.5}
        minW={0}
      >
        {title ? <Text fontWeight="semibold">{title}</Text> : null}
        {children ? <Box overflowWrap="anywhere">{children}</Box> : null}
      </Stack>
      {action}
    </Flex>
  )
}

export function ConnectionLink({
  label = 'Ir para Conexão',
}: {
  label?: string
}) {
  return (
    <Button
      asChild
      size="sm"
      variant="outline"
    >
      <Link to={META_ROUTES.connection}>{label}</Link>
    </Button>
  )
}

export function ErrorState({
  error,
  title,
  onRetry,
}: {
  error: unknown
  title: string
  onRetry?: () => void
}) {
  const action = metaErrorAction(error)
  return (
    <Flex
      align="flex-start"
      bg="bg.subtle"
      borderRadius="lg"
      gap={3}
      p={4}
      role="alert"
    >
      <Icon
        boxSize={5}
        color="orange.500"
        flexShrink={0}
        mt={0.5}
      >
        <LuCircleAlert />
      </Icon>
      <Stack
        align="flex-start"
        gap={1}
      >
        <Text fontWeight="medium">{title}</Text>
        <Text
          color="fg.muted"
          fontSize="sm"
        >
          {metaErrorMessage(error, 'Tente novamente em alguns instantes.')}
        </Text>
        {action === 'retry' && onRetry ? (
          <Button
            mt={2}
            onClick={onRetry}
            size="sm"
            variant="outline"
          >
            <LuRefreshCw />
            Tentar novamente
          </Button>
        ) : null}
        {action === 'connection' ? (
          <Box mt={2}>
            <ConnectionLink />
          </Box>
        ) : null}
      </Stack>
    </Flex>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  children,
}: {
  icon: IconType
  title: string
  description?: string
  children?: ReactNode
}) {
  return (
    <Panel>
      <Stack
        align="center"
        gap={2}
        py={8}
        textAlign="center"
      >
        <IconTile
          icon={icon}
          size={12}
        />
        <Text
          fontWeight="semibold"
          mt={1}
        >
          {title}
        </Text>
        {description ? (
          <Text
            color="fg.muted"
            fontSize="sm"
            maxW="420px"
          >
            {description}
          </Text>
        ) : null}
        {children ? (
          <Flex
            gap={2}
            justify="center"
            mt={2}
            wrap="wrap"
          >
            {children}
          </Flex>
        ) : null}
      </Stack>
    </Panel>
  )
}

export function NewPostButton({ block = false }: { block?: boolean }) {
  return (
    <PrimaryButton
      asChild
      ml="auto"
      w={block ? { base: 'full', md: 'auto' } : undefined}
    >
      <Link to={META_ROUTES.composer}>
        <LuPlus />
        Novo post
      </Link>
    </PrimaryButton>
  )
}

export function ConfirmDialog({
  trigger,
  icon,
  title,
  description,
  confirmLabel,
  danger = false,
  primary = false,
  size,
  onConfirm,
}: {
  trigger: string
  icon?: ReactNode
  title: string
  description: ReactNode
  confirmLabel: string
  danger?: boolean
  primary?: boolean
  size?: ButtonProps['size']
  onConfirm: () => Promise<unknown>
}) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function confirm() {
    setPending(true)
    setError('')
    try {
      await onConfirm()
      setOpen(false)
    } catch (err) {
      setError(
        metaErrorMessage(err, 'Não foi possível concluir. Tente novamente.')
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog.Root
      onOpenChange={(details) => {
        if (pending) return
        setError('')
        setOpen(details.open)
      }}
      open={open}
      placement="center"
      role="alertdialog"
      size="sm"
    >
      <Dialog.Trigger asChild>
        <Button
          bg={primary ? BRAND : undefined}
          color={primary ? 'white' : undefined}
          colorPalette={danger ? 'red' : undefined}
          flexShrink={0}
          size={size}
          variant={primary ? 'solid' : 'outline'}
        >
          {icon}
          {trigger}
        </Button>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content mx={4}>
            <Dialog.Header>
              <Dialog.Title>{title}</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <Dialog.Description color="fg.muted">
                {description}
              </Dialog.Description>
              {error ? (
                <Text
                  color="fg.error"
                  mt={3}
                  role="alert"
                >
                  {error}
                </Text>
              ) : null}
            </Dialog.Body>
            <Dialog.Footer>
              <Dialog.ActionTrigger asChild>
                <Button
                  disabled={pending}
                  variant="outline"
                >
                  Voltar
                </Button>
              </Dialog.ActionTrigger>
              <Button
                bg={danger ? undefined : BRAND}
                color="white"
                colorPalette={danger ? 'red' : undefined}
                loading={pending}
                onClick={() => void confirm()}
              >
                {confirmLabel}
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}

export const POST_STATS: Array<{
  key: 'scheduled' | 'published' | 'draft' | 'failed'
  status: MetaPostStatus
  label: string
  description: string
  icon: IconType
  palette: string
}> = [
  {
    key: 'scheduled',
    status: 'SCHEDULED',
    label: 'Agendados',
    description: 'Na fila para publicar',
    icon: LuClock,
    palette: 'blue',
  },
  {
    key: 'published',
    status: 'PUBLISHED',
    label: 'Publicados',
    description: 'Já estão no ar',
    icon: LuCircleCheck,
    palette: 'green',
  },
  {
    key: 'draft',
    status: 'DRAFT',
    label: 'Rascunhos',
    description: 'Guardados para depois',
    icon: LuFilePen,
    palette: 'gray',
  },
  {
    key: 'failed',
    status: 'FAILED',
    label: 'Com falha',
    description: 'Precisam de atenção',
    icon: LuCircleAlert,
    palette: 'red',
  },
]

export function PostRow({
  post,
  compact = false,
}: {
  post: MetaPost
  compact?: boolean
}) {
  const platform = platformOf(post.type)
  const failure =
    post.status === 'FAILED'
      ? post.targets.find((target) => target.errorMessage)?.errorMessage
      : null
  return (
    <chakra.a
      _hover={{
        textDecoration: 'none',
        '& > div': { borderColor: 'border.emphasized', bg: 'bg.subtle' },
      }}
      asChild
      borderRadius="xl"
      display="block"
    >
      <Link to={META_ROUTES.post(post.id)}>
        <Flex
          align="center"
          bg={compact ? undefined : 'bg.panel'}
          borderColor={compact ? 'transparent' : 'border'}
          borderRadius="xl"
          borderWidth="1px"
          gap={3}
          p={compact ? 2 : 3}
          transition="background 0.15s, border-color 0.15s"
        >
          <MediaThumb
            extra={compact ? 0 : Math.max(post.media.length - 1, 0)}
            media={post.media[0]}
            size={compact ? '48px' : '72px'}
          />
          <Stack
            flex={1}
            gap={1}
            minW={0}
          >
            <Flex
              align="center"
              gap={2}
              wrap="wrap"
            >
              <PlatformIcon platform={platform} />
              <Text
                color="fg.muted"
                fontSize="sm"
              >
                {compact
                  ? PLATFORM_LABELS[platform]
                  : `${PLATFORM_LABELS[platform]} · ${typeLabel(post.type)}`}
              </Text>
              {compact ? null : <StatusBadge status={post.status} />}
            </Flex>
            <Text
              color={post.message || post.link ? 'fg' : 'fg.muted'}
              fontSize={compact ? 'sm' : 'md'}
              fontWeight="medium"
              lineClamp={compact ? 1 : 2}
              overflowWrap="anywhere"
            >
              {postSummary(post)}
            </Text>
            <Text
              color="fg.muted"
              fontSize="xs"
            >
              {postDateLabel(post)}
            </Text>
            {failure ? (
              <Text
                color="fg.error"
                fontSize="sm"
                lineClamp={1}
              >
                {failure}
              </Text>
            ) : null}
          </Stack>
        </Flex>
      </Link>
    </chakra.a>
  )
}

type AreaProps = {
  title: string
  icon: ReactNode
  action?: ReactNode
  wide?: boolean
} & (
  | {
      requirePage: true
      children: (area: {
        companyId: string
        status: MetaSocialStatus
        selection: MetaSelection
      }) => ReactNode
    }
  | {
      requirePage?: false
      children: (area: {
        companyId: string
        status: MetaSocialStatus
      }) => ReactNode
    }
)

/** Moldura das telas: carrega a conexão e reinicia o estado ao trocar de loja. */
export function MetaArea(props: AreaProps) {
  const { selectedCompany } = useAuth()
  const companyId = selectedCompany?.id ?? ''
  const query = useMetaSocialStatus(companyId)
  const status = query.data
  const ready = Boolean(
    status?.configured && (!props.requirePage || status.selection)
  )

  let body: ReactNode
  if (!status && query.isError) {
    body = (
      <ErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        title="Não foi possível carregar as redes sociais"
      />
    )
  } else if (!status) {
    body = <LoadingState title="Carregando as redes sociais..." />
  } else if (!status.configured) {
    body = (
      <EmptyState
        icon={FaMeta}
        title="Redes Sociais indisponível no momento."
      />
    )
  } else if (!props.requirePage) {
    body = props.children({ companyId, status })
  } else if (!status.selection) {
    body = (
      <EmptyState
        description={
          status.connected
            ? 'Escolha a página do Facebook desta loja para criar e acompanhar posts.'
            : 'Conecte o Facebook e o Instagram da loja para criar e agendar posts por aqui.'
        }
        icon={FaMeta}
        title={
          status.connected
            ? 'Escolha a página da loja'
            : 'Conecte suas redes sociais'
        }
      >
        <PrimaryButton asChild>
          <Link to={META_ROUTES.connection}>Ir para Conexão</Link>
        </PrimaryButton>
      </EmptyState>
    )
  } else {
    body = (
      <Stack gap={4}>
        {status.needsAttention ? (
          <Notice
            action={<ConnectionLink label="Reconectar" />}
            title="O acesso à conta da Meta expirou"
            tone="warning"
          >
            Reconecte a conta para que os posts continuem sendo publicados.
          </Notice>
        ) : null}
        {props.children({ companyId, status, selection: status.selection })}
      </Stack>
    )
  }

  return (
    <Box
      maxW={props.wide ? '1100px' : '760px'}
      w="full"
    >
      <AppContentLayout
        action={ready ? props.action : undefined}
        icon={props.icon}
        title={props.title}
      >
        <Fragment key={companyId}>{body}</Fragment>
      </AppContentLayout>
    </Box>
  )
}
