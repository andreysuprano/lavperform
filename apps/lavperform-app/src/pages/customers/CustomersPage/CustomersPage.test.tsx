import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'

import { CustomersPage } from '.'

vi.mock('../DetailClientsPage', () => ({
  CustomerTableSection: ({
    rfvClassifications,
  }: {
    rfvClassifications?: string[]
  }) => <div data-testid="table">{rfvClassifications?.join('|') ?? 'all'}</div>,
}))

vi.mock('@/components', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/components')>()
  return {
    ...original,
    AppContentLayout: ({ children }: { children: ReactNode }) => (
      <>{children}</>
    ),
    CustomerSummaryWidget: ({
      onSegmentationToggle,
    }: {
      onSegmentationToggle?: (segmentation: string) => void
    }) => (
      <>
        {['Campeões', 'Leais'].map((segmentation) => (
          <button
            key={segmentation}
            onClick={() => onSegmentationToggle?.(segmentation)}
            type="button"
          >
            {segmentation}
          </button>
        ))}
      </>
    ),
  }
})

function SearchSpy() {
  const location = useLocation()
  return <div data-testid="search">{location.search}</div>
}

function renderPage(path: string) {
  return render(
    <Provider>
      <MemoryRouter initialEntries={[path]}>
        <CustomersPage />
        <SearchSpy />
      </MemoryRouter>
    </Provider>
  )
}

describe('CustomersPage', () => {
  afterEach(() => {
    cleanup()
  })

  it('aplica o filtro vindo de ?rfv=', () => {
    renderPage('/customers?rfv=Campeões')
    expect(screen.getByTestId('table')).toHaveTextContent('Campeões')
  })

  it('desmarca e grava na URL', () => {
    renderPage('/customers?rfv=Campeões')

    fireEvent.click(screen.getByRole('button', { name: 'Campeões' }))
    expect(screen.getByTestId('table')).toHaveTextContent('all')
    expect(screen.getByTestId('search')).toHaveTextContent(/^$/)

    fireEvent.click(screen.getByRole('button', { name: 'Leais' }))
    expect(screen.getByTestId('table')).toHaveTextContent('Leais')
    expect(screen.getByTestId('search')).toHaveTextContent('?rfv=Leais')
  })
})
