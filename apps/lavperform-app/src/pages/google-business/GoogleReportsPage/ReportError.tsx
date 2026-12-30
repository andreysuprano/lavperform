import { Button, Flex, Icon, Stack, Text } from '@chakra-ui/react'
import { LuCircleAlert, LuInfo, LuRefreshCw } from 'react-icons/lu'
import { Link } from 'react-router-dom'

import { googleErrorAction, googleErrorMessage } from '../googleArea'

export function ReportError({
  error,
  onRetry,
  title,
}: {
  error: unknown
  onRetry: () => void
  title: string
}) {
  const action = googleErrorAction(error)
  const message = googleErrorMessage(
    error,
    'Tente novamente em alguns instantes.'
  )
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
        color={action === 'none' ? 'fg.muted' : 'orange.500'}
        flexShrink={0}
        mt={0.5}
      >
        {action === 'none' ? <LuInfo /> : <LuCircleAlert />}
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
          {message}
        </Text>
        {action === 'retry' ? (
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
          <Button
            asChild
            mt={2}
            size="sm"
            variant="outline"
          >
            <Link to="/google-meu-negocio">Ir para Conexão</Link>
          </Button>
        ) : null}
      </Stack>
    </Flex>
  )
}
