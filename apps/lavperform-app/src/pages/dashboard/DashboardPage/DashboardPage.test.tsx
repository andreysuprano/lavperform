import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'

import { Home } from '.'

const realtime = vi.hoisted(() => ({
  useDashboardPerformance: vi.fn(() => ({ data: undefined })),
  useTodaySales: vi.fn(() => ({ data: undefined })),
  useTopBuyers: vi.fn(() => ({ data: undefined })),
  useDashboardDataFreshness: vi.fn(() => ({ data: undefined })),
}))

vi.mock('@/hooks/queries', () => ({
  ...realtime,
  useDashboardCustomers: () => ({
    data: {
      totalCustomers: 40,
      activeCustomers: 10,
      inactiveCustomers: 3,
      newCustomers: 2,
    },
    isLoading: false,
    isError: false,
  }),
  useIncentivizedSales: () => ({ data: undefined, isLoading: false }),
}))

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    selectedCompany: {
      id: 'company-1',
      name: 'Lavanderia Teste',
      showIncentivizedSales: false,
      showTodayPurchases: true,
    },
    user: { userName: 'Ana Souza' },
  }),
}))

vi.mock('@/whitelabel/hooks', () => ({
  useWhitelabelActive: () => ({ isActive: true }),
}))

vi.mock('@/context/CustomerSummaryContext', () => ({
  useCustomerSummary: () => ({
    customersSummary: [
      { segmentation: 'Em risco', label: 'Em risco', count: 3, icon: '' },
    ],
  }),
}))

vi.mock('@/components', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/components')>()
  return {
    ...original,
    AppContentLayout: ({ children }: { children: ReactNode }) => (
      <>{children}</>
    ),
  }
})

function renderHome() {
  return render(
    <Provider>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Home />
      </MemoryRouter>
    </Provider>
  )
}

describe('Início', () => {
  afterEach(() => {
    cleanup()
  })

  it('mostra a base e a vitrine', () => {
    renderHome()

    expect(
      screen.getByText(
        'Sua base, seus resultados e tudo o que a plataforma faz por você.'
      )
    ).toBeInTheDocument()
    expect(screen.getByText('Sua base hoje')).toBeInTheDocument()
    expect(screen.getByText('Explore a plataforma')).toBeInTheDocument()
  })

  it('não mostra nada do dia', () => {
    renderHome()

    expect(screen.queryByText('Resumo do dia')).toBeNull()
    expect(screen.queryByText('Vendas do dia')).toBeNull()
    expect(screen.queryByText(/Compras do dia/)).toBeNull()
    expect(screen.queryByText('Quem mais gasta')).toBeNull()
    expect(screen.queryByText(/Dados atualizados|Aguardando/)).toBeNull()
  })

  it('não busca dados em tempo real', () => {
    renderHome()

    expect(realtime.useDashboardPerformance).not.toHaveBeenCalled()
    expect(realtime.useTodaySales).not.toHaveBeenCalled()
    expect(realtime.useTopBuyers).not.toHaveBeenCalled()
    expect(realtime.useDashboardDataFreshness).not.toHaveBeenCalled()
  })
})
