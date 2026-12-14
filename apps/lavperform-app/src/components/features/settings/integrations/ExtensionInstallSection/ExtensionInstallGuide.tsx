import {
  Alert,
  Box,
  Code,
  Heading,
  Image,
  Stack,
  Table,
  Text,
} from '@chakra-ui/react'
import { type ReactNode } from 'react'

const SHOTS = '/extensao'

const problems = [
  [
    'O Chrome diz que o arquivo de manifesto está faltando',
    'Você selecionou a pasta errada. Escolha a que tem o manifest.json logo dentro dela.',
  ],
  [
    'O botão Carregar sem compactação não aparece',
    'Ligue o Modo do desenvolvedor.',
  ],
  [
    'A chave do Modo do desenvolvedor está bloqueada',
    'O computador é gerenciado pela empresa. Peça a liberação ao responsável pela TI.',
  ],
  [
    'A extensão sumiu ou parou de funcionar',
    'A pasta pode ter sido movida ou apagada. Descompacte o zip de novo e repita a instalação.',
  ],
  [
    'A extensão diz que a loja ainda não tem chave',
    'Nesta página, gere o token da API aberta. Não é preciso colar a chave na extensão.',
  ],
  [
    'O Chrome avisa sobre extensões no modo do desenvolvedor',
    'O aviso é esperado para extensões fora da loja. Feche o aviso e não desative a extensão.',
  ],
]

function Shot({ alt, src, width }: { alt: string; src: string; width?: string }) {
  return (
    <Image
      alt={alt}
      borderColor="border"
      borderRadius="lg"
      borderWidth="1px"
      maxW={width}
      src={src}
      w="full"
    />
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack gap={3}>
      <Heading size="sm">{title}</Heading>
      {children}
    </Stack>
  )
}

export function ExtensionInstallGuide() {
  return (
    <Stack gap={8}>
      <Stack gap={2}>
        <Text color="fg.muted">
          A extensão envia as vendas do seu sistema para a loja na LavPerform.
          Ela não está na Chrome Web Store: a instalação é feita a partir de
          uma pasta no computador e leva uns 2 minutos.
        </Text>
        <Text color="fg.muted">
          Você vai precisar do Google Chrome em um computador (não funciona no
          celular) e do seu e-mail e senha da LavPerform.
        </Text>
      </Stack>

      <Section title="1. Baixe e descompacte">
        <Text color="fg.muted">
          Baixe o zip nesta página e mova o arquivo{' '}
          <Code>lavperform-extensao.zip</Code> para um lugar fixo, como a pasta
          Documentos.
        </Text>
        <Text color="fg.muted">
          No Windows, clique com o botão direito e escolha <b>Extrair tudo</b>.
          No Mac, dê dois cliques no arquivo. Vai aparecer a pasta{' '}
          <Code>lavperform-extensao</Code>.
        </Text>
        <Alert.Root
          status="warning"
          variant="surface"
        >
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Não apague essa pasta</Alert.Title>
            <Alert.Description>
              Não apague, mova nem renomeie a pasta depois. O Chrome usa os
              arquivos dela; sem a pasta, a extensão para de funcionar.
            </Alert.Description>
          </Alert.Content>
        </Alert.Root>
      </Section>

      <Section title="Como instalar no Google Chrome">
        <Text color="fg.muted">
          Copie <Code>chrome://extensions</Code>, cole na barra de endereços do
          Chrome e aperte Enter.
        </Text>
        <Text color="fg.muted">
          No canto superior direito, ligue a chave <b>Modo do desenvolvedor</b>.
        </Text>
        <Shot
          alt="Chave Modo do desenvolvedor no canto superior direito"
          src={`${SHOTS}/01-modo-do-desenvolvedor.png`}
        />
        <Text color="fg.muted">
          Clique em <b>Carregar sem compactação</b>. O botão aparece no canto
          superior esquerdo depois que você liga a chave.
        </Text>
        <Shot
          alt="Botão Carregar sem compactação"
          src={`${SHOTS}/02-carregar-sem-compactacao.png`}
        />
        <Text color="fg.muted">
          Escolha a pasta <Code>lavperform-extensao</Code> e confirme em{' '}
          <b>Selecionar pasta</b> no Windows ou <b>Selecionar</b> no Mac.
          Selecione a pasta, não o arquivo zip. A pasta certa é a que tem o
          arquivo <Code>manifest.json</Code> logo dentro dela. No Windows,
          pode haver uma pasta com o mesmo nome dentro de outra: selecione a
          de dentro.
        </Text>
        <Text color="fg.muted">
          A LavPerform aparece na lista. A chave dela deve estar azul.
        </Text>
        <Shot
          alt="LavPerform na lista com a chave ativada"
          src={`${SHOTS}/03-extensao-instalada.png`}
        />
      </Section>

      <Section title="Fixe o ícone na barra">
        <Text color="fg.muted">
          No cartão da LavPerform, clique em <b>Saiba mais</b> (em algumas
          versões, <b>Detalhes</b>).
        </Text>
        <Shot
          alt="Botão Saiba mais no cartão da LavPerform"
          src={`${SHOTS}/04-saiba-mais.png`}
        />
        <Text color="fg.muted">
          Role a página e ligue <b>Fixar na barra de ferramentas</b>. O ícone
          fica ao lado da barra de endereços.
        </Text>
        <Shot
          alt="Opção Fixar na barra de ferramentas ligada"
          src={`${SHOTS}/05-fixar-na-barra.png`}
        />
      </Section>

      <Section title="Entrar na extensão">
        <Text color="fg.muted">
          Clique no ícone da LavPerform na barra do Chrome. Entre com o mesmo
          e-mail e a mesma senha que você usa aqui.
        </Text>
        <Shot
          alt="Tela de login da extensão LavPerform"
          src={`${SHOTS}/07-abrir-lavperform.png`}
          width="380px"
        />
        <Box
          as="ol"
          color="fg.muted"
          ps="5"
        >
          <Box as="li">Escolha a loja que vai receber as vendas.</Box>
          <Box as="li">
            Escolha o sistema de origem: Linvo, SisLav, VM Pay ou Laundry Kit.
          </Box>
          <Box as="li">
            Abra esse sistema em outra aba, já com o login feito, e clique em{' '}
            <b>Enviar agora</b>.
          </Box>
        </Box>
      </Section>

      <Section title="Quando sair uma versão nova">
        <Text color="fg.muted">
          A extensão não se atualiza sozinha. Baixe o zip de novo, substitua a
          pasta antiga pela nova, no mesmo lugar e com o mesmo nome. Depois
          abra <Code>chrome://extensions</Code> e clique na seta circular no
          cartão da LavPerform. Recarregue também a aba do sistema.
        </Text>
        <Shot
          alt="Botão de recarregar no cartão da LavPerform"
          src={`${SHOTS}/06-recarregar.png`}
        />
      </Section>

      <Section title="Problemas comuns">
        <Table.Root size="sm">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeader>O que acontece</Table.ColumnHeader>
              <Table.ColumnHeader>O que fazer</Table.ColumnHeader>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {problems.map(([problem, fix]) => (
              <Table.Row key={problem}>
                <Table.Cell>{problem}</Table.Cell>
                <Table.Cell color="fg.muted">{fix}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
        <Alert.Root
          status="info"
          variant="surface"
        >
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Instale só o arquivo da LavPerform</Alert.Title>
            <Alert.Description>
              Use este método somente com o zip baixado nesta página.
            </Alert.Description>
          </Alert.Content>
        </Alert.Root>
      </Section>
    </Stack>
  )
}
