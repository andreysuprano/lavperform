import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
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

  describe('respostas automáticas', () => {
    const toggle = () =>
      screen.getByRole('checkbox', {
        name: 'Responder avaliações automaticamente',
      })

    it('liga pelo switch e envia o tom digitado', async () => {
      saveAgent.mockResolvedValue({})
      renderPage()
      expect(toggle()).not.toBeChecked()
      expect(screen.getByText('Desligado')).toBeInTheDocument()
      fireEvent.change(screen.getByLabelText('Tom da resposta'), {
        target: { value: 'Simpático' },
      })
      fireEvent.click(toggle())
      await waitFor(() =>
        expect(saveAgent).toHaveBeenCalledWith({
          enabled: true,
          tone: 'Simpático',
        })
      )
    })

    it('desliga pelo switch quando está ligado', async () => {
      agent.data = { enabled: true, tone: 'Formal', enabledAt: null }
      saveAgent.mockResolvedValue({})
      renderPage()
      expect(toggle()).toBeChecked()
      expect(screen.getByText('Ligado')).toBeInTheDocument()
      fireEvent.click(toggle())
      await waitFor(() =>
        expect(saveAgent).toHaveBeenCalledWith({
          enabled: false,
          tone: 'Formal',
        })
      )
    })

    it('volta ao estado anterior quando não consegue salvar', async () => {
      saveAgent.mockRejectedValue(new Error('Falha ao salvar'))
      renderPage()
      fireEvent.click(toggle())
      expect(await screen.findByText('Falha ao salvar')).toBeInTheDocument()
      expect(toggle()).not.toBeChecked()

      saveAgent.mockResolvedValue({})
      fireEvent.click(toggle())
      await waitFor(() => expect(saveAgent).toHaveBeenCalledTimes(2))
    })

    it('salva o tom só depois de uma alteração', async () => {
      agent.data = { enabled: true, tone: 'Formal', enabledAt: null }
      saveAgent.mockResolvedValue({})
      renderPage()
      const save = screen.getByRole('button', { name: 'Salvar tom' })
      expect(save).toBeDisabled()
      fireEvent.change(screen.getByLabelText('Tom da resposta'), {
        target: { value: 'Leve' },
      })
      fireEvent.click(save)
      expect(saveAgent).toHaveBeenCalledWith({ enabled: true, tone: 'Leve' })
      expect(await screen.findByText('Tom salvo')).toBeInTheDocument()
    })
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
