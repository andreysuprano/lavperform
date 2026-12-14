import { Flex, Icon, Link, Text } from '@chakra-ui/react'
import { RiArrowRightLine, RiErrorWarningFill } from 'react-icons/ri'
import { Link as RouterLink } from 'react-router-dom'

import { useAuth } from '@/context/AuthContext'
import { useMetaIntegrationAvailability } from '@/hooks/queries'

export function MetaAccessIssueBanner() {
  const { selectedCompany } = useAuth()
  const { data: metaAvailability } = useMetaIntegrationAvailability(
    selectedCompany?.id,
  )

  if (!metaAvailability?.metaAccessIssue) return null

  return (
    <Flex
      align="center"
      bg="red.600"
      color="white"
      gap={3}
      mb={4}
      px={4}
      py={2}
      role="alert"
      rounded="md"
    >
      <Icon as={RiErrorWarningFill} boxSize={5} flexShrink={0} />
      <Text flex={1} fontSize="sm" minW={0}>
        A Meta não reconhece mais a conta do WhatsApp oficial. Desconecte e
        conecte de novo para voltar a criar templates e enviar campanhas.
      </Text>
      <Link
        alignItems="center"
        asChild
        color="white"
        display="inline-flex"
        fontSize="sm"
        fontWeight="semibold"
        gap={1}
      >
        <RouterLink to="/channels/whatsapp-business-api">
          Reconectar
          <Icon as={RiArrowRightLine} boxSize={4} />
        </RouterLink>
      </Link>
    </Flex>
  )
}
