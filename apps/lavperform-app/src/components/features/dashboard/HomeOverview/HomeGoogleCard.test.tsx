import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'

import { HomeGoogleCard } from './HomeGoogleCard'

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
  isLoading: false,
}))

const report = vi.hoisted(() => ({
  data: null as { data: Record<string, unknown> } | null,
}))

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ selectedCompany: { id: 'company-1' } }),
}))

const reviews = vi.hoisted(() => ({
  data: [] as Array<{
    reviewId: string
    reviewerName: string | null
    reviewerPhotoUrl: string | null
    starRating: string | null
    comment: string | null
    createTime: string | null
  }>,
}))

vi.mock('@/hooks/queries/useGoogleMeuNegocio', () => ({
  useGoogleMeuNegocioStatus: () => ({
    data: status.data,
    isLoading: status.isLoading,
  }),
  useGoogleBusinessProfileReport: () => ({
    data: report.data,
    isFetching: false,
  }),
  useGoogleReviews: () => ({
    data: { reviews: reviews.data },
    isFetching: false,
  }),
}))

function renderCard() {
  return render(
    <Provider>
      <MemoryRouter>
        <HomeGoogleCard />
      </MemoryRouter>
    </Provider>
  )
}

describe('HomeGoogleCard', () => {
  afterEach(() => {
    cleanup()
    status.data.connected = false
    status.data.selection.locationId = null
    report.data = null
    reviews.data = []
  })

  it('chama para conectar quando o Google ainda não está ligado', () => {
    renderCard()
    expect(
      screen.getByText('Conecte o Google Meu Negócio')
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Conectar Google' })
    ).toHaveAttribute('href', '/google-meu-negocio')
  })

  it('mostra os números dos últimos 30 dias quando o perfil está escolhido', () => {
    status.data.connected = true
    status.data.selection.locationId = 'loc-1'
    report.data = {
      data: {
        multiDailyMetricTimeSeries: [
          {
            dailyMetricTimeSeries: [
              {
                dailyMetric: 'BUSINESS_IMPRESSIONS_MOBILE_SEARCH',
                timeSeries: {
                  datedValues: [
                    { date: { year: 2026, month: 12, day: 1 }, value: '8' },
                  ],
                },
              },
              {
                dailyMetric: 'CALL_CLICKS',
                timeSeries: {
                  datedValues: [
                    { date: { year: 2026, month: 12, day: 1 }, value: '3' },
                  ],
                },
              },
              {
                dailyMetric: 'BUSINESS_DIRECTION_REQUESTS',
                timeSeries: {
                  datedValues: [
                    { date: { year: 2026, month: 12, day: 1 }, value: '4' },
                  ],
                },
              },
              {
                dailyMetric: 'WEBSITE_CLICKS',
                timeSeries: {
                  datedValues: [
                    { date: { year: 2026, month: 12, day: 1 }, value: '6' },
                  ],
                },
              },
            ],
          },
        ],
      },
    }
    renderCard()
    expect(screen.getByText('Google Meu Negócio')).toBeInTheDocument()
    expect(screen.getByText('8')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument()
    expect(screen.getByText('6')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Ver relatórios' })
    ).toHaveAttribute('href', '/google-meu-negocio/relatorios')
  })

  it('mostra as avaliações da mais recente para a mais antiga', () => {
    status.data.connected = true
    status.data.selection.locationId = 'loc-1'
    reviews.data = [
      {
        reviewId: 'old',
        reviewerName: 'Ana',
        reviewerPhotoUrl: null,
        starRating: 'FOUR',
        comment: 'Bom',
        createTime: '2026-12-01T10:00:00.000Z',
      },
      {
        reviewId: 'new',
        reviewerName: 'Bia',
        reviewerPhotoUrl: null,
        starRating: 'FIVE',
        comment: 'Excelente',
        createTime: '2026-12-20T10:00:00.000Z',
      },
    ]
    renderCard()
    const comments = screen.getAllByText(/Bom|Excelente/)
    expect(comments[0]).toHaveTextContent('Excelente')
    expect(comments[1]).toHaveTextContent('Bom')
  })
})
