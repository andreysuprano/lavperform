import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'

import { GoogleConnectionPage } from './index'

const status = vi.hoisted(() => ({
  data: {
    configured: true,
    connected: false,
    needsAttention: false,
    connections: [] as Array<{ id: string; email: string; status: string }>,
    selection: {
      connectionId: null as string | null,
      locationId: null as string | null,
      adsCustomerId: null as string | null,
    },
  },
}))

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ selectedCompany: { id: 'company-1' } }),
}))

vi.mock('@/hooks/queries/useGoogleMeuNegocio', () => ({
  useGoogleMeuNegocioStatus: () => ({ data: status.data, isLoading: false }),
  useStartGoogleOauth: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDisconnectGoogle: () => ({ mutateAsync: vi.fn() }),
  useGoogleLocations: () => ({ data: [] }),
  useGoogleAdsCustomers: () => ({ data: [] }),
  useSaveGoogleSelection: () => ({ mutateAsync: vi.fn() }),
}))

describe('Conexão Google Meu Negócio', () => {
  afterEach(() => cleanup())

  it('pede para conectar quando a loja ainda não ligou o Google', () => {
    render(
      <Provider>
        <MemoryRouter>
          <GoogleConnectionPage />
        </MemoryRouter>
      </Provider>
    )
    expect(screen.getByRole('heading', { name: 'Conexão' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Conectar conta Google' })
    ).toBeInTheDocument()
  })

  it('limita a largura do conteúdo em tela grande', () => {
    render(
      <Provider>
        <MemoryRouter>
          <GoogleConnectionPage />
        </MemoryRouter>
      </Provider>
    )
    expect(screen.getByTestId('google-page')).toHaveStyle({ maxWidth: '720px' })
  })
})
