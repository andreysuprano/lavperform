import {
  Box,
  Button,
  Card,
  Circle,
  Flex,
  Icon,
  Link,
  SimpleGrid,
  Stack,
  Text,
} from '@chakra-ui/react'
import { memo } from 'react'
import { LuExternalLink, LuKeyRound } from 'react-icons/lu'

import { useWhiteLabel } from '@/config'
import { OPEN_API_DOCS } from '@/utils/constants/appMenuLinks'

type Props = {
  onCtaClick?: () => void
}

const STEPS = [
  {
    title: 'Pegue sua chave',
    description: 'Copie o código da loja e o token de acesso.',
  },
  {
    title: 'Envie ao seu sistema',
    description: 'Repasse a chave e a documentação para o suporte dele.',
  },
  {
    title: 'Pronto',
    description: 'Pedidos e clientes chegam aqui automaticamente.',
  },
]

function OpenApiDocsCardBase({ onCtaClick }: Props) {
  const { colors, colorPalette } = useWhiteLabel()
  const { icon, href } = OPEN_API_DOCS

  return (
    <Card.Root
      overflow="hidden"
      style={{
        backgroundImage: `linear-gradient(135deg, ${colors.primary}14 0%, transparent 55%)`,
      }}
      variant="outline"
      w="full"
    >
      <Card.Body
        gap={6}
        p={{ base: 5, md: 6 }}
      >
        <Flex
          align={{ base: 'flex-start', lg: 'center' }}
          direction={{ base: 'column', lg: 'row' }}
          gap={5}
          justify="space-between"
        >
          <Flex
            align="flex-start"
            gap={4}
          >
            <Box
              borderRadius="xl"
              flexShrink={0}
              lineHeight={0}
              p={3}
              style={{ background: `${colors.primary}1f` }}
            >
              <Icon
                as={icon}
                boxSize={6}
                style={{ color: colors.primary }}
              />
            </Box>
            <Stack gap={1}>
              <Text
                color="fg.muted"
                fontSize="sm"
                fontWeight="medium"
              >
                Seu sistema não está na lista?
              </Text>
              <Text
                fontSize={{ base: 'lg', md: 'xl' }}
                fontWeight="bold"
                lineHeight="short"
              >
                Conecte pela nossa API Aberta
              </Text>
              <Text
                color="fg.muted"
                maxW="2xl"
              >
                Qualquer sistema pode enviar pedidos e clientes para cá. Basta
                seguir os três passos abaixo.
              </Text>
            </Stack>
          </Flex>

          <Flex
            flexShrink={0}
            gap={3}
            w={{ base: 'full', lg: 'auto' }}
            wrap="wrap"
          >
            {onCtaClick && (
              <Button
                colorPalette={colorPalette}
                flex={{ base: 1, lg: 'none' }}
                onClick={onCtaClick}
                type="button"
              >
                <LuKeyRound />
                Pegar minha chave
              </Button>
            )}
            <Button
              asChild
              flex={{ base: 1, lg: 'none' }}
              variant="outline"
            >
              <Link
                _hover={{ textDecoration: 'none' }}
                href={href}
                rel="noopener noreferrer"
                target="_blank"
                textDecoration="none"
              >
                Ver documentação
                <LuExternalLink />
              </Link>
            </Button>
          </Flex>
        </Flex>

        <SimpleGrid
          columns={{ base: 1, md: 3 }}
          gap={3}
        >
          {STEPS.map((step, index) => (
            <Flex
              align="flex-start"
              bg="bg.panel"
              borderColor="border.muted"
              borderRadius="lg"
              borderWidth="1px"
              gap={3}
              key={step.title}
              p={4}
            >
              <Circle
                color="white"
                flexShrink={0}
                fontSize="sm"
                fontWeight="bold"
                size={7}
                style={{ background: colors.primary }}
              >
                {index + 1}
              </Circle>
              <Stack gap={0.5}>
                <Text fontWeight="semibold">{step.title}</Text>
                <Text
                  color="fg.muted"
                  fontSize="sm"
                >
                  {step.description}
                </Text>
              </Stack>
            </Flex>
          ))}
        </SimpleGrid>
      </Card.Body>
    </Card.Root>
  )
}

const OpenApiDocsCard = memo(OpenApiDocsCardBase)

export { OpenApiDocsCard }
