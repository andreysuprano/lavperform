import { Box, Button, Card, Heading, Stack, Text } from '@chakra-ui/react'

export const EXTENSION_ZIP_PATH = '/downloads/lavperform-extensao.zip'

const installSteps = [
  'Baixe o zip e extraia. A pasta que aparece se chama lavperform-extensao.',
  'No Google Chrome, abra chrome://extensions.',
  'Ligue o Modo do desenvolvedor, no canto superior direito.',
  'Clique em Carregar sem compactação e escolha a pasta lavperform-extensao. É a pasta que contém o arquivo manifest.json.',
  'Se a extensão já estava instalada, baixe o zip de novo, substitua a pasta e clique em Atualizar em chrome://extensions.',
]

const loginSteps = [
  'Clique no ícone da Lavperform na barra do Chrome.',
  'Entre com o mesmo e-mail e a mesma senha que você usa aqui.',
  'Escolha a loja. As vendas lidas no sistema aberto vão para essa conta.',
  'Abra o sistema da lavanderia, atualize a página e use Enviar agora. Hoje a extensão lê a Linvo (MAX LAV), em app.linvo.com.br. Os outros sistemas entram nesta mesma instalação.',
]

export function ExtensionInstallSection() {
  return (
    <Card.Root>
      <Card.Body>
        <Stack gap={5}>
          <Stack gap={1}>
            <Heading size="md">Extensão Lavperform</Heading>
            <Text color="fg.muted">
              Uma instalação para todos os sistemas. O tutorial e o login ficam
              nesta tela.
            </Text>
          </Stack>

          <Button
            asChild
            width="fit-content"
          >
            <a
              download="lavperform-extensao.zip"
              href={EXTENSION_ZIP_PATH}
            >
              Baixar extensão (.zip)
            </a>
          </Button>

          <Stack gap={2}>
            <Heading size="sm">Como instalar no Google Chrome</Heading>
            <Box
              as="ol"
              color="fg.muted"
              ps="5"
            >
              {installSteps.map((step) => (
                <Box
                  as="li"
                  key={step}
                  mb={1}
                >
                  {step}
                </Box>
              ))}
            </Box>
          </Stack>

          <Stack gap={2}>
            <Heading size="sm">Entrar na extensão</Heading>
            <Box
              as="ol"
              color="fg.muted"
              ps="5"
            >
              {loginSteps.map((step) => (
                <Box
                  as="li"
                  key={step}
                  mb={1}
                >
                  {step}
                </Box>
              ))}
            </Box>
            <Text
              color="fg.muted"
              fontSize="sm"
            >
              Se a extensão disser que a loja não tem API key, gere o token da
              API aberta nesta mesma página. O endereço da API já vem
              preenchido. Só altere se a sua Lavperform usar outro.
            </Text>
          </Stack>
        </Stack>
      </Card.Body>
    </Card.Root>
  )
}
