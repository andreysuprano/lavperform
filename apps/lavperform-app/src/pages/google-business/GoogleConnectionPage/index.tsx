import {
  Box,
  Button,
  Flex,
  NativeSelect,
  Stack,
  Text,
} from '@chakra-ui/react'
import { useEffect, useState } from 'react'
import { FcGoogle } from 'react-icons/fc'
import { useSearchParams } from 'react-router-dom'

import { AppContentLayout, LoadingState } from '@/components'
import { useAuth } from '@/context/AuthContext'
import {
  useDisconnectGoogle,
  useGoogleAdsCustomers,
  useGoogleLocations,
  useGoogleMeuNegocioStatus,
  useSaveGoogleSelection,
  useStartGoogleOauth,
} from '@/hooks/queries/useGoogleMeuNegocio'

import { GooglePageShell } from '../GooglePageShell'
import { DisconnectGoogleDialog } from './DisconnectGoogleDialog'

export function GoogleConnectionPage() {
  const { selectedCompany } = useAuth()
  const companyId = selectedCompany?.id ?? ''
  const [params] = useSearchParams()
  const status = useGoogleMeuNegocioStatus(companyId)
  const start = useStartGoogleOauth(companyId)
  const disconnect = useDisconnectGoogle(companyId)
  const save = useSaveGoogleSelection(companyId)
  const connectionId =
    status.data?.selection.connectionId ||
    status.data?.connections[0]?.id ||
    ''
  const locations = useGoogleLocations(companyId, connectionId)
  const ads = useGoogleAdsCustomers(companyId, connectionId)
  const [locationId, setLocationId] = useState('')
  const [adsCustomerId, setAdsCustomerId] = useState('')

  useEffect(() => {
    setLocationId(status.data?.selection.locationId ?? '')
    setAdsCustomerId(status.data?.selection.adsCustomerId ?? '')
  }, [status.data?.selection.adsCustomerId, status.data?.selection.locationId])

  const body = (() => {
    if (status.isLoading || (!status.data && !status.isError)) {
      return <LoadingState title="Carregando a conexão..." />
    }
    if (status.isError || !status.data?.configured) {
      return (
        <Text>Google Meu Negócio indisponível no momento.</Text>
      )
    }
    return (
      <Stack gap={4}>
        {params.get('connected') ? (
          <Text color="green.600">Conta Google conectada.</Text>
        ) : null}
        {params.get('error') ? (
          <Text color="red.600">{params.get('error')}</Text>
        ) : null}
        {status.data.needsAttention ? (
          <Box
            bg="bg.panel"
            borderColor="border"
            borderRadius="xl"
            borderWidth="1px"
            p={4}
          >
            <Text fontWeight="semibold">Precisa de atenção</Text>
            <Flex
              gap={2}
              mt={3}
            >
              <Button
                onClick={() => status.refetch()}
                variant="outline"
              >
                Tentar de novo
              </Button>
              <Button
                bg="#093A58"
                color="white"
                loading={start.isPending}
                onClick={async () => {
                  const result = await start.mutateAsync()
                  window.location.href = result.url
                }}
              >
                Reconectar
              </Button>
            </Flex>
          </Box>
        ) : null}
        <Box
          bg="bg.panel"
          borderColor="border"
          borderRadius="xl"
          borderWidth="1px"
          p={4}
        >
          <Button
            bg="#093A58"
            color="white"
            loading={start.isPending}
            onClick={async () => {
              const result = await start.mutateAsync()
              window.location.href = result.url
            }}
          >
            Conectar conta Google
          </Button>
        </Box>
        <Box
          bg="bg.panel"
          borderColor="border"
          borderRadius="xl"
          borderWidth="1px"
          p={4}
        >
          <Text
            fontWeight="semibold"
            mb={3}
          >
            Contas conectadas
          </Text>
          {status.data.connections.length === 0 ? (
            <Text color="fg.muted">Nenhuma conta conectada ainda.</Text>
          ) : (
            <Stack gap={3}>
              {status.data.connections.map((connection) => (
                <Flex
                  align="center"
                  gap={3}
                  justify="space-between"
                  key={connection.id}
                  wrap="wrap"
                >
                  <Text
                    fontWeight="medium"
                    overflowWrap="anywhere"
                  >
                    {connection.email}
                  </Text>
                  <DisconnectGoogleDialog
                    email={connection.email}
                    onConfirm={() => disconnect.mutateAsync(connection.id)}
                  />
                </Flex>
              ))}
            </Stack>
          )}
        </Box>
        {connectionId ? (
          <Stack
            bg="bg.panel"
            borderColor="border"
            borderRadius="xl"
            borderWidth="1px"
            gap={3}
            p={4}
          >
            <Text fontWeight="semibold">Seleção ativa</Text>
            <Box>
              <Text
                asChild
                color="fg.muted"
                display="block"
                fontSize="sm"
                mb={1}
              >
                <label htmlFor="google-location">Perfil do Google Meu Negócio</label>
              </Text>
              <NativeSelect.Root>
                <NativeSelect.Field
    cursor="pointer"
    id="google-location"
                  onChange={(event) => setLocationId(event.target.value)}
                  value={locationId}
                >
                  <option value="">Selecione o perfil</option>
                  {(locations.data ?? []).map((location) => (
                    <option
                      key={location.locationId}
                      value={location.locationId}
                    >
                      {location.title}
                    </option>
                  ))}
                </NativeSelect.Field>
    <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Box>
            <Box>
              <Text
                asChild
                color="fg.muted"
                display="block"
                fontSize="sm"
                mb={1}
              >
                <label htmlFor="google-ads-customer">Conta do Google Ads</label>
              </Text>
              <NativeSelect.Root>
                <NativeSelect.Field
    cursor="pointer"
    id="google-ads-customer"
                  onChange={(event) => setAdsCustomerId(event.target.value)}
                  value={adsCustomerId}
                >
                  <option value="">Selecione a conta Ads</option>
                  {(ads.data ?? []).map((customer) => (
                    <option
                      key={customer.customerId}
                      value={customer.customerId}
                    >
                      {customer.descriptiveName || customer.customerId}
                      {customer.manager ? ' (manager)' : ''}
                    </option>
                  ))}
                </NativeSelect.Field>
    <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Box>
            <Button
              alignSelf="flex-start"
              bg="#093A58"
              color="white"
              disabled={!locationId}
              loading={save.isPending}
              onClick={() =>
                save.mutateAsync({
                  connectionId,
                  locationId,
                  adsCustomerId: adsCustomerId || null,
                })
              }
            >
              Salvar seleção
            </Button>
          </Stack>
        ) : null}
      </Stack>
    )
  })()

  return (
    <AppContentLayout
      icon={<FcGoogle />}
      title="Conexão"
    >
      <GooglePageShell>{body}</GooglePageShell>
    </AppContentLayout>
  )
}
