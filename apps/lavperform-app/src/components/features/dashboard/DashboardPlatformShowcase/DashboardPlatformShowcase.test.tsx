import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'

import { DashboardPlatformShowcase } from './DashboardPlatformShowcase'

const state: {
  permissions: string[] | undefined
  isWhitelabelActive: boolean
} = { permissions: undefined, isWhitelabelActive: true }

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    selectedCompany: { id: 'company-1', permissions: state.permissions },
  }),
}))

vi.mock('@/whitelabel/hooks', () => ({
  useWhitelabelActive: () => ({ isActive: state.isWhitelabelActive }),
}))

function renderShowcase() {
  return render(
    <Provider>
      <MemoryRouter>
        <DashboardPlatformShowcase />
      </MemoryRouter>
    </Provider>
  )
}

describe('DashboardPlatformShowcase', () => {
  afterEach(() => {
    cleanup()
  })

  it('mostra Tráfego quando a empresa não tem lista de permissões', () => {
    state.permissions = undefined
    state.isWhitelabelActive = true
    renderShowcase()

    expect(screen.getByText('Explore a plataforma')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Tráfego pago/ })).toHaveAttribute(
      'href',
      '/trafego'
    )
  })

  it('esconde Tráfego sem traffic.read', () => {
    state.permissions = ['customers.read']
    state.isWhitelabelActive = true
    renderShowcase()

    expect(screen.queryByText('Tráfego pago')).toBeNull()
  })

  it('esconde Agente de IA e Landing Page sem white-label', () => {
    state.permissions = undefined
    state.isWhitelabelActive = false
    renderShowcase()

    expect(screen.queryByText('Agente de IA')).toBeNull()
    expect(screen.queryByText('Landing Page')).toBeNull()
    expect(screen.getByText('Campanhas de fidelização')).toBeInTheDocument()
  })
})
