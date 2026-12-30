import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'

import { GoogleReviewsPage } from './index'

const status = vi.hoisted(() => ({
  data: {
    configured: true,
    connected: true,
    needsAttention: false,
    connections: [
      { id: 'conn-1', email: 'loja@google.com', status: 'active' },
    ],
    selection: {
      connectionId: 'conn-1' as string | null,
      locationId: 'loc-1' as string | null,
      adsCustomerId: '123' as string | null,
    },
  },
}))

const reviews = vi.hoisted(() => ({
  data: [] as Array<{
    reviewId: string
    reviewerName: string | null
    reviewerPhotoUrl: string | null
    starRating: string | null
    comment: string | null
    replyComment: string | null
    needsHuman?: boolean
    createTime?: string | null
  }>,
}))

const reply = vi.hoisted(() => vi.fn())
const removeReply = vi.hoisted(() => vi.fn())

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ selectedCompany: { id: 'company-1' } }),
}))

const agent = vi.hoisted(() => ({
  data: { enabled: false, tone: '', enabledAt: null as string | null },
}))
const saveAgent = vi.hoisted(() => vi.fn())

vi.mock('@/hooks/queries/useGoogleMeuNegocio', () => ({
  useGoogleMeuNegocioStatus: () => ({ data: status.data, isLoading: false }),
  useGoogleReviews: () => ({ data: { reviews: reviews.data }, isLoading: false }),
  useReplyGoogleReview: () => ({ mutateAsync: reply, isPending: false }),
  useDeleteGoogleReply: () => ({ mutateAsync: removeReply, isPending: false }),
  useGoogleReviewAgent: () => ({ data: agent.data, isLoading: false }),
  useSaveGoogleReviewAgent: () => ({
    mutateAsync: saveAgent,
    isPending: false,
  }),
}))

function renderPage() {
  return render(
    <Provider>
      <MemoryRouter>
        <GoogleReviewsPage />
      </MemoryRouter>
    </Provider>
  )
}

