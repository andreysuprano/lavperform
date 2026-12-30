import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { AxiosError, type AxiosResponse } from 'axios'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'

import { GoogleReportsPage } from './index'

const status = vi.hoisted(() => ({
  data: {
    configured: true,
    connected: false,
    needsAttention: false,
    connections: [] as Array<{ id: string; email: string; status: string }>,
    selection: {
      connectionId: null as string | null,
      locationId: null as string | null,
      adsCustomerId: null as string | null,
    },
  },
}))

const reports = vi.hoisted(() => ({
  profile: null as { data: Record<string, unknown> } | null,
  ads: null as {
    campaigns: Array<{
      id: string
      name: string
      impressions: number
      clicks: number
      costMicros: number
      conversions: number
    }>
  } | null,
  keywords: null as {
    startMonth?: string
    endMonth?: string
    keywords: Array<{ keyword: string; value: number; threshold: number | null }>
  } | null,
  profileError: null as Error | null,
  fetching: false,
}))

const loadProfile = vi.hoisted(() => vi.fn())
const loadAds = vi.hoisted(() => vi.fn())
const loadKeywords = vi.hoisted(() => vi.fn())
const profileQuery = vi.hoisted(() => vi.fn())
const adsQuery = vi.hoisted(() => vi.fn())
const keywordsQuery = vi.hoisted(() => vi.fn())

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ selectedCompany: { id: 'company-1' } }),
}))

vi.mock('@/hooks/queries/useGoogleMeuNegocio', () => ({
  useGoogleMeuNegocioStatus: () => ({ data: status.data, isLoading: false }),
  useGoogleBusinessProfileReport: (...args: unknown[]) => {
    profileQuery(...args)
    return {
      data: reports.profile,
      error: reports.profileError,
      isError: Boolean(reports.profileError),
      isFetching: reports.fetching,
      refetch: loadProfile,
    }
  },
  useGoogleAdsReport: (...args: unknown[]) => {
    adsQuery(...args)
    return { data: reports.ads, isFetching: false, refetch: loadAds }
  },
  useGoogleSearchKeywords: (...args: unknown[]) => {
    keywordsQuery(...args)
    return { data: reports.keywords, isFetching: false, refetch: loadKeywords }
  },
}))

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
)

function renderPage() {
  return render(
    <Provider>
      <MemoryRouter>
        <GoogleReportsPage />
      </MemoryRouter>
    </Provider>
  )
}

function connect(adsCustomerId: string | null = '123') {
  status.data = {
    configured: true,
    connected: true,
    needsAttention: false,
    connections: [{ id: 'conn-1', email: 'loja@google.com', status: 'active' }],
    selection: { connectionId: 'conn-1', locationId: 'loc-1', adsCustomerId },
  }
}

async function openPeriodFilter() {
  fireEvent.click(screen.getByRole('button', { name: 'Selecionar período' }))
  return screen.findByRole('button', { name: 'Personalizado' })
}

function expectProfileRange(startDate: string, endDate: string) {
  expect(profileQuery).toHaveBeenLastCalledWith(
    'company-1',
    startDate,
    endDate,
    true
  )
}

