import {
  Badge,
  Box,
  Button,
  chakra,
  Flex,
  Icon,
  SimpleGrid,
  Stack,
  Text,
} from '@chakra-ui/react'
import { useState } from 'react'
import {
  LuCalendarClock,
  LuCircleCheck,
  LuImages,
  LuSend,
  LuUnplug,
} from 'react-icons/lu'
import { Link, useSearchParams } from 'react-router-dom'

import {
  useDisconnectMeta,
  useSaveMetaSelection,
  useStartMetaOauth,
} from '@/hooks/queries/useMetaSocial'
import type {
  MetaConnection,
  MetaPage,
  MetaSocialStatus,
} from '@/services/metaSocial.service'

import {
  ConfirmDialog,
  IconTile,
  MetaArea,
  MetaLogo,
  Notice,
  PageAvatar,
  Panel,
  PlatformIcon,
  PrimaryButton,
} from './components'
import { META_ROUTES, metaErrorMessage, notify } from './metaArea'

const BENEFITS = [
  {
    icon: LuSend,
    palette: 'blue',
    title: 'Publique nas duas redes',
    text: 'Crie um post e envie para o Facebook e o Instagram de uma vez.',
  },
  {
    icon: LuCalendarClock,
    palette: 'purple',
    title: 'Agende com antecedência',
    text: 'Deixe os posts da semana prontos e acompanhe pelo calendário.',
  },
  {
    icon: LuImages,
    palette: 'pink',
    title: 'Fotos, vídeos e stories',
    text: 'Publique no feed, em Reels e nos Stories usando suas mídias.',
  },
]

function useConnect(companyId: string) {
  const start = useStartMetaOauth(companyId)
  const [error, setError] = useState('')
  async function connect() {
    setError('')
    try {
      const { url } = await start.mutateAsync()
      window.location.assign(url)
    } catch (err) {
      setError(
        metaErrorMessage(
          err,
          'Não foi possível abrir o login da Meta. Tente novamente.'
        )
      )
    }
  }
  return { connect, error, pending: start.isPending }
}

function Welcome({
  onConnect,
  pending,
}: {
  onConnect: () => void
  pending: boolean
}) {
  return (
    <Panel p={{ base: 5, md: 8 }}>
      <Stack
        align="center"
        gap={3}
        textAlign="center"
      >
        <Flex gap={3}>
          <PlatformIcon
            platform="FACEBOOK"
            size={10}
          />
          <PlatformIcon
            platform="INSTAGRAM"
            size={10}
          />
        </Flex>
        <Text
          fontSize="xl"
          fontWeight="semibold"
          mt={2}
        >
          Conecte o Facebook e o Instagram da loja
        </Text>
        <Text
          color="fg.muted"
          maxW="480px"
        >
          Entre com a conta do Facebook que administra a página da loja. O
          Instagram profissional vinculado à página vem junto.
        </Text>
        <PrimaryButton
          loading={pending}
          mt={2}
          onClick={onConnect}
          size="lg"
        >
          Conectar Facebook e Instagram
        </PrimaryButton>
      </Stack>
      <SimpleGrid
        columns={{ base: 1, md: 3 }}
        gap={5}
        mt={8}
      >
        {BENEFITS.map((item) => (
          <Stack
            gap={2}
            key={item.title}
          >
            <IconTile
              icon={item.icon}
              palette={item.palette}
            />
            <Text fontWeight="semibold">{item.title}</Text>
            <Text
              color="fg.muted"
              fontSize="sm"
            >
              {item.text}
            </Text>
          </Stack>
        ))}
      </SimpleGrid>
    </Panel>
  )
}

function PageCard({
  page,
  selected,
  disabled,
  onSelect,
}: {
  page: MetaPage
  selected: boolean
  disabled: boolean
  onSelect: () => void
}) {
  const instagram = page.instagramAccount
  return (
    <chakra.button
      _hover={selected ? undefined : { borderColor: 'border.emphasized' }}
      alignItems="center"
      aria-pressed={selected}
      bg={selected ? 'colorPalette.subtle' : 'bg.panel'}
      borderColor={selected ? 'colorPalette.solid' : 'border'}
      borderRadius="xl"
      borderWidth="1px"
      colorPalette="blue"
      cursor={selected ? 'default' : 'pointer'}
      disabled={disabled}
      display="flex"
      gap={3}
      onClick={() => {
        if (!selected) onSelect()
      }}
      p={4}
      textAlign="left"
      type="button"
      w="full"
    >
      <PageAvatar
        name={page.name}
        size="lg"
        src={page.pictureUrl}
      />
      <Stack
        flex={1}
        gap={1}
        minW={0}
      >
        <Flex
          align="center"
          gap={2}
        >
          <PlatformIcon platform="FACEBOOK" />
          <Text
            fontWeight="semibold"
            truncate
          >
            {page.name}
          </Text>
        </Flex>
        <Flex
          align="center"
          color="fg.muted"
          fontSize="sm"
          gap={2}
        >
          <PlatformIcon platform="INSTAGRAM" />
          <Text truncate>
            {instagram
              ? instagram.username
                ? `@${instagram.username}`
                : instagram.name || 'Instagram vinculado'
              : 'Sem Instagram vinculado'}
          </Text>
        </Flex>
      </Stack>
      {selected ? (
        <Flex
          align="center"
          color="colorPalette.fg"
          flexShrink={0}
          fontSize="sm"
          fontWeight="medium"
          gap={1}
        >
          <Icon boxSize={5}>
            <LuCircleCheck />
          </Icon>
          <Box
            as="span"
            display={{ base: 'none', sm: 'inline' }}
          >
            Em uso
          </Box>
        </Flex>
      ) : (
        <Text
          color="fg.muted"
          flexShrink={0}
          fontSize="sm"
          fontWeight="medium"
        >
          Usar
        </Text>
      )}
    </chakra.button>
  )
}

