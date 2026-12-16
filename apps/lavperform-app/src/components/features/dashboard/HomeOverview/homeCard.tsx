import { Heading, Stack, Text } from '@chakra-ui/react'

import { shellDark } from '@/components/layout/AppLayout/shellPalette'
import { useShellMode } from '@/components/layout/AppLayout/useShellMode'
import { useColorModeValue } from '@/components/ui/color-mode'

/** Fundo e borda dos cartões da Início; no celular segue a paleta do app. */
export function useHomeCardProps() {
  const phone = useShellMode() === 'phone'
  const cardBg = useColorModeValue('white', shellDark.card)
  const cardBorder = useColorModeValue('#E4E4E7', shellDark.border)

  return phone ? { bg: cardBg, borderColor: cardBorder } : {}
}

export function HomeSectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <Stack gap={0.5}>
      <Heading
        as="h3"
        fontWeight="semibold"
        size="md"
      >
        {title}
      </Heading>
      {subtitle ? (
        <Text
          color="fg.muted"
          fontSize="sm"
        >
          {subtitle}
        </Text>
      ) : null}
    </Stack>
  )
}

/** Colunas da área principal: conteúdo largo à esquerda, ações à direita a partir do xl. */
export const HOME_MAIN_GRID = { base: '1fr', xl: '1.6fr 1fr' }