describe('Relatórios Google Meu Negócio', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 30, 22, 30))
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    profileQuery.mockReset()
    adsQuery.mockReset()
    keywordsQuery.mockReset()
    reports.profileError = null
    reports.fetching = false
    loadProfile.mockReset()
    loadAds.mockReset()
    loadKeywords.mockReset()
    reports.profile = null
    reports.ads = null
    reports.keywords = null
  })

  it('pede conexão quando a loja ainda não ligou o Google', () => {
    status.data = {
      ...status.data,
      connected: false,
      selection: {
        connectionId: null,
        locationId: null,
        adsCustomerId: null,
      },
    }
    renderPage()
    expect(screen.getByText('Conecte o Google em Conexão')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Conexão' })).toHaveAttribute(
      'href',
      '/google-meu-negocio'
    )
  })

  it('mostra métricas do perfil e campanhas Ads', async () => {
    status.data = {
      configured: true,
      connected: true,
      needsAttention: false,
      connections: [
        { id: 'conn-1', email: 'loja@google.com', status: 'active' },
      ],
      selection: {
        connectionId: 'conn-1',
        locationId: 'loc-1',
        adsCustomerId: '123',
      },
    }
    reports.profile = {
      data: {
        multiDailyMetricTimeSeries: [
          {
            dailyMetricTimeSeries: [
              {
                dailyMetric: 'BUSINESS_IMPRESSIONS_DESKTOP_MAPS',
                timeSeries: {
                  datedValues: [
                    {
                      date: { year: 2026, month: 11, day: 29 },
                      value: '10',
                    },
                  ],
                },
              },
              {
                dailyMetric: 'CALL_CLICKS',
                timeSeries: {
                  datedValues: [
                    {
                      date: { year: 2026, month: 11, day: 29 },
                      value: '2',
                    },
                  ],
                },
              },
            ],
          },
        ],
      },
    }
    reports.ads = {
      campaigns: [
        {
          id: 'c1',
          name: 'Lavanderia',
          impressions: 100,
          clicks: 4,
          costMicros: 2500000,
          conversions: 1,
        },
      ],
    }
    reports.keywords = {
      keywords: [{ keyword: 'lavanderia perto', value: 18, threshold: null }],
    }
    loadProfile.mockResolvedValue({})
    loadAds.mockResolvedValue({})
    loadKeywords.mockResolvedValue({})
    renderPage()
    expect(await screen.findByText('Lavanderia')).toBeInTheDocument()
    expect(screen.getByText('2.50')).toBeInTheDocument()
    expect(screen.getAllByText('Impressões').length).toBeGreaterThan(0)
    expect(screen.getAllByText('10').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Ligações').length).toBeGreaterThan(0)
    expect(screen.getByText('2')).toBeInTheDocument()
    expect(screen.getByText('Mensagens')).toBeInTheDocument()
    expect(
      screen.getByText('Pedidos de rota para chegar até a loja.')
    ).toBeInTheDocument()
    expect(screen.getByText('100% do total')).toBeInTheDocument()
    expect(
      screen.getByText('0 no celular · 10 no computador')
    ).toBeInTheDocument()
    expect(screen.getByText('lavanderia perto')).toBeInTheDocument()
    expect(screen.queryByText(/multiDailyMetricTimeSeries/)).not.toBeInTheDocument()
  })

  it('pede a conta Ads sem bloquear o relatório do perfil', () => {
    status.data = {
      configured: true,
      connected: true,
      needsAttention: false,
      connections: [
        { id: 'conn-1', email: 'loja@google.com', status: 'active' },
      ],
      selection: {
        connectionId: 'conn-1',
        locationId: 'loc-1',
        adsCustomerId: null,
      },
    }
    renderPage()
    expect(
      screen.getByText('Selecione a conta do Google Ads em Conexão')
    ).toBeInTheDocument()
    expectProfileRange('2026-11-30', '2026-12-29')
    expect(adsQuery).toHaveBeenLastCalledWith(
      'company-1',
      '2026-11-30',
      '2026-12-29',
      false
    )
  })

  it('carrega os últimos 30 dias ao abrir a tela', () => {
    connect()
    renderPage()
    expectProfileRange('2026-11-30', '2026-12-29')
    expect(adsQuery).toHaveBeenLastCalledWith(
      'company-1',
      '2026-11-30',
      '2026-12-29',
      true
    )
    expect(keywordsQuery).toHaveBeenLastCalledWith(
      'company-1',
      '2026-11',
      '2026-11',
      true
    )
    expect(
      screen.getByRole('button', { name: 'Selecionar período' })
    ).toHaveTextContent('Últimos 30 dias')
    expect(screen.getByText('30/11/2026 a 29/12/2026')).toBeInTheDocument()
  })

  it.each([
    ['Últimos 7 dias', '2026-12-23'],
    ['Últimos 14 dias', '2026-12-16'],
    ['Últimos 90 dias', '2026-10-01'],
  ])('troca o período para %s', async (label, startDate) => {
    connect()
    renderPage()
    await openPeriodFilter()
    fireEvent.click(screen.getByRole('button', { name: label }))
    await waitFor(() => expectProfileRange(startDate, '2026-12-29'))
  })

  it('aplica um intervalo personalizado', async () => {
    connect()
    renderPage()
    fireEvent.click(await openPeriodFilter())
    fireEvent.change(await screen.findByLabelText('Data inicial'), {
      target: { value: '01/10/2026' },
    })
    fireEvent.change(screen.getByLabelText('Data final'), {
      target: { value: '15/10/2026' },
    })
    expectProfileRange('2026-11-30', '2026-12-29')
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }))
    await waitFor(() => expectProfileRange('2026-10-01', '2026-10-15'))
    expect(keywordsQuery).toHaveBeenLastCalledWith(
      'company-1',
      '2026-10',
      '2026-10',
      true
    )
  })

  it('atualiza os relatórios manualmente', () => {
    connect()
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar relatórios' }))
    expect(loadProfile).toHaveBeenCalled()
    expect(loadKeywords).toHaveBeenCalled()
    expect(loadAds).toHaveBeenCalled()
  })

  it('mostra carregamento enquanto o relatório chega', () => {
    connect(null)
    reports.fetching = true
    renderPage()
    expect(
      screen.getByRole('status', { name: 'Carregando relatório' })
    ).toBeInTheDocument()
  })

  it('permite tentar de novo quando o relatório falha', () => {
    connect(null)
    reports.profileError = new Error('Google fora do ar')
    renderPage()
    expect(screen.getByText('Google fora do ar')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(loadProfile).toHaveBeenCalled()
  })

  function apiError(status: number, data: Record<string, unknown>) {
    return new AxiosError('Request failed', 'ERR', undefined, undefined, {
      status,
      data,
    } as AxiosResponse)
  }

  it('esconde o erro técnico do servidor', () => {
    connect(null)
    reports.profileError = apiError(500, { message: 'Internal server error' })
    renderPage()
    expect(screen.queryByText('Internal server error')).not.toBeInTheDocument()
    expect(
      screen.getByText('Não foi possível carregar o relatório do perfil')
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Tentar novamente' })
    ).toBeInTheDocument()
  })

  it('leva para Conexão quando o problema é a conta escolhida', () => {
    connect(null)
    reports.profileError = apiError(422, {
      code: 'PERMISSION_DENIED',
      action: 'connection',
      message: 'Sem permissão',
    })
    renderPage()
    expect(screen.getByRole('alert')).toHaveTextContent('Sem permissão')
    expect(screen.getAllByRole('link', { name: 'Ir para Conexão' })[0]).toHaveAttribute(
      'href',
      '/google-meu-negocio'
    )
    expect(
      screen.queryByRole('button', { name: 'Tentar novamente' })
    ).not.toBeInTheDocument()
  })

  it('não oferece nova tentativa quando ela não resolve', () => {
    connect(null)
    reports.profileError = apiError(503, {
      code: 'FEATURE_UNAVAILABLE',
      action: 'none',
      message: 'Recurso indisponível',
    })
    renderPage()
    expect(screen.getByText('Recurso indisponível')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Tentar novamente' })
    ).not.toBeInTheDocument()
  })

  it('mostra o mês que o Google realmente devolveu', () => {
    connect(null)
    reports.profile = { data: { multiDailyMetricTimeSeries: [] } }
    reports.keywords = {
      startMonth: '2026-10',
      endMonth: '2026-10',
      keywords: [{ keyword: 'lavanderia', value: 20, threshold: null }],
    }
    renderPage()
    expect(screen.getByText('outubro de 2026')).toBeInTheDocument()
  })
})
