import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useAppMenuItems } from './useAppMenuItems'

const social = vi.hoisted(() => ({ available: false }))

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ isAdmin: false, selectedCompany: { id: 'c1' } }),
}))
vi.mock('@/hooks/queries', () => ({
  useMetaIntegrationAvailability: () => ({ data: { available: false } }),
}))
vi.mock('@/hooks/queries/useMetaSocial', () => ({
  useMetaSocialAvailability: () => ({ data: { available: social.available } }),
}))
vi.mock('@/whitelabel/hooks', () => ({
  useHasLandingPage: () => ({ hasLandingPage: false }),
  useWhitelabelActive: () => ({ isActive: false }),
}))

const menu = () => renderHook(() => useAppMenuItems()).result.current

describe('menu Redes Sociais', () => {
  it('fica oculto sem o serviço configurado', () => {
    social.available = false
    expect(menu().map((item) => item.label)).not.toContain('Redes Sociais')
  })

  it('aparece abaixo de Google Meu Negócio', () => {
    social.available = true
    const items = menu()
    const index = items.findIndex((item) => item.href === '/redes-sociais')
    expect(items[index - 1].href).toBe('/google-meu-negocio')
    expect(items[index].links?.map((link) => link.label)).toEqual([
      'Conexão',
      'Posts',
      'Calendário',
    ])
  })
})
