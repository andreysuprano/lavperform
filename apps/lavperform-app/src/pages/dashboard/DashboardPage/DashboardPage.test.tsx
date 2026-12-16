import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'
import type { CustomerInsightSegment, RecurringCampaign, RecurringCampaignStatus } from '@/types'

import { Home } from '.'

type InsightsState = { data: unknown; isError: boolean }
type CampaignsState = { data: unknown; isLoading: boolean; isError: boolean }

const state = vi.hoisted(() => ({
  insights: { data: undefined, isError: false } as InsightsState,
  campaigns: { data: undefined, isLoading: false, isError: false } as CampaignsState,
}))

const queries = vi.hoisted(() => ({
  useDashboardPerformance: vi.fn(() => ({ data: undefined })),
  useTodaySales: vi.fn(() => ({ data: undefined })),
  useTopBuyers: vi.fn(() => ({ data: undefined })),
  useDashboardDataFreshness: vi.fn(() => ({ data: undefined })),
  useIncentivizedSales: vi.fn(() => ({ data: undefined })),
  useDashboardCustomersInsights: vi.fn(() => state.insights),
  useCampaigns: vi.fn(() => state.campaigns),
}))

vi.mock('@/hooks/queries', () => queries)

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    selectedCompany: {
      id: 'company-1',
      name: 'Divina Lavanderia',
      avatarUrl: 'https://cdn.example/divina.png',
      showIncentivizedSales: true,
    },
    user: { userName: 'Ana Souza' },
  }),
}))

vi.mock('@/context/CustomerSummaryContext', () => ({
  useCustomerSummary: () => ({
    customersSummary: [{ segmentation: 'em_risco', label: 'Em risco', count: 374, icon: '' }],
  }),
}))

vi.mock('@/components', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/components')>()
  return {
    ...original,
    AppContentLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
  }
})

const seg = (segmentation: string, count: number): CustomerInsightSegment => ({
  segmentation,
  count,
  label: segmentation,
  icon: '',
})

const summary = {
  activeCustomers: 131,
  inactiveCustomers: 2629,
  newCustomers: 23,
  totalCustomers: 3349,
  achievableCustomers: 0,
  unattainableCustomers: 0,
  leads: 534,
}

const divinaSegments = [
  seg('campeao', 86),
  seg('fiel', 15),
  seg('em_potencial', 55),
  seg('novo', 23),
  seg('promissor', 7),
  seg('precisa_de_atencao', 28),
  seg('quase_dormente', 48),
  seg('nao_posso_perder', 70),
  seg('em_risco', 374),
  seg('hibernando', 465),
  seg('perdido', 1644),
  seg('lead', 534),
]

const patterns = {
  averageTicket: 47.9,
  topOrderDays: [
    { day: 'saturday', count: 812 },
    { day: 'friday', count: 604 },
  ],
}

const zeroSummary = {
  activeCustomers: 0,
  inactiveCustomers: 0,
  newCustomers: 0,
  totalCustomers: 0,
  achievableCustomers: 0,
  unattainableCustomers: 0,
  leads: 0,
}

const campaign = ({
  id,
  name,
  createdAt,
  status,
  active = false,
  sent,
}: {
  id: string
  name: string
  createdAt: string
  status?: RecurringCampaignStatus
  active?: boolean
  sent?: number
}): RecurringCampaign =>
  ({
    id,
    name,
    createdAt,
    status,
    active,
    startDate: '2026-10-06T00:00:00.000Z',
    endDate: null,
    campaignMetric: sent == null ? [] : [{ messagesSent: sent }],
  }) as unknown as RecurringCampaign

const essenciaCampaigns = [
  campaign({ id: 'a', name: 'Criativos outubro', createdAt: '2026-10-01T12:00:00Z', status: 'COMPLETED', sent: 26 }),
  campaign({ id: 'b', name: 'Lavar cortina', createdAt: '2026-10-05T12:00:00Z', status: 'IN_PROGRESS', sent: 230 }),
  campaign({ id: 'c', name: 'Black Friday', createdAt: '2026-11-10T12:00:00Z', status: 'COMPLETED', sent: 22 }),
  campaign({ id: 'd', name: 'Sem status', createdAt: '2026-11-20T12:00:00Z', active: true }),
  campaign({ id: 'e', name: 'Antiga', createdAt: '2026-09-01T12:00:00Z', status: 'COMPLETED', sent: 5 }),
]

function renderHome() {
  return render(
    <Provider>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Home />
      </MemoryRouter>
    </Provider>,
  )
}

