import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { AxiosError, type AxiosResponse } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { mediaFixture, postFixture, statusFixture } from './fixtures'
import { MetaCalendarPage } from './MetaCalendarPage'
import { MetaComposerPage } from './MetaComposerPage'
import { MetaConnectionPage } from './MetaConnectionPage'
import { MetaPostPage } from './MetaPostPage'
import { MetaPostsPage } from './MetaPostsPage'
import { dayKey } from './postModel'
import { mockMetaSocialService, ok, renderMetaPage } from './testUtils'

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ selectedCompany: { id: 'company-1' } }),
}))

vi.mock('@/services/metaSocial.service', () => ({
  metaSocialService: {},
}))

let service: ReturnType<typeof mockMetaSocialService>

beforeEach(() => {
  service = mockMetaSocialService()
})
afterEach(cleanup)

const disconnected = statusFixture({
  connected: false,
  connections: [],
  selection: null,
})

const apiError = (message: string, action = 'none', status = 400) =>
  new AxiosError('fail', 'ERR', undefined, undefined, {
    status,
    data: { message, action, code: 'X' },
  } as AxiosResponse)

const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }))

describe('Conexão', () => {
  const open = (url = '/redes-sociais') =>
    renderMetaPage(<MetaConnectionPage />, '/redes-sociais', url)

  it('avisa quando o serviço não está configurado', async () => {
    service.status.mockImplementation(() =>
      ok({ ...disconnected, configured: false })
    )
    open()
    expect(
      await screen.findByText('Redes Sociais indisponível no momento.')
    ).toBeInTheDocument()
  })

  it('inicia o login da Meta e mostra a falha', async () => {
    service.status.mockImplementation(() => ok(disconnected))
    service.startOauth.mockRejectedValue(apiError('Serviço fora do ar'))
    open('/redes-sociais?error=cancelled')
    fireEvent.click(
      await screen.findByRole('button', { name: /Conectar Facebook/ })
    )
    expect(screen.getByText(/conexão foi cancelada/)).toBeInTheDocument()
    expect(await screen.findByText('Serviço fora do ar')).toBeInTheDocument()
    expect(service.startOauth).toHaveBeenCalledWith('company-1')
  })

  it('escolhe a página da loja', async () => {
    const base = statusFixture()
    const other = {
      id: 'p2',
      pageId: '101',
      name: 'Filial Centro',
      instagramAccount: null,
    }
    service.status.mockImplementation(() =>
      ok({
        ...base,
        selection: null,
        connections: [
          {
            ...base.connections[0],
            pages: [...base.connections[0].pages, other],
          },
        ],
      })
    )
    open()
    fireEvent.click(
      await screen.findByRole('button', { name: /Filial Centro/ })
    )
    await waitFor(() =>
      expect(service.saveSelection).toHaveBeenCalledWith('company-1', 'p2')
    )
  })

  it('desconecta só depois de confirmar', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Desconectar' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(service.disconnect).not.toHaveBeenCalled()
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Sim, desconectar' })
    )
    await waitFor(() =>
      expect(service.disconnect).toHaveBeenCalledWith('company-1', 'c1')
    )
  })

  it('oferece reconectar quando o acesso expira', async () => {
    service.status.mockImplementation(() =>
      ok(statusFixture({ needsAttention: true }))
    )
    open()
    expect(
      await screen.findByRole('button', { name: 'Reconectar' })
    ).toBeInTheDocument()
  })
})

