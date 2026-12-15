import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'

import { IntegrationPage } from '.'

vi.mock('@/components', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/components')>()
  return {
    ...original,
    AppContentLayout: ({ children }: { children: ReactNode }) => (
      <>{children}</>
    ),
    CompanyIntegrationList: () => <div>lista</div>,
  }
})

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ selectedCompany: { id: 'company-1' } }),
}))

vi.mock('@/hooks/queries', () => ({
  useDashboardDataFreshness: () => ({
    data: {
      lastReceivedAt: new Date().toISOString(),
      lastSourceName: 'VM Lav',
      connectedSources: ['VM Lav'],
    },
  }),
}))

describe('IntegrationPage', () => {
  afterEach(() => {
    cleanup()
  })

  it('mostra o selo acima da lista', () => {
    render(
      <Provider>
        <IntegrationPage />
      </Provider>
    )

    const selo = screen.getByText(/^Dados atualizados em .* · VM Lav$/)
    const list = screen.getByText('lista')

    expect(
      selo.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })
})
