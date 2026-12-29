import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'

import { GooglePostsPage } from './index'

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

const posts = vi.hoisted(() => ({
  data: [] as Array<{
    id: string
    googlePostId: string | null
    summary: string | null
    topicType: string
    state: string
    scheduledTime: string | null
  }>,
}))

const createPost = vi.hoisted(() => vi.fn())
const removePost = vi.hoisted(() => vi.fn())

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ selectedCompany: { id: 'company-1' } }),
}))

vi.mock('@/hooks/queries/useGoogleMeuNegocio', () => ({
  useGoogleMeuNegocioStatus: () => ({ data: status.data, isLoading: false }),
  useGooglePosts: () => ({ data: posts.data, isLoading: false }),
  useCreateGooglePost: () => ({ mutateAsync: createPost, isPending: false }),
  useDeleteGooglePost: () => ({ mutateAsync: removePost, isPending: false }),
}))

function renderPage() {
  return render(
    <Provider>
      <MemoryRouter>
        <GooglePostsPage />
      </MemoryRouter>
    </Provider>
  )
}

describe('Posts Google Meu Negócio', () => {
  afterEach(() => {
    cleanup()
    createPost.mockReset()
    removePost.mockReset()
    posts.data = []
    status.data.connected = true
    status.data.selection.locationId = 'loc-1'
  })

  it('pede conexão quando a loja ainda não ligou o Google', () => {
    status.data.connected = false
    renderPage()
    expect(screen.getByText('Conecte o Google em Conexão')).toBeInTheDocument()
  })

  it('publica um post padrão', async () => {
    createPost.mockResolvedValue({})
    renderPage()
    fireEvent.change(screen.getByLabelText('Tipo'), {
      target: { value: 'STANDARD' },
    })
    fireEvent.change(screen.getByLabelText('Texto'), {
      target: { value: 'Promoção da semana' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Publicar ou agendar' }))
    expect(createPost).toHaveBeenCalledWith({
      topicType: 'STANDARD',
      summary: 'Promoção da semana',
      languageCode: 'pt-BR',
    })
  })

  it('exclui um post da lista', async () => {
    posts.data = [
      {
        id: 'p1',
        googlePostId: 'g1',
        summary: 'Aviso',
        topicType: 'STANDARD',
        state: 'LIVE',
        scheduledTime: null,
      },
    ]
    removePost.mockResolvedValue({})
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }))
    expect(removePost).toHaveBeenCalledWith('g1')
  })
})