describe('Posts', () => {
  const open = (url = '/redes-sociais/posts') =>
    renderMetaPage(<MetaPostsPage />, '/redes-sociais/posts', url)
  const failed = postFixture({
    id: 'f1',
    type: 'FACEBOOK_FEED',
    status: 'FAILED',
    message: 'Aviso de feriado',
    media: [],
    scheduledAt: '2026-12-01T12:00:00.000Z',
  })

  beforeEach(() => {
    service.posts.mockImplementation(() => ok([failed, postFixture()]))
  })

  it('leva para Conexão quando falta a conta', async () => {
    service.status.mockImplementation(() => ok(disconnected))
    open()
    expect(
      await screen.findByRole('link', { name: 'Ir para Conexão' })
    ).toHaveAttribute('href', '/redes-sociais')
    expect(service.posts).not.toHaveBeenCalled()
  })

  it('lista, filtra pelos cards e limpa os filtros', async () => {
    open()
    expect(await screen.findByText('Promoção de verão')).toBeInTheDocument()
    click(/Com falha/)
    expect(screen.queryByText('Promoção de verão')).not.toBeInTheDocument()
    expect(screen.getByText('1 de 2 posts')).toBeInTheDocument()
    click('Limpar filtros')
    expect(screen.getByText('Promoção de verão')).toBeInTheDocument()
  })

  it('busca, ordena e mostra o vazio da busca', async () => {
    open()
    await screen.findByText('Promoção de verão')
    const order = () =>
      screen
        .getAllByRole('link')
        .map((link) => link.getAttribute('href'))
        .filter((href) => /posts\/(post1|f1)$/.test(href ?? ''))
    expect(order()[0]).toBe('/redes-sociais/posts/post1')
    fireEvent.change(screen.getByLabelText('Ordenar por'), {
      target: { value: 'oldest' },
    })
    expect(order()[0]).toBe('/redes-sociais/posts/f1')
    fireEvent.change(screen.getByLabelText('Buscar'), {
      target: { value: 'nada disso' },
    })
    expect(screen.getByText('Nenhum post encontrado')).toBeInTheDocument()
  })

  it('abre já filtrado pelo endereço', async () => {
    open('/redes-sociais/posts?status=FAILED')
    expect(await screen.findByText('Aviso de feriado')).toBeInTheDocument()
    expect(screen.queryByText('Promoção de verão')).not.toBeInTheDocument()
  })

  it('permite tentar de novo depois de um erro', async () => {
    service.posts.mockRejectedValue(apiError('Fora do ar', 'retry', 502))
    open()
    expect(
      await screen.findByRole(
        'button',
        { name: /Tentar novamente/ },
        { timeout: 4000 }
      )
    ).toBeInTheDocument()
  })
})

describe('Calendário', () => {
  const open = () =>
    renderMetaPage(<MetaCalendarPage />, '/redes-sociais/calendario')

  it('mostra os posts do mês e abre a criação no dia escolhido', async () => {
    const today = new Date()
    const next = new Date(today.getFullYear(), today.getMonth() + 2, 10)
    service.posts.mockImplementation(() =>
      ok([postFixture({ scheduledAt: today.toISOString() })])
    )
    open()
    expect(await screen.findByText('Promoção de verão')).toBeInTheDocument()
    click('Próximo mês')
    click('Próximo mês')
    expect(screen.queryByText('Promoção de verão')).not.toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Criar post em 10 de/ })
    ).toHaveAttribute('href', `/redes-sociais/posts/novo?dia=${dayKey(next)}`)
  })
})

