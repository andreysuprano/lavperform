import { describe, expect, it } from 'vitest'

import type { RecurringCampaign, RecurringCampaignStatus } from '@/types'

import {
  CAMPAIGN_STATUS_LABEL,
  campaignMessagesSent,
  formatCampaignPeriod,
  formatReach,
  getContactsActions,
  getContactsHeadline,
  getLiveCampaign,
  getRecentCampaigns,
  reachRatio,
} from './homeCampaigns'

type CampaignInput = {
  id?: string
  name?: string
  createdAt?: string
  status?: RecurringCampaignStatus
  active?: boolean
  startDate?: string
  endDate?: string | null
  sent?: number
}

const campaign = ({
  id = 'x',
  name = 'Campanha',
  createdAt = '2026-11-01T00:00:00Z',
  status,
  active = false,
  startDate = '2026-10-06T00:00:00.000Z',
  endDate = null,
  sent,
}: CampaignInput): RecurringCampaign =>
  ({
    id,
    name,
    createdAt,
    status,
    active,
    startDate,
    endDate,
    campaignMetric: sent == null ? [] : [{ messagesSent: sent }],
  }) as unknown as RecurringCampaign

const list = [
  campaign({ id: 'a', name: 'Criativos outubro', createdAt: '2026-10-01T12:00:00Z', status: 'COMPLETED', sent: 26 }),
  campaign({ id: 'b', name: 'Lavar cortina', createdAt: '2026-10-05T12:00:00Z', status: 'IN_PROGRESS', sent: 230 }),
  campaign({ id: 'c', name: 'Black Friday', createdAt: '2026-11-10T12:00:00Z', status: 'COMPLETED', sent: 22 }),
  campaign({ id: 'd', name: 'Sem status', createdAt: '2026-11-20T12:00:00Z', active: true, sent: undefined }),
  campaign({ id: 'e', name: 'Antiga', createdAt: '2026-09-01T12:00:00Z', status: 'COMPLETED', sent: 5 }),
]

describe('homeCampaigns', () => {
  it('soma as mensagens enviadas e aceita campanha sem métricas', () => {
    expect(campaignMessagesSent(campaign({ sent: undefined }))).toBe(0)
    expect(
      campaignMessagesSent({
        ...campaign({}),
        campaignMetric: [{ messagesSent: 20 }, { messagesSent: 10 }],
      } as RecurringCampaign),
    ).toBe(30)
    expect(
      campaignMessagesSent({ ...campaign({}), campaignMetric: undefined } as unknown as RecurringCampaign),
    ).toBe(0)
  })

  it('acha a campanha no ar pela situação, mesmo sem status', () => {
    expect(getLiveCampaign(list)?.id).toBe('d')
    expect(getLiveCampaign([campaign({ status: 'COMPLETED' })])).toBeNull()
  })

  it('lista as 4 mais recentes', () => {
    expect(getRecentCampaigns(list).map((c) => c.id)).toEqual(['d', 'c', 'b', 'a'])
  })

  it('calcula e formata o alcance', () => {
    expect(formatReach(reachRatio(230, 3534))).toBe('6,5%')
    expect(reachRatio(10, 0)).toBe(0)
  })

  it('dá nome e cor a cada situação', () => {
    expect(CAMPAIGN_STATUS_LABEL).toEqual({
      IN_PROGRESS: { label: 'Em andamento', palette: 'green' },
      COMPLETED: { label: 'Concluída', palette: 'gray' },
      PROCESSING: { label: 'Processando', palette: 'blue' },
      FAILED: { label: 'Falhou', palette: 'red' },
    })
  })

  it('mostra o período sem o ano atual', () => {
    expect(formatCampaignPeriod('2026-10-06T00:00:00.000Z', '2027-01-01T00:00:00.000Z', 2026)).toBe(
      '06/10 a 01/01/2027',
    )
    expect(formatCampaignPeriod('2026-10-06T00:00:00.000Z', null, 2026)).toBe('desde 06/10')
  })

  it('escreve a manchete dos contatos', () => {
    expect(getContactsHeadline(3534)).toMatch(/^3,5\smil contatos prontos para voltar a lavar$/)
    expect(getContactsHeadline(1)).toBe('1 contato pronto para voltar a lavar')
  })

  it('sugere criar campanha e aumentar o alcance baixo', () => {
    const actions = getContactsActions(list, 3534)
    expect(actions[0]).toEqual({
      id: 'coupon-campaign',
      emphasis: 'Criar campanha com cupom',
      text: ' para medir quem volta.',
      ctaLabel: 'Criar campanha',
      href: '/campaigns/recurring-campaigns?nova=1',
    })
    expect(actions[1]).toEqual({
      id: 'reach',
      emphasis: 'Aumentar o alcance:',
      text: ' a Black Friday chegou a 22 dos 3.534 contatos.',
      ctaLabel: 'Revisar envio',
      href: '/campaigns/recurring-campaigns',
    })
    expect(
      getContactsActions(
        [campaign({ status: 'COMPLETED', sent: 900, createdAt: '2026-11-01T00:00:00Z' })],
        3534,
      ),
    ).toHaveLength(1)
    expect(getContactsActions([], 3534)).toHaveLength(1)
  })
})
