import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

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
    keywords: Array<{ keyword: string; value: number; threshold: number | null }>
  } | null,
}))

const loadProfile = vi.hoisted(() => vi.fn())
const loadAds = vi.hoisted(() => vi.fn())
const loadKeywords = vi.hoisted(() => vi.fn())

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ selectedCompany: { id: 'company-1' } }),
}))

vi.mock('@/hooks/queries/useGoogleMeuNegocio', () => ({
  useGoogleMeuNegocioStatus: () => ({ data: status.data, isLoading: false }),
  useGoogleBusinessProfileReport: () => ({
    data: reports.profile,
    isFetching: false,
    refetch: loadProfile,
  }),
  useGoogleAdsReport: () => ({
    data: reports.ads,
    isFetching: false,
    refetch: loadAds,
  }),
  useGoogleSearchKeywords: () => ({
    data: reports.keywords,
    isFetching: false,
    refetch: loadKeywords,
  }),
}))

function renderPage() {
  return render(
    <Provider>
      <MemoryRouter>
        <GoogleReportsPage />
      </MemoryRouter>
    </Provider>
  )
}

describe('Relatórios Google Meu Negócio', () => {
  afterEach(() => {
    cleanup()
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
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar' }))
    expect(await screen.findByText('Lavanderia')).toBeInTheDocument()
    expect(screen.getByText('2.50')).toBeInTheDocument()
    expect(screen.getAllByText('Impressões').length).toBeGreaterThan(0)
    expect(screen.getAllByText('10').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Ligações').length).toBeGreaterThan(0)
    expect(screen.getByText('2')).toBeInTheDocument()
    expect(screen.getByText('Mensagens')).toBeInTheDocument()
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
    expect(screen.getByRole('button', { name: 'Atualizar' })).toBeInTheDocument()
  })
})
