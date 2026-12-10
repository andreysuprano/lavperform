import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { Provider } from '@/components'

import { ExtensionInstallSection } from './ExtensionInstallSection'

describe('extensão na tela de integrações', () => {
  afterEach(() => {
    cleanup()
  })

  it('mostra o download, a instalação no Chrome e o login', () => {
    render(
      <Provider>
        <ExtensionInstallSection />
      </Provider>
    )

    expect(
      screen.getByRole('heading', { name: 'Extensão Lavperform' })
    ).toBeTruthy()
    const download = screen.getByRole('link', { name: 'Baixar extensão (.zip)' })
    expect(download.getAttribute('href')).toBe('/downloads/lavperform-extensao.zip')
    expect(screen.getByText(/Modo do desenvolvedor/)).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Entrar na extensão' })).toBeTruthy()
    expect(screen.getByText(/mesmo e-mail e a mesma senha/)).toBeTruthy()
    expect(screen.getByText(/Escolha a loja/)).toBeTruthy()
    expect(screen.queryByText(/Redes sociais e Google/)).toBeNull()
    expect(screen.queryByText(/Meta/)).toBeNull()
    expect(screen.queryByText(/Google Meu Negócio/)).toBeNull()
  })
})
