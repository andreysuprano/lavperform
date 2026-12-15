import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'
import { MENU_ITEMS, visibleMenuItems } from '@/utils/constants/appMenuLinks'

import { MorePage } from './MorePage'

vi.mock('./useShellMode', () => ({
  useShellMode: () => 'phone',
}))

vi.mock('./useAppMenuItems', () => ({
  useAppMenuItems: () => visibleMenuItems(MENU_ITEMS),
}))

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { companyName: 'Lavanderia Teste' },
    companies: [],
    signOut: vi.fn(),
  }),
}))

function renderMore(path: string) {
  return render(
    <Provider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            element={<MorePage />}
            path="/mais"
          />
          <Route
            element={<MorePage />}
            path="/mais/secao"
          />
        </Routes>
      </MemoryRouter>
    </Provider>
  )
}

describe('MorePage no celular', () => {
  afterEach(() => {
    cleanup()
  })

  it('leva às seções de Clientes', () => {
    renderMore('/mais')

    expect(screen.getByRole('link', { name: /Clientes/ })).toHaveAttribute(
      'href',
      '/mais/secao?item=%2Fcustomers'
    )
  })

  it('mostra Relatórios dentro de Clientes', () => {
    renderMore('/mais/secao?item=%2Fcustomers')

    expect(screen.getByRole('link', { name: /Relatórios/ })).toHaveAttribute(
      'href',
      '/customers/reports'
    )
  })
})
