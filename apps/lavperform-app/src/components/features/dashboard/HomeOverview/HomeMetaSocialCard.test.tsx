import { cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { postFixture, statusFixture } from '@/pages/meta-social/fixtures'
import {
  mockMetaSocialService,
  ok,
  renderMetaPage,
} from '@/pages/meta-social/testUtils'

import { HomeMetaSocialCard } from './HomeMetaSocialCard'

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ selectedCompany: { id: 'company-1' } }),
}))

vi.mock('@/services/metaSocial.service', () => ({
  metaSocialService: {},
}))

let service: ReturnType<typeof mockMetaSocialService>
const open = () => renderMetaPage(<HomeMetaSocialCard />, '/dashboard')

beforeEach(() => {
  service = mockMetaSocialService()
})
afterEach(cleanup)

describe('HomeMetaSocialCard', () => {
  it('fica oculto sem o serviço configurado', async () => {
    service.availability.mockImplementation(() => ok({ available: false }))
    open()
    await vi.waitFor(() => expect(service.availability).toHaveBeenCalled())
    expect(service.status).not.toHaveBeenCalled()
    expect(screen.queryByText(/Redes Sociais/)).not.toBeInTheDocument()
  })

  it('convida para conectar', async () => {
    service.status.mockImplementation(() =>
      ok(statusFixture({ connected: false, connections: [], selection: null }))
    )
    open()
    expect(
      await screen.findByRole('link', { name: 'Conectar redes sociais' })
    ).toHaveAttribute('href', '/redes-sociais')
  })

  it('mostra os números e os próximos agendamentos', async () => {
    service.posts.mockImplementation(() =>
      ok([
        postFixture(),
        postFixture({ id: 'x', status: 'FAILED', message: 'Falhou' }),
      ])
    )
    open()
    expect(await screen.findByText('Promoção de verão')).toBeInTheDocument()
    expect(screen.queryByText('Falhou')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Com falha/ })).toHaveAttribute(
      'href',
      '/redes-sociais/posts?status=FAILED'
    )
  })
})
