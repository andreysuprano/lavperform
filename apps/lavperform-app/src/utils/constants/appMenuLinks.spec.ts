import { describe, expect, it } from 'vitest'

import {
  isHiddenMenuHref,
  MENU_ITEMS,
  visibleMenuItems,
} from '@/utils/constants/appMenuLinks'

describe('menu de Redes Sociais oculto', () => {
  it('mantém o item definido e o tira da navegação', () => {
    const social = MENU_ITEMS.find((item) => item.href === '/social')

    expect(social).toMatchObject({
      label: 'Redes Sociais',
      href: '/social',
      links: [
        { label: 'Social Media', href: '/social/generator' },
        { label: 'Calendário de posts', href: '/social/calendario' },
        { label: 'Google Meu Negócio', href: '/social/google' },
      ],
    })
    expect(visibleMenuItems(MENU_ITEMS).map((item) => item.href)).not.toContain(
      '/social'
    )
    expect(isHiddenMenuHref('/social')).toBe(true)
    expect(isHiddenMenuHref('/social/generator')).toBe(true)
    expect(isHiddenMenuHref('/dashboard')).toBe(false)
  })
})

describe('menu de Google Meu Negócio', () => {
  it('fica abaixo de Tráfego com os quatro links', () => {
    const labels = MENU_ITEMS.map((item) => item.label)
    expect(labels.indexOf('Google Meu Negócio')).toBe(
      labels.indexOf('Tráfego') + 1
    )
    const item = MENU_ITEMS.find((entry) => entry.href === '/google-meu-negocio')
    expect(item?.links?.map((link) => link.href)).toEqual([
      '/google-meu-negocio',
      '/google-meu-negocio/relatorios',
      '/google-meu-negocio/avaliacoes',
      '/google-meu-negocio/posts',
    ])
  })

  it('esconde Posts da navegação e usa a logo do Google', () => {
    const visible = visibleMenuItems(MENU_ITEMS)
    const item = visible.find((entry) => entry.href === '/google-meu-negocio')
    expect(item?.links?.map((link) => link.href)).toEqual([
      '/google-meu-negocio',
      '/google-meu-negocio/relatorios',
      '/google-meu-negocio/avaliacoes',
    ])
    expect(item?.icon.name || item?.icon.displayName).toMatch(/Google/i)
    expect(isHiddenMenuHref('/google-meu-negocio/posts')).toBe(true)
    expect(isHiddenMenuHref('/google-meu-negocio')).toBe(false)
  })
})

describe('menu de Clientes', () => {
  it('Clientes tem Relatórios depois de Base de clientes', () => {
    const customers = MENU_ITEMS.find((item) => item.href === '/customers')

    expect(customers?.links?.map((link) => link.href)).toEqual([
      '/customers/insights',
      '/customers/CustomerBase',
      '/customers/reports',
      '/customers/audiences',
      '/customers/custom-send-lists',
      '/customers/clientDetails',
    ])
    expect(
      customers?.links?.find((link) => link.href === '/customers/reports')
        ?.label
    ).toBe('Relatórios')
  })
})
