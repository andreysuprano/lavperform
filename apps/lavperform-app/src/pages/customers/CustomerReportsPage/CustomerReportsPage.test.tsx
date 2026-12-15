import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'

import { CustomerReportsPage } from '.'

vi.mock('@/components', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/components')>()
  return {
    ...original,
    AppContentLayout: ({
      children,
      title,
    }: {
      children: ReactNode
      title: string
    }) => (
      <>
        <h1>{title}</h1>
        {children}
      </>
    ),
    DashboardOpsMetrics: () => <div>DashboardOpsMetrics</div>,
    DashboardTopCustomersRank: () => <div>DashboardTopCustomersRank</div>,
    DashboardTodaySales: () => <div>DashboardTodaySales</div>,
  }
})

function isBefore(first: HTMLElement, second: HTMLElement) {
  return Boolean(
    first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING
  )
}

describe('CustomerReportsPage', () => {
  afterEach(() => {
    cleanup()
  })

  it('mostra o resumo do dia, o ranking e as compras do dia', () => {
    render(
      <Provider>
        <CustomerReportsPage />
      </Provider>
    )

    expect(
      screen.getByRole('heading', { level: 1, name: 'Relatórios' })
    ).toBeInTheDocument()

    const summary = screen.getByText('Resumo do dia')
    const metrics = screen.getByText('DashboardOpsMetrics')
    const ranking = screen.getByText('DashboardTopCustomersRank')
    const todaySales = screen.getByText('DashboardTodaySales')

    expect(isBefore(summary, metrics)).toBe(true)
    expect(isBefore(metrics, ranking)).toBe(true)
    expect(isBefore(ranking, todaySales)).toBe(true)
  })
})
