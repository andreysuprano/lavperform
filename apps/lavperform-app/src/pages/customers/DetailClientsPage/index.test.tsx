import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'
import { CustomSendListBuilder } from '@/components/features/custom-send-lists'
import { customerService } from '@/services'

import { CustomerTableSection } from './index'

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ selectedCompany: { id: 'company-1' } }),
}))
vi.mock('@/hooks/useWhatsAppManager', () => ({
  useWhatsAppManager: () => ({ isConnected: false }),
}))
vi.mock('@/components/layout/AppLayout/useShellMode', () => ({
  useShellMode: () => 'desktop',
}))

const RFV = ['fiel']

const customer = (id: string, name: string) => ({
  id,
  name,
  phone: '5519999990000',
  whatsappOptin: true,
})

function renderUi(ui: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Provider>
        <MemoryRouter>{ui}</MemoryRouter>
      </Provider>
    </QueryClientProvider>
  )
}

describe('seleção de clientes', () => {
  const list = vi.spyOn(customerService, 'listCustomers')
  const bulkDelete = vi.spyOn(customerService, 'bulkDeleteCustomers')

  beforeEach(() => {
    list.mockImplementation(
      async (_companyId, params) =>
        ({
          data: {
            items: [customer('c1', 'Ana'), customer('c2', 'Bia')],
            meta: {
              total: 120,
              page: params?.page,
              limit: params?.limit,
              totalPages: Math.ceil(120 / (params?.limit ?? 10)),
            },
          },
        }) as any
    )
    bulkDelete.mockResolvedValue({
      data: { deleted: 2, skippedWithMessages: 0 },
    } as any)
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('exclui em massa os clientes marcados, após confirmação, sem abrir o card', async () => {
    const listIds = vi
      .spyOn(customerService, 'listCustomerIds')
      .mockResolvedValue({ data: { customerIds: ['c1', 'c2', 'c3'] } } as any)
    renderUi(<CustomerTableSection rfvClassifications={RFV} />)

    fireEvent.click(await screen.findByLabelText('Selecionar Ana'))
    expect(await screen.findByText('1 cliente selecionado')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(screen.getByLabelText('Selecionar todos os clientes da lista'))
    expect(await screen.findByText('3 clientes selecionados')).toBeInTheDocument()
    // Só os filtros ativos, sem paginação nem ordenação.
    expect(listIds).toHaveBeenCalledWith('company-1', { rfvClassification: RFV })

    fireEvent.click(screen.getByRole('button', { name: 'Excluir selecionados' }))
    expect(await screen.findByText('Excluir 3 clientes?')).toBeInTheDocument()
    expect(bulkDelete).not.toHaveBeenCalled()

    fireEvent.click(await screen.findByRole('button', { name: 'Excluir' }))
    await waitFor(() =>
      expect(bulkDelete).toHaveBeenCalledWith('company-1', ['c1', 'c2', 'c3'])
    )
    await waitFor(() =>
      expect(screen.queryByText('3 clientes selecionados')).not.toBeInTheDocument()
    )
  }, 20_000)

  it('não seleciona quando a API devolve mais clientes do que a lista filtrada', async () => {
    const listIds = vi.spyOn(customerService, 'listCustomerIds').mockResolvedValue({
      data: { customerIds: Array.from({ length: 121 }, (_, i) => `c${i}`) },
    } as any)
    renderUi(<CustomerTableSection rfvClassifications={RFV} />)

    fireEvent.click(await screen.findByLabelText('Selecionar Ana'))
    expect(await screen.findByText('1 cliente selecionado')).toBeInTheDocument()

    const selectAll = screen.getByLabelText('Selecionar todos os clientes da lista')
    fireEvent.click(selectAll)
    await waitFor(() => expect(listIds).toHaveBeenCalled())
    await waitFor(() => expect(selectAll).toBeEnabled())

    expect(screen.getByText('1 cliente selecionado')).toBeInTheDocument()
  }, 20_000)

  it('seleciona todos os clientes da base ou só os encontrados na busca', async () => {
    const listIds = vi
      .spyOn(customerService, 'listCustomerIds')
      .mockImplementation(
        async (_companyId, filters) =>
          ({ data: { customerIds: filters?.name ? ['c1'] : ['c1', 'c2', 'c3'] } }) as any
      )
    renderUi(<CustomSendListBuilder onCancel={vi.fn()} onSaved={vi.fn()} />)

    fireEvent.click(
      await screen.findByRole('button', { name: 'Selecionar todos os clientes (120)' })
    )
    expect(await screen.findByText('3 clientes selecionados')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Limpar seleção' }))
    expect(await screen.findByText('0 clientes selecionados')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('Buscar por nome ou telefone...'), {
      target: { value: 'Ana' },
    })
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Selecionar todos os encontrados (120)',
      })
    )
    expect(await screen.findByText('1 cliente selecionado')).toBeInTheDocument()
    expect(listIds).toHaveBeenLastCalledWith('company-1', { name: 'Ana' })
  }, 20_000)

  it('permite 100 clientes por página na lista personalizada', async () => {
    renderUi(<CustomSendListBuilder onCancel={vi.fn()} onSaved={vi.fn()} />)

    expect(await screen.findByText('Página 1 de 3')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Próxima' }))
    expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Clientes por página'), {
      target: { value: '100' },
    })

    expect(await screen.findByText('Página 1 de 2')).toBeInTheDocument()
    expect(list).toHaveBeenLastCalledWith(
      'company-1',
      expect.objectContaining({ page: 1, limit: 100 })
    )
  })
})
