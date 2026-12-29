import { Stack, Text } from '@chakra-ui/react'
import axios from 'axios'
import { Link } from 'react-router-dom'

import { LoadingState } from '@/components'
import type { GoogleMeuNegocioStatus } from '@/services/googleMeuNegocio.service'

export function googleErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string | string[] }
      | undefined
    if (Array.isArray(data?.message)) return data.message.join(' ')
    if (typeof data?.message === 'string' && data.message) return data.message
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}

export function GoogleAreaGate({
  isError,
  isLoading,
  needLocation = false,
  status,
}: {
  isError?: boolean
  isLoading: boolean
  needLocation?: boolean
  status?: GoogleMeuNegocioStatus
}) {
  if (isLoading || (!status && !isError)) {
    return <LoadingState title="Carregando o Google Meu Negócio..." />
  }
  if (isError || !status?.configured) {
    return <Text>Google Meu Negócio indisponível no momento.</Text>
  }
  if (!status.connected) {
    return (
      <Stack gap={2}>
        <Text>Conecte o Google em Conexão</Text>
        <Link to="/google-meu-negocio">Conexão</Link>
      </Stack>
    )
  }
  if (needLocation && !status.selection.locationId) {
    return (
      <Stack gap={2}>
        <Text>Selecione o perfil do Google em Conexão</Text>
        <Link to="/google-meu-negocio">Conexão</Link>
      </Stack>
    )
  }
  return null
}
