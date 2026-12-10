import { SimpleGrid, Stack, Text } from '@chakra-ui/react'
import { useCallback, useEffect, useState } from 'react'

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

  if (!selectedCompany) return null

  return (
    <Stack gap={4}>
      <ExtensionInstallSection />
      <SocialConnectionsSection />
      <Text
        color="fg.muted"
        fontSize="sm"
        fontWeight="semibold"
      >
        Sistemas da lavanderia
      </Text>
      <OpenApiIntegrationSection />

      {loading ? (
        <LoadingState />
      ) : integrations.length === 0 ? (
        <Empty
          description="Nenhuma integração foi encontrada."
          title="Nenhuma integração encontrada"
        />
      ) : (
        <SimpleGrid
          columns={{ base: 1, md: 2, lg: 3, '2xl': 4 }}
          gap={4}
        >
          {integrations.map((integration) => {
            const defaultIntegration = integration.digitalMenuIntegrations[0]

            return (
              <CompanyIntegrationForm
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
        </SimpleGrid>
      )}
    </Stack>
  )
}