describe('Início', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state.insights = { data: { summary, segments: divinaSegments, patterns }, isError: false }
    state.campaigns = { data: undefined, isLoading: false, isError: false }
  })

  afterEach(() => {
    cleanup()
  })

  it('base: logo, manchete, prioridade, números reais e ações', () => {
    renderHome()

    expect(screen.getByAltText('Divina Lavanderia')).toHaveAttribute('src', 'https://cdn.example/divina.png')
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      /2,6\smil clientes esperando para voltar a lavar/,
    )
    expect(screen.getByText('Prioridade de hoje')).toBeInTheDocument()
    expect(screen.getByText('Ticket médio')).toBeInTheDocument()
    expect(screen.getByText(/^R\$\s47,90$/)).toBeInTheDocument()
    expect(screen.getByText('Sábado é o dia mais forte')).toBeInTheDocument()
    expect(screen.queryByText('De onde vêm seus números')).not.toBeInTheDocument()
    expect(screen.queryByText('Em breve')).not.toBeInTheDocument()
    expect(screen.queryByText('Faturamento')).not.toBeInTheDocument()
    expect(screen.getByText('Como está sua base de clientes')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Chamar de volta' })).toHaveAttribute(
      'href',
      '/campaigns/recurring-campaigns?nova=1&rfv=nao_posso_perder',
    )
    expect(queries.useCampaigns).not.toHaveBeenCalled()
  })

  it('base sem Não posso perder, sem leads e sem ticket', () => {
    state.insights = {
      data: {
        patterns: { averageTicket: 0, topOrderDays: [] },
        summary: { ...summary, leads: 0 },
        segments: divinaSegments
          .filter((s) => s.segmentation !== 'lead')
          .map((s) => (s.segmentation === 'nao_posso_perder' ? { ...s, count: 0 } : s)),
      },
      isError: false,
    }
    renderHome()

    expect(screen.queryByText('Prioridade de hoje')).not.toBeInTheDocument()
    expect(screen.queryByText(/contatos nunca lavaram/)).not.toBeInTheDocument()
    expect(screen.queryByText('Ticket médio')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Chamar de volta' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Enviar cupom' })).toBeInTheDocument()
  })

  it('contatos: campanhas recentes e campanha no ar', () => {
    state.insights = {
      data: { summary: { ...zeroSummary, leads: 3534 }, segments: [seg('lead', 3534)] },
      isError: false,
    }
    state.campaigns = {
      data: { data: essenciaCampaigns, meta: { total: 5 } },
      isLoading: false,
      isError: false,
    }
    renderHome()

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(/3,5\smil contatos prontos/)
    expect(screen.getByText('Campanha no ar agora')).toBeInTheDocument()
    expect(screen.getByText('Campanhas recentes')).toBeInTheDocument()
    expect(screen.queryByText('Em breve')).not.toBeInTheDocument()
    expect(screen.queryByText('Faturamento')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Revisar envio' })).toHaveAttribute(
      'href',
      '/campaigns/recurring-campaigns',
    )
    expect(queries.useCampaigns).toHaveBeenCalledWith('company-1')
  })

  it('contatos sem campanhas: convida a criar a primeira', () => {
    state.insights = {
      data: { summary: { ...zeroSummary, leads: 3534 }, segments: [seg('lead', 3534)] },
      isError: false,
    }
    state.campaigns = {
      data: { data: [], meta: { total: 0 } },
      isLoading: false,
      isError: false,
    }
    renderHome()

    expect(screen.getByText('Nenhuma campanha ainda.')).toBeInTheDocument()
    expect(screen.queryByText('Campanha no ar agora')).not.toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Criar campanha' })[0]).toHaveAttribute(
      'href',
      '/campaigns/recurring-campaigns?nova=1',
    )
  })

  it('contatos com campanhas carregando não diz que não há campanhas', () => {
    state.insights = {
      data: { summary: { ...zeroSummary, leads: 3534 }, segments: [seg('lead', 3534)] },
      isError: false,
    }
    state.campaigns = { data: undefined, isLoading: true, isError: false }
    renderHome()

    expect(screen.queryByText('Nenhuma campanha ainda.')).not.toBeInTheDocument()
    expect(screen.queryByText('nenhuma campanha no ar')).not.toBeInTheDocument()
    expect(screen.getAllByText('carregando')).toHaveLength(2)
  })

  it('contatos com erro nas campanhas avisa em vez de dizer que não há', () => {
    state.insights = {
      data: { summary: { ...zeroSummary, leads: 3534 }, segments: [seg('lead', 3534)] },
      isError: false,
    }
    state.campaigns = { data: undefined, isLoading: false, isError: true }
    renderHome()

    expect(screen.getByText('Não foi possível carregar as campanhas agora.')).toBeInTheDocument()
    expect(screen.queryByText('Nenhuma campanha ainda.')).not.toBeInTheDocument()
    expect(screen.queryByText('nenhuma campanha no ar')).not.toBeInTheDocument()
    expect(screen.queryByText('carregando')).not.toBeInTheDocument()
    expect(screen.getAllByText('não foi possível carregar')).toHaveLength(2)
  })

  it('vazia: leva para Integrações', () => {
    state.insights = { data: { summary: zeroSummary, segments: [] }, isError: false }
    renderHome()

    expect(screen.getByText('Sua base ainda está vazia')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Conectar sistema' })).toHaveAttribute('href', '/integrations')
    expect(screen.queryByText('Em breve')).not.toBeInTheDocument()
  })

  it('erro sem dado mostra mensagem; com dado mantém a tela', () => {
    state.insights = { data: undefined, isError: true }
    renderHome()
    expect(screen.getByText('Não foi possível carregar sua base agora.')).toBeInTheDocument()

    cleanup()
    state.insights = { data: { summary, segments: divinaSegments }, isError: true }
    renderHome()
    expect(screen.queryByText('Não foi possível carregar sua base agora.')).not.toBeInTheDocument()
    expect(screen.getByText('Como está sua base de clientes')).toBeInTheDocument()
  })

  it('não busca dados em tempo real', () => {
    renderHome()

    expect(queries.useDashboardPerformance).not.toHaveBeenCalled()
    expect(queries.useTodaySales).not.toHaveBeenCalled()
    expect(queries.useTopBuyers).not.toHaveBeenCalled()
    expect(queries.useDashboardDataFreshness).not.toHaveBeenCalled()
    expect(queries.useIncentivizedSales).not.toHaveBeenCalled()
  })
})
