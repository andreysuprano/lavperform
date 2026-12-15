import {
  Box,
  Card,
  Heading,
  HStack,
  Icon,
  SimpleGrid,
  Stack,
  Text,
} from '@chakra-ui/react'
import { memo, useMemo } from 'react'
import { LuArrowRight } from 'react-icons/lu'
import { Link as RouterLink } from 'react-router-dom'

import { shellDark } from '@/components/layout/AppLayout/shellPalette'
import { useShellMode } from '@/components/layout/AppLayout/useShellMode'
import { useColorModeValue } from '@/components/ui/color-mode'
import { useWhiteLabel } from '@/config'
import { useAuth } from '@/context/AuthContext'
import { companyHasTrafficRead } from '@/utils/tracking/traffic-access'
import { useWhitelabelActive } from '@/whitelabel/hooks'

import { getPlatformShowcaseItems } from './platformShowcaseItems'

/** Vitrine da Início: apresenta os recursos que a empresa pode usar. */
function DashboardPlatformShowcaseBase() {
  const { colorPalette } = useWhiteLabel()
  const { selectedCompany } = useAuth()
  const { isActive: isWhitelabelActive } = useWhitelabelActive()
  const phone = useShellMode() === 'phone'
  const cardBg = useColorModeValue('white', shellDark.card)
  const cardBorder = useColorModeValue('#E4E4E7', shellDark.border)

  const hasTrafficRead = companyHasTrafficRead(selectedCompany?.permissions)
  const items = useMemo(
    () => getPlatformShowcaseItems({ hasTrafficRead, isWhitelabelActive }),
    [hasTrafficRead, isWhitelabelActive]
  )

  return (
    <Stack gap={3}>
      <Stack gap={0.5}>
        <Heading
          fontWeight="semibold"
          size="md"
        >
          Explore a plataforma
        </Heading>
        <Text
          color="fg.muted"
          fontSize="sm"
        >
          Recursos para fidelizar, atender e trazer mais clientes.
        </Text>
      </Stack>
      <SimpleGrid
        columns={{ base: 1, md: 2, xl: 3 }}
        gap={3}
      >
        {items.map(({ cta, description, href, icon: ItemIcon, id, title }) => (
          <Card.Root
            _hover={{
              borderColor: 'colorPalette.solid',
              bg: 'bg.subtle',
            }}
            asChild
            bg={phone ? cardBg : undefined}
            borderColor={phone ? cardBorder : undefined}
            colorPalette={colorPalette}
            key={id}
            size="sm"
            transition="border-color 0.15s ease, background 0.15s ease"
          >
            <RouterLink to={href}>
              <Card.Body
                alignItems="flex-start"
                gap={3}
                p={4}
              >
                <Box
                  bg="colorPalette.subtle"
                  borderRadius="md"
                  color="colorPalette.fg"
                  lineHeight={0}
                  p={2.5}
                >
                  <Icon boxSize={5}>
                    <ItemIcon />
                  </Icon>
                </Box>
                <Box flex={1}>
                  <Text
                    color="fg"
                    fontSize="sm"
                    fontWeight="semibold"
                  >
                    {title}
                  </Text>
                  <Text
                    color="fg.muted"
                    fontSize="sm"
                    mt={0.5}
                  >
                    {description}
                  </Text>
                </Box>
                <HStack
                  color="fg"
                  fontSize="sm"
                  fontWeight="medium"
                  gap={1.5}
                >
                  <Text as="span">{cta}</Text>
                  <Icon boxSize={4}>
                    <LuArrowRight />
                  </Icon>
                </HStack>
              </Card.Body>
            </RouterLink>
          </Card.Root>
        ))}
      </SimpleGrid>
    </Stack>
  )
}

export const DashboardPlatformShowcase = memo(DashboardPlatformShowcaseBase)
