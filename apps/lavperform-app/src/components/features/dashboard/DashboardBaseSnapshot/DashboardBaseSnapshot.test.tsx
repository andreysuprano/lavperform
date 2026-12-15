import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'

import { DashboardBaseSnapshot } from './DashboardBaseSnapshot'

let customersState: {
  data?: {
    totalCustomers: number
    activeCustomers: number
    inactiveCustomers: number
    newCustomers: number
  }
  isLoading: boolean
  isError: boolean
} = { isLoading: false, isError: false }

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ selectedCompany: { id: 'company-1' } }),
}))

vi.mock('@/hooks/queries', () => ({
  useDashboardCustomers: () => customersState,
}))

vi.mock('@/context/CustomerSummaryContext', () => ({
  useCustomerSummary: () => ({
    customersSummary: [
      { segmentation: 'Em risco', label: 'Em risco', count: 3, icon: '' },
    ],
  }),
}))

vi.mock('../MetricCard/MetricCard', () => ({
  MetricCard: ({ label, value }: { label: string; value: number }) => (
    <div data-testid="metric-card">
      {label}:{value}
    </div>
  ),
}))

function CustomersSpy() {
  const location = useLocation()
  return <div data-testid="customers-search">{location.search}</div>
}

function renderSnapshot() {
  return render(
    <Provider>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route
            element={<DashboardBaseSnapshot />}
            path="/dashboard"
          />
          <Route
            element={<CustomersSpy />}
            path="/customers"
          />
        </Routes>
      </MemoryRouter>
    </Provider>
  )
}

const baseData = {
  totalCustomers: 40,
  activeCustomers: 10,
  inactiveCustomers: 3,
  newCustomers: 2,
}

describe('DashboardBaseSnapshot', () => {
  afterEach(() => {
    cleanup()
  })

  it('mostra os quatro números da base em ordem', () => {
    customersState = { data: baseData, isLoading: false, isError: false }
    renderSnapshot()

    expect(screen.getByText('Sua base hoje')).toBeInTheDocument()
    expect(
      screen.getAllByTestId('metric-card').map((node) => node.textContent)
    ).toEqual([
      'Total de clientes:40',
      'Clientes ativos:10',
      'Reconquista:3',
      'Novos:2',
    ])
  })

  it('leva ao segmento em Clientes', () => {
    customersState = { data: baseData, isLoading: false, isError: false }
    renderSnapshot()

    fireEvent.click(screen.getByText('Em risco'))

    expect(screen.getByTestId('customers-search')).toHaveTextContent(
      '?rfv=Em%20risco'
    )
  })

  it('mostra aviso em vez de zeros no erro', () => {
    customersState = { data: undefined, isLoading: false, isError: true }
    renderSnapshot()

    expect(
      screen.getByText('Não foi possível carregar a base agora.')
    ).toBeInTheDocument()
    expect(screen.queryAllByTestId('metric-card')).toHaveLength(0)
  })

  it('mantém os números já carregados quando a atualização falha', () => {
    customersState = { data: baseData, isLoading: false, isError: true }
    renderSnapshot()

    expect(screen.getAllByTestId('metric-card')).toHaveLength(4)
    expect(
      screen.queryByText('Não foi possível carregar a base agora.')
    ).toBeNull()
  })
})
