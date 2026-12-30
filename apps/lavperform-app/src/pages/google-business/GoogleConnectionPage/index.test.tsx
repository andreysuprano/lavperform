import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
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

const disconnect = vi.hoisted(() => vi.fn())
const initialStatus = status.data

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ selectedCompany: { id: 'company-1' } }),
}))

vi.mock('@/hooks/queries/useGoogleMeuNegocio', () => ({
  useGoogleMeuNegocioStatus: () => ({ data: status.data, isLoading: false }),
  useStartGoogleOauth: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDisconnectGoogle: () => ({ mutateAsync: disconnect }),
  useGoogleLocations: () => ({ data: [] }),
  useGoogleAdsCustomers: () => ({ data: [] }),
  useSaveGoogleSelection: () => ({ mutateAsync: vi.fn() }),
}))

function renderPage() {
  return render(
    <Provider>
      <MemoryRouter>
        <GoogleConnectionPage />
      </MemoryRouter>
    </Provider>
  )
}

describe('Conexão Google Meu Negócio', () => {
  afterEach(() => {
    cleanup()
    disconnect.mockReset()
    status.data = initialStatus
  })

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

  describe('com conta conectada', () => {
    function renderConnected() {
      status.data = {
        ...initialStatus,
        connected: true,
        connections: [
          { id: 'conn-1', email: 'loja@google.com', status: 'active' },
        ],
        selection: {
          connectionId: 'conn-1',
          locationId: null,
          adsCustomerId: null,
        },
      }
      renderPage()
    }

    async function askToDisconnect() {
      renderConnected()
      fireEvent.click(screen.getByRole('button', { name: 'Desconectar' }))
      return screen.findByRole('alertdialog', {
        name: 'Desconectar conta Google?',
      })
    }

    it('identifica os seletores de perfil e de conta Ads', () => {
      renderConnected()
      for (const label of [
        'Perfil do Google Meu Negócio',
        'Conta do Google Ads',
      ]) {
        const select = screen.getByLabelText(label)
        expect(select.parentElement?.querySelector('svg')).not.toBeNull()
      }
    })

    it('mantém a conta quando a desconexão é cancelada', async () => {
      const dialog = await askToDisconnect()
      expect(dialog).toHaveTextContent('loja@google.com')
      expect(disconnect).not.toHaveBeenCalled()
      fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
      await waitFor(() =>
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      )
      expect(disconnect).not.toHaveBeenCalled()
    })

    it('desconecta depois da confirmação', async () => {
      disconnect.mockResolvedValue({})
      await askToDisconnect()
      fireEvent.click(screen.getByRole('button', { name: 'Sim, desconectar' }))
      expect(disconnect).toHaveBeenCalledWith('conn-1')
      await waitFor(() =>
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      )
    })

    it('mostra o erro na confirmação quando a desconexão falha', async () => {
      disconnect.mockRejectedValue(new Error('Falha no Google'))
      await askToDisconnect()
      fireEvent.click(screen.getByRole('button', { name: 'Sim, desconectar' }))
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Falha no Google'
      )
    })
  })
})
