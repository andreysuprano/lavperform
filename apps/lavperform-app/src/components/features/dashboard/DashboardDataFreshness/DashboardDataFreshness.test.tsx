import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'
import type { DashDataFreshnessProps } from '@/types'

import { DashboardDataFreshness } from './DashboardDataFreshness'

let hookState: { data?: DashDataFreshnessProps; isError?: boolean } = {}

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ selectedCompany: { id: 'company-1' } }),
}))

vi.mock('@/hooks/queries', () => ({
  useDashboardDataFreshness: () => hookState,
}))

function renderSelo() {
  return render(
    <Provider>
      <DashboardDataFreshness />
    </Provider>
  )
}

const seloText = /Dados atualizados|Aguardando/

describe('DashboardDataFreshness', () => {
  afterEach(() => {
    cleanup()
  })

  it('mostra o selo com hora e origem', () => {
    hookState = {
      data: {
        lastReceivedAt: new Date().toISOString(),
        lastSourceName: 'VM Lav',
        connectedSources: ['VM Lav'],
      },
    }
    renderSelo()
    expect(
      screen.getByText(/^Dados atualizados em .* · VM Lav$/)
    ).toBeInTheDocument()
  })

  it('mostra aguardando quando há conectada e nenhum dado', () => {
    hookState = {
      data: {
        lastReceivedAt: null,
        lastSourceName: null,
        connectedSources: ['VM Lav'],
      },
    }
    renderSelo()
    expect(
      screen.getByText('Aguardando os primeiros dados · VM Lav')
    ).toBeInTheDocument()
  })

  it('não renderiza nada sem conectadas e sem dado', () => {
    hookState = {
      data: { lastReceivedAt: null, lastSourceName: null, connectedSources: [] },
    }
    renderSelo()
    expect(screen.queryByText(seloText)).toBeNull()
  })

  it('não renderiza nada carregando ou com erro', () => {
    hookState = { data: undefined, isError: true }
    renderSelo()
    expect(screen.queryByText(seloText)).toBeNull()
  })
})