describe('Novo post', () => {
  const path = '/redes-sociais/posts/novo'
  const open = (query = '') =>
    renderMetaPage(<MetaComposerPage />, path, path + query)

  async function pickFromLibrary() {
    fireEvent.click(
      await screen.findByRole('button', { name: /Escolher da biblioteca/ })
    )
    fireEvent.click(await screen.findByRole('button', { name: /m1.jpg/ }))
    click('Concluir')
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    )
  }

  it('mostra a validação sem enviar', async () => {
    open()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Salvar rascunho' })
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(/Instagram/)
    expect(service.createPosts).not.toHaveBeenCalled()
  })

  it('cria um post por rede', async () => {
    service.createPosts.mockImplementation(() =>
      ok({ posts: [postFixture(), postFixture({ id: 'p2' })], failures: [] })
    )
    open()
    await pickFromLibrary()
    fireEvent.change(screen.getByLabelText('Legenda'), {
      target: { value: 'Olá' },
    })
    click('Publicar agora')
    await waitFor(() =>
      expect(service.createPosts).toHaveBeenCalledWith('company-1', {
        items: [
          { platform: 'FACEBOOK', type: 'FACEBOOK_PHOTO' },
          { platform: 'INSTAGRAM', type: 'INSTAGRAM_IMAGE' },
        ],
        message: 'Olá',
        mediaIds: ['m1'],
        publishNow: true,
      })
    )
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(
        /^\/redes-sociais\/posts$/
      )
    )
  })

  it('mantém só a rede que falhou', async () => {
    service.createPosts.mockImplementation(() =>
      ok({
        posts: [postFixture({ type: 'FACEBOOK_PHOTO' })],
        failures: [{ platform: 'INSTAGRAM', message: 'Limite atingido' }],
      })
    )
    open()
    await pickFromLibrary()
    click('Salvar rascunho')
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Facebook')
    expect(alert).toHaveTextContent('Limite atingido')
    expect(
      screen.getByRole('button', { name: /Facebook.*Lava Loja/ })
    ).toHaveAttribute('aria-pressed', 'false')
    expect(
      screen.getByRole('button', { name: /Instagram.*@lavaloja/ })
    ).toHaveAttribute('aria-pressed', 'true')
  })

  it('preenche a data vinda do calendário e preserva o texto no erro', async () => {
    service.createPosts.mockRejectedValue(apiError('Post recusado'))
    open('?dia=2099-01-05')
    await pickFromLibrary()
    expect(screen.getByLabelText('Data e horário')).toHaveValue(
      '2099-01-05T10:00'
    )
    click(/Facebook.*Lava Loja/)
    fireEvent.change(screen.getByLabelText('Legenda'), {
      target: { value: 'Texto' },
    })
    click('Agendar post')
    expect(await screen.findByText('Post recusado')).toBeInTheDocument()
    expect(screen.getByLabelText('Legenda')).toHaveValue('Texto')
  })

  it('envia um arquivo novo e recusa formato inválido', async () => {
    open()
    const input = await screen.findByLabelText('Enviar mídias')
    fireEvent.change(input, {
      target: { files: [new File(['x'], 'a.gif', { type: 'image/gif' })] },
    })
    expect(await screen.findByText(/Formato não aceito/)).toBeInTheDocument()
    const file = new File(['x'], 'nova.jpg', { type: 'image/jpeg' })
    fireEvent.change(input, { target: { files: [file] } })
    await waitFor(() =>
      expect(service.uploadMedia).toHaveBeenCalledWith('company-1', file)
    )
    expect(
      await screen.findByRole('button', { name: 'Remover nova.jpg' })
    ).toBeInTheDocument()
  })

  it('duplica um post existente', async () => {
    open('?de=post1')
    expect(await screen.findByLabelText('Legenda')).toHaveValue(
      'Promoção de verão'
    )
    expect(
      screen.getByRole('button', { name: /Facebook.*Lava Loja/ })
    ).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('Detalhe do post', () => {
  const open = () =>
    renderMetaPage(
      <MetaPostPage />,
      '/redes-sociais/posts/:postId',
      '/redes-sociais/posts/post1'
    )

  it('edita a legenda', async () => {
    service.post.mockImplementation(() =>
      ok(postFixture({ scheduledAt: '2099-01-05T12:00:00.000Z' }))
    )
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Editar' }))
    fireEvent.change(screen.getByLabelText('Legenda'), {
      target: { value: 'Nova legenda' },
    })
    click('Salvar alterações')
    await waitFor(() =>
      expect(service.updatePost).toHaveBeenCalledWith('company-1', 'post1', {
        message: 'Nova legenda',
      })
    )
  })

  it('publica depois de confirmar', async () => {
    open()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Publicar agora' })
    )
    const dialog = await screen.findByRole('alertdialog')
    expect(service.publishPost).not.toHaveBeenCalled()
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Sim, publicar' })
    )
    await waitFor(() =>
      expect(service.publishPost).toHaveBeenCalledWith('company-1', 'post1')
    )
  })

  it('exclui e volta para a lista', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Excluir' }))
    const dialog = await screen.findByRole('alertdialog')
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Sim, excluir' })
    )
    expect(await screen.findByText('outra tela')).toBeInTheDocument()
  })

  it('mostra o motivo da falha e o link do post', async () => {
    const [target] = postFixture().targets
    service.post.mockImplementation(() =>
      ok(
        postFixture({
          status: 'FAILED',
          media: [mediaFixture()],
          targets: [
            {
              ...target,
              status: 'FAILED',
              errorMessage: 'Proporção inválida',
              permalink: 'https://instagram.com/p/1',
            },
          ],
        })
      )
    )
    open()
    expect(await screen.findByText('Proporção inválida')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Ver no Instagram/ })
    ).toHaveAttribute('href', 'https://instagram.com/p/1')
    expect(screen.getByRole('link', { name: /Duplicar/ })).toHaveAttribute(
      'href',
      '/redes-sociais/posts/novo?de=post1'
    )
  })
})
