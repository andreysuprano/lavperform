import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  Circle,
  Code,
  Flex,
  Heading,
  Icon,
  Stack,
  Text,
} from '@chakra-ui/react'
import { type ReactNode, useState } from 'react'
import { LuDownload, LuListChecks, LuPuzzle } from 'react-icons/lu'

import { CustomDrawer } from '@/components'
import { useWhiteLabel } from '@/config'

export const EXTENSION_ZIP_PATH =
  'https://app.lavperform.cloud/downloads/lavperform-extensao.zip'

const installSteps: ReactNode[] = [
  <>
    Baixe o zip e extraia. A pasta que aparece se chama{' '}
    <Code>lavperform-extensao</Code>.
  </>,
  <>
    No Google Chrome, abra <Code>chrome://extensions</Code>.
  </>,
  <>Ligue o Modo do desenvolvedor, no canto superior direito.</>,
  <>
    Clique em <b>Carregar sem compactação</b> e escolha a pasta{' '}
    <Code>lavperform-extensao</Code>. É a pasta que contém o arquivo{' '}
    <Code>manifest.json</Code>.
  </>,
]

const loginSteps: ReactNode[] = [
  <>Clique no ícone da Lavperform na barra do Chrome.</>,
  <>Entre com o mesmo e-mail e a mesma senha que você usa aqui.</>,
  <>
    Escolha a loja que vai receber as vendas. A chave é buscada sozinha.
  </>,
  <>
    Escolha Linvo, SisLav, VM Pay ou Laundry Kit. Abra esse sistema, já
    logado, e use <b>Enviar agora</b>. O endereço é fixo.
  </>,
]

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

function StepList({ steps }: { steps: ReactNode[] }) {
  return (
    <Stack
      as="ol"
      gap={3}
    >
      {steps.map((step, index) => (
        <Flex
          align="flex-start"
          as="li"
          gap={3}
          key={index}
        >
          <Circle
            bg="colorPalette.solid"
            color="colorPalette.contrast"
            flexShrink={0}
            fontSize="xs"
            fontWeight="bold"
            size={6}
          >
            {index + 1}
          </Circle>
          <Text
            color="fg.muted"
            pt="1px"
          >
            {step}
          </Text>
        </Flex>
      ))}
    </Stack>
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
        size="md"
        title="Instalar a extensão"
      >
        <Stack
          colorPalette={colorPalette}
          gap={8}
        >
          <Stack gap={4}>
            <Heading size="sm">Como instalar no Google Chrome</Heading>
            <StepList steps={installSteps} />
          </Stack>

          <Stack gap={4}>
            <Heading size="sm">Entrar na extensão</Heading>
            <StepList steps={loginSteps} />
          </Stack>

          <Stack gap={3}>
            <Alert.Root
              status="info"
              variant="surface"
            >
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>Já tinha a extensão instalada?</Alert.Title>
                <Alert.Description>
                  Baixe o zip de novo, substitua a pasta e clique em Atualizar
                  em <Code>chrome://extensions</Code>.
                </Alert.Description>
              </Alert.Content>
            </Alert.Root>
            <Alert.Root
              status="warning"
              variant="surface"
            >
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>A loja está sem API key?</Alert.Title>
                <Alert.Description>
                  Gere o token da API Aberta nesta mesma página. Não é preciso
                  colar a chave na extensão.
                </Alert.Description>
              </Alert.Content>
            </Alert.Root>
          </Stack>
        </Stack>
      </CustomDrawer>
    </>
  )
}
