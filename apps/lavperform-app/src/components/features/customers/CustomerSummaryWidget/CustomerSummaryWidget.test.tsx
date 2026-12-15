import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'

import { CustomerSummaryWidget } from './CustomerSummaryWidget'

vi.mock('@/context/CustomerSummaryContext', () => ({
  useCustomerSummary: () => ({
    customersSummary: [
      { segmentation: 'em_risco', label: 'Em risco', count: 0, icon: '' },
      { segmentation: 'campeao', label: 'Campeões', count: 0, icon: '' },
    ],
  }),
}))

describe('CustomerSummaryWidget', () => {
  afterEach(() => {
    cleanup()
  })

  it('deixa desmarcar um segmento selecionado mesmo com zero clientes', () => {
    const onToggle = vi.fn()
    render(
      <Provider>
        <CustomerSummaryWidget
          onSegmentationToggle={onToggle}
          selectedSegmentations={['em_risco']}
        />
      </Provider>
    )

    fireEvent.click(screen.getByText(/Em risco/))
    fireEvent.click(screen.getByText(/Campeões/))

    expect(onToggle).toHaveBeenCalledTimes(1)
    expect(onToggle).toHaveBeenCalledWith('em_risco')
  })
})