function ConnectionBlock({
  companyId,
  connection,
  selectedId,
}: {
  companyId: string
  connection: MetaConnection
  selectedId?: string
}) {
  const save = useSaveMetaSelection(companyId)
  const disconnect = useDisconnectMeta(companyId)
  const name = connection.metaUserName || 'Conta da Meta'

  async function select(page: MetaPage) {
    try {
      await save.mutateAsync(page.id)
      notify(`Agora os posts saem em ${page.name}.`)
    } catch (err) {
      notify(
        metaErrorMessage(err, 'Não foi possível escolher a página.'),
        'error'
      )
    }
  }

  return (
    <Panel>
      <Flex
        align="center"
        gap={3}
        justify="space-between"
        mb={4}
        wrap="wrap"
      >
        <Box minW={0}>
          <Text
            color="fg.muted"
            fontSize="sm"
          >
            Conta conectada
          </Text>
          <Flex
            align="center"
            gap={2}
            wrap="wrap"
          >
            <Text fontWeight="semibold">{name}</Text>
            <Badge
              colorPalette={connection.status === 'ACTIVE' ? 'green' : 'orange'}
            >
              {connection.status === 'ACTIVE' ? 'Ativa' : 'Acesso expirado'}
            </Badge>
          </Flex>
        </Box>
        <ConfirmDialog
          confirmLabel="Sim, desconectar"
          danger
          description={`A conta ${name} será desconectada e os posts agendados por ela serão cancelados. O que já foi publicado continua no Facebook e no Instagram.`}
          icon={<LuUnplug />}
          onConfirm={async () => {
            await disconnect.mutateAsync(connection.id)
            notify('Conta desconectada.')
          }}
          title="Desconectar conta da Meta?"
          trigger="Desconectar"
        />
      </Flex>
      {connection.pages.length === 0 ? (
        <Text
          color="fg.muted"
          fontSize="sm"
        >
          Nenhuma página foi liberada nesta conta. Reconecte e marque a página
          da loja na tela da Meta.
        </Text>
      ) : (
        <Stack gap={2}>
          <Text
            color="fg.muted"
            fontSize="sm"
            fontWeight="medium"
          >
            Página usada por esta loja
          </Text>
          {connection.pages.map((page) => (
            <PageCard
              disabled={save.isPending}
              key={page.id}
              onSelect={() => void select(page)}
              page={page}
              selected={page.id === selectedId}
            />
          ))}
        </Stack>
      )}
    </Panel>
  )
}

function Connection({
  companyId,
  status,
}: {
  companyId: string
  status: MetaSocialStatus
}) {
  const [params] = useSearchParams()
  const { connect, error, pending } = useConnect(companyId)
  const oauthError = params.get('error')
  const { selection } = status

  return (
    <Stack gap={4}>
      {params.get('connected') && status.connected ? (
        <Notice
          title="Conta conectada com sucesso."
          tone="success"
        >
          {selection
            ? 'Tudo pronto para criar posts.'
            : 'Agora escolha a página desta loja.'}
        </Notice>
      ) : null}
      {oauthError ? (
        <Notice tone={oauthError === 'cancelled' ? 'warning' : 'error'}>
          {oauthError === 'cancelled'
            ? 'A conexão foi cancelada. Tente de novo quando quiser.'
            : 'Não foi possível conectar a conta da Meta. Tente novamente.'}
        </Notice>
      ) : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {status.needsAttention ? (
        <Notice
          action={
            <PrimaryButton
              loading={pending}
              onClick={() => void connect()}
              size="sm"
            >
              Reconectar
            </PrimaryButton>
          }
          title="O acesso à conta da Meta expirou"
          tone="warning"
        >
          Reconecte a conta para que os posts continuem sendo publicados.
        </Notice>
      ) : null}

      {status.connected ? (
        <>
          {status.connections.map((connection) => (
            <ConnectionBlock
              companyId={companyId}
              connection={connection}
              key={connection.id}
              selectedId={selection?.facebookPageId}
            />
          ))}
          {selection && !selection.page.instagramAccount ? (
            <Notice title="Esta página não tem Instagram vinculado">
              Para publicar no Instagram, vincule uma conta profissional à
              página nas configurações do Facebook e depois reconecte aqui.
            </Notice>
          ) : null}
          <Flex
            gap={2}
            wrap="wrap"
          >
            {selection ? (
              <PrimaryButton asChild>
                <Link to={META_ROUTES.composer}>Criar post</Link>
              </PrimaryButton>
            ) : null}
            {status.needsAttention ? null : (
              <Button
                loading={pending}
                onClick={() => void connect()}
                variant="outline"
              >
                Reconectar ou trocar de conta
              </Button>
            )}
          </Flex>
        </>
      ) : (
        <Welcome
          onConnect={() => void connect()}
          pending={pending}
        />
      )}
    </Stack>
  )
}

export function MetaConnectionPage() {
  return (
    <MetaArea
      icon={<MetaLogo />}
      title="Conexão"
    >
      {(area) => <Connection {...area} />}
    </MetaArea>
  )
}
