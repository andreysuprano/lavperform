import { Box, Grid, Stack, Text } from '@chakra-ui/react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import {
  CompanyIntegrationForm,
  Empty,
  LoadingState,
  OpenApiIntegrationSection,
  SocialConnectionsSection,
} from '@/components'
import { ExtensionInstallSection } from '@/components/features/settings/integrations/ExtensionInstallSection/ExtensionInstallSection'
import { useAuth } from '@/context/AuthContext'
import { integrationService } from '@/services'
import type { CompanyIntegration } from '@/types'
import { logger } from '@/utils/logger'

// Conexões com redes sociais e Google ficam ocultas por enquanto: o recurso
// volta numa próxima versão. Basta trocar para true para exibir de novo.
const SHOW_SOCIAL_CONNECTIONS = false

const byName = (a: CompanyIntegration, b: CompanyIntegration) =>
  a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })

export const CompanyIntegrationList = () => {
  const [integrations, setIntegrations] = useState<CompanyIntegration[]>([])
  const [loading, setLoading] = useState(true)
  const { selectedCompany } = useAuth()

  const fetchIntegrations = useCallback(async () => {
    if (!selectedCompany?.id) return

    setLoading(true)
    try {
      const { data } = await integrationService.getCompanyIntegration(
        selectedCompany.id
      )
      setIntegrations(data)
    } catch (err) {
      logger.error(err)
    } finally {
      setLoading(false)
    }
  }, [selectedCompany?.id])

  useEffect(() => {
    fetchIntegrations()
  }, [fetchIntegrations])

  const sortedIntegrations = useMemo(
    () => [...integrations].sort(byName),
    [integrations]
  )

  if (!selectedCompany) return null

  return (
    <Stack gap={4}>
      {SHOW_SOCIAL_CONNECTIONS && <SocialConnectionsSection />}
      {/* Telas grandes: integrações à esquerda e extensão fixa à direita.
          Telas menores: tudo numa coluna, com a extensão abaixo da lista. */}
      <Grid
        alignItems="start"
        gap={6}
        templateColumns={{ base: 'minmax(0, 1fr)', xl: 'minmax(0, 1fr) 360px' }}
      >
        <Stack gap={4}>
          <Text
            color="fg.muted"
            fontSize="sm"
            fontWeight="semibold"
          >
            Sistemas da lavanderia
          </Text>

          {loading ? (
            <LoadingState />
          ) : integrations.length === 0 ? (
            <Empty
              description="Nenhuma integração foi encontrada."
              title="Nenhuma integração encontrada"
            />
          ) : (
            <Grid
              gap={4}
              templateColumns="repeat(auto-fill, minmax(min(300px, 100%), 1fr))"
            >
              {sortedIntegrations.map((integration) => {
                const defaultIntegration =
                  integration.digitalMenuIntegrations[0]

                return (
                  <CompanyIntegrationForm
                    active={
                      !!defaultIntegration &&
                      defaultIntegration.active !== false
                    }
                    apiPassword={defaultIntegration?.password}
                    apiSecret={defaultIntegration?.apiSecret}
                    codigoLoja={defaultIntegration?.merchantId}
                    key={integration.id}
                    logo={integration.logoUrl}
                    name={integration.name}
                    onSuccess={fetchIntegrations}
                    optionalFields={integration.optionalFields}
                    partnerId={integration.id}
                    partnerSlug={integration.partnerSlug}
                    requiredFields={integration.requiredFields}
                    session={defaultIntegration?.session}
                    token={defaultIntegration?.apiKey}
                    urlCardapio={defaultIntegration?.digitalMenuUrl}
                    webhook={
                      integration.baseUrlWebhook && selectedCompany.id
                        ? `${integration.baseUrlWebhook}${selectedCompany.id}`
                        : undefined
                    }
                  />
                )
              })}
            </Grid>
          )}

          <OpenApiIntegrationSection />
        </Stack>

        <Box
          position={{ xl: 'sticky' }}
          top={{ xl: 4 }}
        >
          <ExtensionInstallSection />
        </Box>
      </Grid>
    </Stack>
  )
}
