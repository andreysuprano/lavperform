import { describe, expect, it } from 'vitest'

import type { CustomerInsightSegment, DashCustomersInsightsProps } from '@/types'

import {
  formatCompactCount,
  formatCount,
  getBaseActions,
  getBaseGroups,
  getBaseHeadline,
  getBaseSubtitle,
  getHistoryCount,
  getHomeVariant,
  getLostInsight,
  getTicketInsight,
  newCampaignHref,
} from './homeOverview'

const seg = (segmentation: string, count: number): CustomerInsightSegment => ({
  segmentation,
  count,
  label: segmentation,
  icon: '',
})

const divina: CustomerInsightSegment[] = [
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

const insights = {
  summary: {
    activeCustomers: 131,
    inactiveCustomers: 2629,
    newCustomers: 23,
    totalCustomers: 3349,
    achievableCustomers: 0,
    unattainableCustomers: 0,
    leads: 534,
  },
  segments: divina,
} as unknown as DashCustomersInsightsProps

describe('homeOverview', () => {
  it('soma o histórico sem contar contatos sem compra', () => {
    expect(getHistoryCount(divina)).toBe(2815)
  })

  it('agrupa a base por momento de compra', () => {
    expect(getBaseGroups(divina).map((g) => [g.key, g.count])).toEqual([
      ['good', 186],
      ['attention', 146],
      ['at_risk', 374],
      ['hibernating', 465],
      ['lost', 1644],
    ])
  })

  it('escolhe a versão da Início', () => {
    expect(getHomeVariant({ ...insights, segments: divina })).toBe('base')
    expect(
      getHomeVariant({
        ...insights,
        segments: [seg('lead', 3534)],
        summary: { ...insights.summary, leads: 3534 },
      }),
    ).toBe('contacts')
    expect(
      getHomeVariant({
        ...insights,
        segments: [seg('lead', 0)],
        summary: { ...insights.summary, leads: 0 },
      }),
    ).toBe('empty')
  })

  it('formata números inteiros e compactos', () => {
    expect(formatCount(1644)).toBe('1.644')
    expect(formatCompactCount(665)).toBe('665')
    expect(formatCompactCount(2629)).toMatch(/^2,6\smil$/)
  })

  it('fala dos perdidos só quando há 20 ou mais', () => {
    expect(getLostInsight(1644, 2815)).toEqual({
      emphasis: 'Mais da metade da base está perdida.',
      text: 'Trazer de volta só 5% dos 1.644 perdidos já são 82 clientes lavando de novo.',
    })
    expect(getLostInsight(100, 2815)?.emphasis).toBeNull()
    expect(getLostInsight(19, 2815)).toBeNull()
    expect(getLostInsight(20, 2815)?.text).toBe(
      'Trazer de volta só 5% dos 20 perdidos já é 1 cliente lavando de novo.',
    )
  })

  it('monta o link da nova campanha', () => {
    expect(newCampaignHref([])).toBe('/campaigns/recurring-campaigns?nova=1')
    expect(newCampaignHref(['em_risco'])).toBe('/campaigns/recurring-campaigns?nova=1&rfv=em_risco')
    expect(newCampaignHref(['quase_dormente', 'precisa_de_atencao'])).toBe(
      '/campaigns/recurring-campaigns?nova=1&rfv=quase_dormente%2Cprecisa_de_atencao',
    )
  })

  it('lista as ações com número, na ordem', () => {
    const actions = getBaseActions(divina, 534)
    expect(actions.map((a) => a.id)).toEqual(['keep', 'cooling', 'at_risk', 'leads'])
    expect(actions[0]).toEqual({
      id: 'keep',
      emphasis: '70 clientes que você não pode perder',
      text: ' estão sumindo. Chame de volta com um cupom.',
      ctaLabel: 'Chamar de volta',
      href: '/campaigns/recurring-campaigns?nova=1&rfv=nao_posso_perder',
    })
    expect(actions[1].emphasis + actions[1].text).toBe(
      '76 clientes esfriando (48 quase dormentes e 28 precisando de atenção).',
    )
    expect(actions[2].emphasis + actions[2].text).toBe(
      '374 clientes em risco: campanha de reconquista antes que virem perdidos.',
    )
    expect(actions[3]).toEqual({
      id: 'leads',
      emphasis: '534 contatos nunca lavaram.',
      text: ' Ofereça a primeira lavagem com desconto.',
      ctaLabel: 'Criar oferta',
      href: '/campaigns/recurring-campaigns?nova=1',
    })
  })

  it('trata o singular nas ações', () => {
    expect(getBaseActions([seg('nao_posso_perder', 1)], 0)).toEqual([
      expect.objectContaining({
        emphasis: '1 cliente que você não pode perder',
        text: ' está sumindo. Chame de volta com um cupom.',
      }),
    ])
    expect(getBaseActions([seg('quase_dormente', 1)], 0)[0].emphasis + getBaseActions([seg('quase_dormente', 1)], 0)[0].text).toBe(
      '1 cliente esfriando (1 quase dormente).',
    )
    expect(getBaseActions([seg('em_risco', 1)], 1).map((a) => a.emphasis + a.text)).toEqual([
      '1 cliente em risco: campanha de reconquista antes que vire perdido.',
      '1 contato nunca lavou. Ofereça a primeira lavagem com desconto.',
    ])
  })

  it('omite partes e ações sem número', () => {
    expect(getBaseActions([seg('quase_dormente', 0), seg('precisa_de_atencao', 5)], 0)[0].text).toBe(
      ' (5 precisando de atenção).',
    )
    expect(getBaseActions([seg('campeao', 3)], 0)).toEqual([])
  })

  it('escreve a manchete e a linha de apoio', () => {
    expect(getBaseHeadline(2629)).toMatch(/^2,6\smil clientes esperando para voltar a lavar$/)
    expect(getBaseHeadline(1)).toBe('1 cliente esperando para voltar a lavar')
    expect(getBaseSubtitle(665, 557)).toBe(
      'Você tem 665 clientes ativos e 557 novos. Veja abaixo por onde começar.',
    )
    expect(getBaseSubtitle(1, 1)).toBe('Você tem 1 cliente ativo e 1 novo. Veja abaixo por onde começar.')
  })

  it('ticket médio vem com o dia mais forte, e some sem ticket', () => {
    const ticket = getTicketInsight({
      averageTicket: 47.9,
      topOrderDays: [
        { day: 'saturday', count: 812 },
        { day: 'friday', count: 604 },
      ],
    })
    expect(ticket?.value).toMatch(/^R\$\s47,90$/)
    expect(ticket?.caption).toBe('Sábado é o dia mais forte')

    expect(getTicketInsight({ averageTicket: 47.9, topOrderDays: [] })?.caption).toBe('por compra')
    expect(getTicketInsight({ averageTicket: 0, topOrderDays: [{ day: 'friday', count: 3 }] })).toBeNull()
    expect(getTicketInsight(undefined)).toBeNull()
  })
})
