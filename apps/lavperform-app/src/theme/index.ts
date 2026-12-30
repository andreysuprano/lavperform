import { createSystem, defaultConfig } from '@chakra-ui/react'

import { whiteLabelManager } from '@/config'

const currentTheme = whiteLabelManager.getTheme()

/** Fundo dos badges "Novidade" e "Novo". Igual nos dois modos. */
export const NAV_NEW_BADGE_COLOR = '#C2410C'

const mode = (light: string, dark: string) => ({
  value: { _light: light, _dark: dark },
})

const PALETTE_KEYS = [
  'contrast',
  'fg',
  'subtle',
  'muted',
  'emphasized',
  'solid',
  'focusRing',
  'border',
] as const

/**
 * Paleta da marca para `colorPalette="brand"`. No LavPerform combina o azul
 * da marca com o azul-marinho, que garante contraste sobre fundo claro.
 * Nos demais temas reaproveita a paleta configurada no white label.
 */
const brandPalette =
  currentTheme.id === 'default'
    ? Object.fromEntries(
        PALETTE_KEYS.map((key) => [
          key,
          { value: `{colors.${currentTheme.colorPalette}.${key}}` },
        ])
      )
    : {
        contrast: mode('#093A58', '#093A58'),
        fg: mode('#093A58', '#7BC9F1'),
        subtle: mode('#E6F5FD', 'rgba(123, 201, 241, 0.16)'),
        muted: mode('#C9E9FA', 'rgba(123, 201, 241, 0.28)'),
        emphasized: mode('#5DBBEB', '#A5DCF7'),
        solid: mode('#7BC9F1', '#7BC9F1'),
        focusRing: mode('#2B8CC4', '#7BC9F1'),
        border: mode('#7BC9F1', 'rgba(123, 201, 241, 0.4)'),
      }

const config = {
  theme: {
    tokens: {
      colors: {
        primary: { value: currentTheme.colors.primary },
        navNewBadge: { value: NAV_NEW_BADGE_COLOR },
        app: {
          surface: { value: '#f5f5f6' },
        },
      },
      fonts: {
        body: { value: currentTheme.fonts?.body || '"Inter", sans-serif' },
        heading: {
          value: currentTheme.fonts?.heading || '"Inter", sans-serif',
        },
        mono: { value: currentTheme.fonts?.mono || '"Fira Code", monospace' },
      },
    },
    semanticTokens: {
      colors: {
        brand: brandPalette,
        bg: {
          subtle: {
            value: {
              _light: '{colors.app.surface}',
              _dark: '{colors.gray.950}',
            },
          },
        },
      },
    },
  },
}

export const system = createSystem(defaultConfig, config)
