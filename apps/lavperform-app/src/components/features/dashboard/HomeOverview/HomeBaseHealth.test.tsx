import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'
import type { BaseGroup } from '@/utils/dashboard/homeOverview'

import { HomeBaseHealth } from './HomeBaseHealth'

vi.mock('@/context/CustomerSummaryContext', () => ({
  useCustomerSummary: () => ({
    customersSummary: [{ segmentation: 'em_risco', label: 'Chip em risco', count: 374, icon: '' }],
  }),
}))

const divinaGroups: BaseGroup[] = [
  { key: 'good', label: 'Bons clientes', count: 186, color: 'green.600' },
  { key: 'attention', label: 'Precisam de atenção', count: 146, color: 'blue.300' },
  { key: 'at_risk', label: 'Em risco', count: 374, color: 'orange.400' },
  { key: 'hibernating', label: 'Hibernando', count: 465, color: 'gray.400' },
  { key: 'lost', label: 'Perdidos', count: 1644, color: 'red.600' },
]

function CustomersSpy() {
  const location = useLocation()
  return <div data-testid="customers-search">{location.search}</div>
}

function renderHealth(groups: BaseGroup[], history: number) {
  return render(
    <Provider>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route
            element={
              <HomeBaseHealth
                groups={groups}
                history={history}
              />
            }
            path="/"
          />
          <Route
            element={<CustomersSpy />}
            path="/customers"
          />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

describe('HomeBaseHealth', () => {
  afterEach(() => {
    cleanup()
  })

  it('mostra grupos, legenda e o aviso dos perdidos', () => {
    renderHealth(divinaGroups, 2815)

    expect(screen.getByText('Como está sua base de clientes')).toBeInTheDocument()
    expect(screen.getByText('2.815 clientes com histórico, por momento de compra.')).toBeInTheDocument()
    expect(screen.getByText('1.644')).toBeInTheDocument()
    expect(screen.getByText('Mais da metade da base está perdida.')).toBeInTheDocument()
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('Perdidos: 1.644')
  })

  it('clicar no chip abre Clientes filtrado', () => {
    renderHealth(divinaGroups, 2815)

    fireEvent.click(screen.getByText(/Chip em risco/))

    expect(screen.getByTestId('customers-search')).toHaveTextContent('?rfv=em_risco')
  })

  it('sem perdidos suficientes não há aviso', () => {
    renderHealth(
      divinaGroups.map((group) => (group.key === 'lost' ? { ...group, count: 5 } : group)),
      1176,
    )

    expect(screen.queryByText(/perdidos já são/)).not.toBeInTheDocument()
  })
})
