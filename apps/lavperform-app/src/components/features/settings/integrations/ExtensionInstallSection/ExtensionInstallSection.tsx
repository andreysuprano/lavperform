import {
  Badge,
  Box,
  Button,
  Card,
  Circle,
  Flex,
  Heading,
  Icon,
  Stack,
  Text,
} from '@chakra-ui/react'
import { useState } from 'react'
import { LuDownload, LuListChecks, LuPuzzle } from 'react-icons/lu'

import { CustomDrawer } from '@/components'
import { useWhiteLabel } from '@/config'

import { ExtensionInstallGuide } from './ExtensionInstallGuide'

export const EXTENSION_ZIP_PATH =
  'https://app.lavperform.cloud/downloads/lavperform-extensao.zip'

const summarySteps = [
  'Baixe e extraia o zip',
  'Instale no Google Chrome',
  'Entre com seu login daqui',
]

function DownloadButton({ full = false }: { full?: boolean }) {
  return (
    <Button
      asChild
      w={full ? 'full' : 'auto'}
    >
      <a
        download="lavperform-extensao.zip"
        href={EXTENSION_ZIP_PATH}
      >
        <LuDownload />
        Baixar extensão (.zip)
      </a>
    </Button>
  )
}

export function ExtensionInstallSection() {
  const [isOpen, setIsOpen] = useState(false)
  const { colorPalette } = useWhiteLabel()

  return (
    <>
      <Card.Root
        colorPalette={colorPalette}
        w="full"
      >
        <Card.Body gap={5}>
          <Flex
            align="flex-start"
            gap={3}
          >
            <Box
              bg="colorPalette.subtle"
              borderRadius="xl"
              color="colorPalette.fg"
              flexShrink={0}
              lineHeight={0}
              p={3}
            >
              <Icon
                as={LuPuzzle}
                boxSize={6}
              />
            </Box>
            <Stack gap={1}>
              <Flex
                align="center"
                gap={2}
                wrap="wrap"
              >
                <Heading size="md">Extensão Lavperform</Heading>
                <Badge variant="subtle">Google Chrome</Badge>
              </Flex>
              <Text
                color="fg.muted"
                fontSize="sm"
              >
                Envia as vendas da Linvo, SisLav, VM Pay e Laundry Kit para
                cá, direto do navegador. O endereço de cada sistema é fixo.
              </Text>
            </Stack>
          </Flex>

          <Stack
            as="ol"
            gap={2}
          >
            {summarySteps.map((step, index) => (
              <Flex
                align="center"
                as="li"
                gap={3}
                key={step}
              >
                <Circle
                  borderColor="border.emphasized"
                  borderWidth="1px"
                  color="fg.muted"
                  flexShrink={0}
                  fontSize="xs"
                  fontWeight="semibold"
                  size={6}
                >
                  {index + 1}
                </Circle>
                <Text fontSize="sm">{step}</Text>
              </Flex>
            ))}
          </Stack>

          <Stack gap={2}>
            <DownloadButton full />
            <Button
              onClick={() => setIsOpen(true)}
              variant="outline"
              w="full"
            >
              <LuListChecks />
              Ver passo a passo
            </Button>
          </Stack>

          <Text
            color="fg.muted"
            fontSize="xs"
          >
            Abra o sistema já logado e deixe a aba aberta. No VM Pay, se a
            venda não sair, deixe a tela Chaves de Operador visível para a
            extensão copiar o token.
          </Text>
        </Card.Body>
      </Card.Root>

      <CustomDrawer
        footer={<DownloadButton />}
        isOpen={isOpen}
        onOpenChange={(event) => setIsOpen(event.open)}
        size="lg"
        title="Como instalar a extensão"
      >
        <Box colorPalette={colorPalette}>
          <ExtensionInstallGuide />
        </Box>
      </CustomDrawer>
    </>
  )
}