describe('Avaliações Google Meu Negócio', () => {
  afterEach(() => {
    cleanup()
    reply.mockReset()
    removeReply.mockReset()
    reviews.data = []
    status.data.selection.locationId = 'loc-1'
    status.data.connected = true
    agent.data = { enabled: false, tone: '', enabledAt: null }
    saveAgent.mockReset()
  })

  it('pede o perfil quando a localização ainda não foi escolhida', () => {
    status.data.selection.locationId = null
    renderPage()
    expect(
      screen.getByText('Selecione o perfil do Google em Conexão')
    ).toBeInTheDocument()
  })

  it('responde uma avaliação', async () => {
    reviews.data = [
      {
        reviewId: 'r1',
        reviewerName: 'Ana',
        reviewerPhotoUrl: null,
        starRating: 'FIVE',
        comment: 'Ótimo',
        replyComment: null,
      },
    ]
    reply.mockResolvedValue({})
    renderPage()
    fireEvent.change(screen.getByPlaceholderText('Escreva uma resposta'), {
      target: { value: 'Obrigado' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Responder' }))
    expect(reply).toHaveBeenCalledWith({ reviewId: 'r1', comment: 'Obrigado' })
  })

  it('mantém o texto quando a resposta falha', async () => {
    reviews.data = [
      {
        reviewId: 'r1',
        reviewerName: 'Ana',
        reviewerPhotoUrl: null,
        starRating: 'FIVE',
        comment: 'Ótimo',
        replyComment: null,
      },
    ]
    reply.mockRejectedValue(new Error('Google recusou a resposta'))
    renderPage()
    fireEvent.change(screen.getByPlaceholderText('Escreva uma resposta'), {
      target: { value: 'Obrigado' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Responder' }))
    expect(
      await screen.findByText('Google recusou a resposta')
    ).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Escreva uma resposta')).toHaveValue(
      'Obrigado'
    )
  })

  it('mostra a inicial e as estrelas no lugar da nota em inglês', () => {
    reviews.data = [
      {
        reviewId: 'r1',
        reviewerName: 'Ana',
        reviewerPhotoUrl: null,
        starRating: 'FIVE',
        comment: 'Ótimo',
        replyComment: null,
      },
    ]
    renderPage()
    expect(screen.getByText('Ana')).toBeInTheDocument()
    expect(screen.getByText('A')).toBeInTheDocument()
    expect(screen.getByLabelText('5 estrelas')).toBeInTheDocument()
    expect(screen.queryByText(/FIVE/)).not.toBeInTheDocument()
  })

  it('mostra a configuração do agente e a fila de avaliações ruins', () => {
    reviews.data = [
      {
        reviewId: 'r1',
        reviewerName: 'Ana',
        reviewerPhotoUrl: null,
        starRating: 'TWO',
        comment: 'Demorou',
        replyComment: null,
        needsHuman: true,
      },
      {
        reviewId: 'r2',
        reviewerName: 'Bia',
        reviewerPhotoUrl: null,
        starRating: 'FIVE',
        comment: 'Ótimo',
        replyComment: 'Obrigado',
        needsHuman: false,
      },
    ]
    renderPage()
    expect(
      screen.getByText('Responder avaliações automaticamente')
    ).toBeInTheDocument()
    expect(screen.getByText('Precisa da sua resposta')).toBeInTheDocument()
    expect(screen.getByText('Demorou')).toBeInTheDocument()
    expect(screen.getByText('Ótimo')).toBeInTheDocument()
  })

  describe('filtros e ordenação', () => {
    const base = { reviewerName: 'Ana', reviewerPhotoUrl: null }

    function order() {
      return screen
        .getAllByText(/^(Demorou|Ótimo|Razoável)$/)
        .map((item) => item.textContent)
    }

    function choose(label: string, value: string) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } })
    }

    function renderList() {
      reviews.data = [
        {
          ...base,
          reviewId: 'r1',
          starRating: 'TWO',
          comment: 'Demorou',
          replyComment: null,
          needsHuman: true,
          createTime: '2026-12-01T15:00:00.000Z',
        },
        {
          ...base,
          reviewId: 'r2',
          starRating: 'FIVE',
          comment: 'Ótimo',
          replyComment: 'Obrigado',
          createTime: '2026-12-20T15:00:00.000Z',
        },
        {
          ...base,
          reviewId: 'r3',
          starRating: 'FOUR',
          comment: 'Razoável',
          replyComment: null,
          createTime: '2026-12-10T15:00:00.000Z',
        },
      ]
      renderPage()
    }

    it('mostra a data em que a avaliação foi escrita', () => {
      renderList()
      expect(screen.getByText(/20\/12\/2026/)).toBeInTheDocument()
    })

    it('filtra por estrelas e por resposta', () => {
      renderList()
      choose('Estrelas', '5')
      expect(order()).toEqual(['Ótimo'])

      choose('Resposta', 'unanswered')
      expect(
        screen.getByText('Nenhuma avaliação encontrada com esses filtros.')
      ).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
      expect(order()).toHaveLength(3)

      choose('Resposta', 'unanswered')
      expect(order()).toEqual(['Razoável', 'Demorou'])
    })

    it('aplica a ordem mais recente desde a abertura', () => {
      renderList()
      expect(screen.getByLabelText('Ordenar por')).toHaveValue('newest')
      expect(order()).toEqual(['Ótimo', 'Razoável', 'Demorou'])
    })

    it('mostra só as avaliações que precisam de resposta humana', () => {
      renderList()
      fireEvent.click(
        screen.getByRole('button', { name: '1 precisa da sua resposta' })
      )
      expect(order()).toEqual(['Demorou'])
      expect(screen.getByLabelText('Resposta')).toHaveValue('needs-human')
    })

    it('ordena todas as avaliações numa lista só', () => {
      renderList()
      choose('Ordenar por', 'stars-desc')
      expect(order()).toEqual(['Ótimo', 'Razoável', 'Demorou'])
      choose('Ordenar por', 'oldest')
      expect(order()).toEqual(['Demorou', 'Razoável', 'Ótimo'])
    })
  })
})
