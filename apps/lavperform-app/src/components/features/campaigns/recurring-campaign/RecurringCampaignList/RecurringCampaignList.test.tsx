import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'

import { RecurringCampaignList } from './RecurringCampaignList'

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ selectedCompany: { id: 'c1' } }),
}))

vi.mock('@/hooks/queries', () => ({
  useCampaigns: () => ({ data: { data: [], meta: { total: 0 } }, isLoading: false }),
}))

vi.mock('../CreateRecurringCampaignForm/CreateRecurringCampaignForm', () => ({
  CreateRecurringCampaignForm: ({
    defaultOpen,
    initialSegmentation,
    onClose,
  }: {
    defaultOpen?: boolean
    initialSegmentation?: string[]
    onClose?: () => void
  }) => (
    <div
      data-open={String(!!defaultOpen)}
      data-rfv={(initialSegmentation ?? []).join('|')}
      data-testid="create"
    >
      <button
        onClick={onClose}
        type="button"
      >
        fechar
      </button>
    </div>
  ),
}))

function SearchSpy() {
  const location = useLocation()
  return (
    <>
      <div data-testid="search">{location.search}</div>
      <div data-testid="location-key">{location.key}</div>
    </>
  )
}

function renderAt(path: string) {
  return render(
    <Provider>
      <MemoryRouter initialEntries={[path]}>
        <RecurringCampaignList />
        <SearchSpy />
      </MemoryRouter>
    </Provider>,
  )
}

describe('RecurringCampaignList', () => {
  afterEach(() => {
    cleanup()
  })

  it('abre a nova campanha com o público do link', () => {
    renderAt('/campaigns/recurring-campaigns?nova=1&rfv=em_risco')

    const create = screen.getByTestId('create')
    expect(create).toHaveAttribute('data-open', 'true')
    expect(create).toHaveAttribute('data-rfv', 'em_risco')
    expect(screen.getByTestId('search')).toHaveTextContent(/^$/)
  })

  it('abre sem público com rfv vazio', () => {
    renderAt('/campaigns/recurring-campaigns?nova=1&rfv=')

    const create = screen.getByTestId('create')
    expect(create).toHaveAttribute('data-open', 'true')
    expect(create).toHaveAttribute('data-rfv', '')
  })

  it('não reabre depois de fechar', () => {
    renderAt('/campaigns/recurring-campaigns?nova=1&rfv=em_risco')

    fireEvent.click(screen.getByText('fechar'))

    expect(screen.getByTestId('create')).toHaveAttribute('data-open', 'false')
  })

  it('sem nova=1 fica fechado', () => {
    renderAt('/campaigns/recurring-campaigns')

    expect(screen.getByTestId('create')).toHaveAttribute('data-open', 'false')
  })

  it('sem pedido no link não navega de novo', () => {
    renderAt('/campaigns/recurring-campaigns?page=2')

    expect(screen.getByTestId('location-key')).toHaveTextContent('default')
    expect(screen.getByTestId('search')).toHaveTextContent('?page=2')
  })
})
