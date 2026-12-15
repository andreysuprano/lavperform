import { cleanup, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { LuCamera, LuReceipt, LuUsers } from 'react-icons/lu'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'

import { Provider } from '@/components'
import type { HomeAction } from '@/utils/dashboard/homeOverview'

import { HomeDataSources, HomeHero, HomeKpiRow, HomeNextActions } from '.'

function renderWithShell(ui: ReactNode) {
  return render(
    <Provider>
      <MemoryRouter>{ui}</MemoryRouter>
    </Provider>,
  )
}

describe('peças da Início', () => {
  afterEach(() => {
    cleanup()
  })

  it('topo mostra o cartão ao lado só quando vem', () => {
    renderWithShell(
      <HomeHero
        aside={{
          label: 'Prioridade de hoje',
          value: '70',
          caption: 'clientes que você não pode perder estão sumindo',
        }}
        eyebrow="DIVINA LAVANDERIA"
        subtitle="Você tem 131 clientes ativos e 23 novos."
        title="2,6 mil clientes esperando para voltar a lavar"
      />,
    )

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      '2,6 mil clientes esperando para voltar a lavar',
    )
    expect(screen.getByText('DIVINA LAVANDERIA')).toBeInTheDocument()
    expect(screen.getByText('Prioridade de hoje')).toBeInTheDocument()
    expect(screen.getByText('70')).toBeInTheDocument()

    cleanup()
    renderWithShell(
      <HomeHero
        eyebrow="DIVINA LAVANDERIA"
        subtitle="Linha"
        title="Manchete"
      />,
    )
    expect(screen.queryByText('Prioridade de hoje')).not.toBeInTheDocument()
  })

  it('fonte em breve não tem botão', () => {
    renderWithShell(
      <HomeDataSources
        items={[
          {
            id: 'photo',
            icon: LuCamera,
            title: 'Foto do fechamento',
            status: 'soon',
            description: 'Vai mostrar o faturamento e os ciclos de cada dia.',
          },
        ]}
      />,
    )

    expect(screen.getByText('De onde vêm seus números')).toBeInTheDocument()
    expect(screen.getByText('Em breve')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()

    cleanup()
    renderWithShell(
      <HomeDataSources
        items={[
          {
            id: 'base',
            icon: LuUsers,
            title: 'Base de clientes',
            status: 'off',
            description: 'Conecte o sistema da sua lavanderia.',
            action: { label: 'Conectar', href: '/integrations' },
          },
        ]}
      />,
    )
    expect(screen.getByText('Não conectada')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Conectar' })).toHaveAttribute('href', '/integrations')
  })

  it('cards mostram valor e legenda', () => {
    renderWithShell(
      <HomeKpiRow
        items={[
          {
            id: 'reach',
            label: 'Alcance da campanha no ar',
            value: '6,5%',
            caption: '230 de 3.534',
            icon: LuUsers,
            badge: 'Baixo',
          },
          {
            id: 'revenue',
            label: 'Faturamento',
            value: 'Em breve',
            caption: 'com a foto do fechamento',
            icon: LuReceipt,
            muted: true,
          },
        ]}
      />,
    )

    expect(screen.getByText('Faturamento')).toBeInTheDocument()
    expect(screen.getByText('Em breve')).toBeInTheDocument()
    expect(screen.getByText('com a foto do fechamento')).toBeInTheDocument()
    expect(screen.getByText('6,5%')).toBeInTheDocument()
    expect(screen.getByText('Baixo')).toBeInTheDocument()
  })

  it('ações levam para o link e a primeira é a principal', () => {
    const actions: HomeAction[] = [
      {
        id: 'keep',
        emphasis: '70 clientes que você não pode perder',
        text: ' estão sumindo. Chame de volta com um cupom.',
        ctaLabel: 'Chamar de volta',
        href: '/campaigns/recurring-campaigns?nova=1&rfv=nao_posso_perder',
      },
      {
        id: 'cooling',
        emphasis: '76 clientes esfriando',
        text: ' (48 quase dormentes e 28 precisando de atenção).',
        ctaLabel: 'Enviar cupom',
        href: '/campaigns/recurring-campaigns?nova=1&rfv=quase_dormente%2Cprecisa_de_atencao',
      },
    ]
    renderWithShell(
      <HomeNextActions
        actions={actions}
        subtitle="Ações a partir da sua base de clientes."
      />,
    )

    expect(screen.getByText('O que fazer agora')).toBeInTheDocument()
    expect(screen.getByText('76 clientes esfriando')).toBeInTheDocument()
    const links = screen.getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual(actions.map((a) => a.href))
    expect(within(links[0]).getByText('Chamar de volta')).toBeInTheDocument()

    cleanup()
    renderWithShell(
      <HomeNextActions
        actions={[]}
        subtitle="Nada"
      />,
    )
    expect(screen.queryByText('O que fazer agora')).not.toBeInTheDocument()
  })
})
