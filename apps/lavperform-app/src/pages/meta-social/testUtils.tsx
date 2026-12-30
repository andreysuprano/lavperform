import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { vi } from 'vitest'

import { Provider } from '@/components'
import { metaSocialService } from '@/services/metaSocial.service'

import { mediaFixture, postFixture, statusFixture } from './fixtures'

export const ok = <T,>(data: T) => Promise.resolve({ data } as never)

const METHODS = [
  'availability',
  'status',
  'startOauth',
  'disconnect',
  'saveSelection',
  'media',
  'uploadMedia',
  'posts',
  'post',
  'createPosts',
  'updatePost',
  'publishPost',
  'cancelPost',
  'deletePost',
]

/** Serviço simulado para os testes das telas. */
export function mockMetaSocialService() {
  const service = vi.mocked(metaSocialService)
  const methods = service as unknown as Record<string, unknown>
  for (const name of METHODS) methods[name] = vi.fn()
  service.availability.mockImplementation(() => ok({ available: true }))
  service.status.mockImplementation(() => ok(statusFixture()))
  service.startOauth.mockImplementation(() => ok({ url: '#oauth' }))
  service.disconnect.mockImplementation(() => ok({ ok: true }))
  service.saveSelection.mockImplementation(() => ok(statusFixture().selection))
  service.media.mockImplementation(() => ok([mediaFixture()]))
  service.uploadMedia.mockImplementation(() =>
    ok(mediaFixture({ id: 'm9', originalName: 'nova.jpg' }))
  )
  service.posts.mockImplementation(() => ok([postFixture()]))
  service.post.mockImplementation(() => ok(postFixture()))
  service.createPosts.mockImplementation(() =>
    ok({ posts: [postFixture()], failures: [] })
  )
  service.updatePost.mockImplementation(() => ok(postFixture()))
  service.publishPost.mockImplementation(() =>
    ok(postFixture({ status: 'PUBLISHING' }))
  )
  service.cancelPost.mockImplementation(() =>
    ok(postFixture({ status: 'CANCELLED' }))
  )
  service.deletePost.mockImplementation(() => ok({ ok: true }))
  return service
}

function Location() {
  const location = useLocation()
  return (
    <output data-testid="location">
      {location.pathname + location.search}
    </output>
  )
}

export function renderMetaPage(element: ReactNode, path: string, url = path) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <Provider>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[url]}>
          <Routes>
            <Route
              element={element}
              path={path}
            />
            <Route
              element={<p>outra tela</p>}
              path="*"
            />
          </Routes>
          <Location />
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>
  )
}
