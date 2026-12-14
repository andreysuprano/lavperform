import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { Provider } from '@/components'

import { ExtensionInstallSection } from './ExtensionInstallSection'

describe('extensão na tela de integrações', () => {
  afterEach(() => {
    cleanup()
  })

  it('mostra o card compacto com o download', () => {
    render(
      <Provider>
        <ExtensionInstallSection />
      </Provider>
    )

    expect(
      screen.getByRole('heading', { name: 'Extensão Lavperform' })
    ).toBeTruthy()
    const download = screen.getByRole('link', { name: 'Baixar extensão (.zip)' })
    expect(download.getAttribute('href')).toBe(
      'https://app.lavperform.cloud/downloads/lavperform-extensao.zip'
    )
    expect(screen.queryByText(/Modo do desenvolvedor/)).toBeNull()
    expect(screen.queryByText(/Redes sociais e Google/)).toBeNull()
    expect(screen.queryByText(/Meta/)).toBeNull()
    expect(screen.queryByText(/Google Meu Negócio/)).toBeNull()
  })

  it('abre o passo a passo de instalação e login', async () => {
    render(
      <Provider>
        <ExtensionInstallSection />
      </Provider>
    )

    fireEvent.click(screen.getByRole('button', { name: 'Ver passo a passo' }))

    expect(
      (await screen.findAllByText(/Modo do desenvolvedor/)).length
    ).toBeGreaterThan(0)
    expect(
      screen.getByRole('heading', { name: 'Como instalar no Google Chrome' })
    ).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Entrar na extensão' })).toBeTruthy()
    expect(screen.getByText(/mesmo e-mail e a mesma senha/)).toBeTruthy()
    expect(screen.getByText(/Escolha a loja/)).toBeTruthy()
    expect(
      screen.getByRole('img', {
        name: 'Chave Modo do desenvolvedor no canto superior direito',
      })
    ).toBeTruthy()
    expect(
      screen.getByRole('img', {
        name: 'Opção Fixar na barra de ferramentas ligada',
      })
    ).toBeTruthy()
  })
})
