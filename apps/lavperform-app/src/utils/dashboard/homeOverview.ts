import type { CustomerInsightSegment, CustomerInsightsPatterns, DashCustomersInsightsProps } from '@/types'
import { RFV_SEARCH_PARAM, serializeRfvParam } from '@/utils/customers/rfvSearchParam'
import { formatCurrency } from '@/utils/money'
import { orderDayLabel } from '@/utils/weekdays'

export type HomeVariant = 'base' | 'contacts' | 'empty'

export type BaseGroupKey = 'good' | 'attention' | 'at_risk' | 'hibernating' | 'lost'

export type BaseGroup = { key: BaseGroupKey; label: string; count: number; color: string }

export type HomeAction = { id: string; emphasis: string; text: string; ctaLabel: string; href: string }

const LEAD_SEGMENT = 'lead'
const NEW_CAMPAIGN_PATH = '/campaigns/recurring-campaigns'

const BASE_GROUPS: Array<{ key: BaseGroupKey; label: string; segments: string[]; color: string }> = [
  {
    key: 'good',
    label: 'Bons clientes',
    segments: ['campeao', 'fiel', 'em_potencial', 'novo', 'promissor'],
    color: 'green.600',
  },
  {
    key: 'attention',
    label: 'Precisam de atenção',
    segments: ['precisa_de_atencao', 'quase_dormente', 'nao_posso_perder'],
    color: 'blue.300',
  },
  { key: 'at_risk', label: 'Em risco', segments: ['em_risco'], color: 'orange.400' },
  { key: 'hibernating', label: 'Hibernando', segments: ['hibernando'], color: 'gray.400' },
  { key: 'lost', label: 'Perdidos', segments: ['perdido'], color: 'red.600' },
]

const countFormatter = new Intl.NumberFormat('pt-BR')
const compactFormatter = new Intl.NumberFormat('pt-BR', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

export function formatCount(n: number): string {
  return countFormatter.format(n)
}

export function formatCompactCount(n: number): string {
  return n >= 1000 ? compactFormatter.format(n) : formatCount(n)
}

function plural(n: number, singular: string, pluralForm: string): string {
  return n === 1 ? singular : pluralForm
}

export function segmentCount(segments: CustomerInsightSegment[], key: string): number {
  return segments.find((segment) => segment.segmentation === key)?.count ?? 0
}

export function getHistoryCount(segments: CustomerInsightSegment[]): number {
  return segments
    .filter((segment) => segment.segmentation !== LEAD_SEGMENT)
    .reduce((total, segment) => total + segment.count, 0)
}

export function getHomeVariant(data: DashCustomersInsightsProps): HomeVariant {
  if (getHistoryCount(data.segments) > 0) return 'base'
  if (data.summary.leads > 0) return 'contacts'
  return 'empty'
}

export function getBaseGroups(segments: CustomerInsightSegment[]): BaseGroup[] {
  return BASE_GROUPS.map(({ key, label, segments: keys, color }) => ({
    key,
    label,
    color,
    count: keys.reduce((total, segmentKey) => total + segmentCount(segments, segmentKey), 0),
  }))
}

export function getLostInsight(
  lost: number,
  history: number,
): { emphasis: string | null; text: string } | null {
  if (lost < 20) return null
  const recovered = Math.round(lost * 0.05)
  const recoveredText = plural(
    recovered,
    'já é 1 cliente lavando de novo',
    `já são ${formatCount(recovered)} clientes lavando de novo`,
  )
  return {
    emphasis: history > 0 && lost / history > 0.5 ? 'Mais da metade da base está perdida.' : null,
    text: `Trazer de volta só 5% dos ${formatCount(lost)} perdidos ${recoveredText}.`,
  }
}

export function newCampaignHref(segments: string[]): string {
  const params = new URLSearchParams({ nova: '1' })
  const rfv = serializeRfvParam(segments)
  if (rfv) params.set(RFV_SEARCH_PARAM, rfv)
  return `${NEW_CAMPAIGN_PATH}?${params.toString()}`
}

export function getBaseActions(segments: CustomerInsightSegment[], leads: number): HomeAction[] {
  const actions: HomeAction[] = []

  const keep = segmentCount(segments, 'nao_posso_perder')
  if (keep > 0) {
    actions.push({
      id: 'keep',
      emphasis: plural(
        keep,
        '1 cliente que você não pode perder',
        `${formatCount(keep)} clientes que você não pode perder`,
      ),
      text: plural(
        keep,
        ' está sumindo. Chame de volta com um cupom.',
        ' estão sumindo. Chame de volta com um cupom.',
      ),
      ctaLabel: 'Chamar de volta',
      href: newCampaignHref(['nao_posso_perder']),
    })
  }

  const almostDormant = segmentCount(segments, 'quase_dormente')
  const needsAttention = segmentCount(segments, 'precisa_de_atencao')
  const cooling = almostDormant + needsAttention
  if (cooling > 0) {
    const parts = [
      almostDormant > 0
        ? plural(almostDormant, '1 quase dormente', `${formatCount(almostDormant)} quase dormentes`)
        : null,
      needsAttention > 0 ? `${formatCount(needsAttention)} precisando de atenção` : null,
    ].filter(Boolean)
    actions.push({
      id: 'cooling',
      emphasis: plural(cooling, '1 cliente esfriando', `${formatCount(cooling)} clientes esfriando`),
      text: ` (${parts.join(' e ')}).`,
      ctaLabel: 'Enviar cupom',
      href: newCampaignHref(['quase_dormente', 'precisa_de_atencao']),
    })
  }

  const atRisk = segmentCount(segments, 'em_risco')
  if (atRisk > 0) {
    actions.push({
      id: 'at_risk',
      emphasis: plural(atRisk, '1 cliente em risco:', `${formatCount(atRisk)} clientes em risco:`),
      text: plural(
        atRisk,
        ' campanha de reconquista antes que vire perdido.',
        ' campanha de reconquista antes que virem perdidos.',
      ),
      ctaLabel: 'Criar campanha',
      href: newCampaignHref(['em_risco']),
    })
  }

  if (leads > 0) {
    actions.push({
      id: 'leads',
      emphasis: plural(leads, '1 contato nunca lavou.', `${formatCount(leads)} contatos nunca lavaram.`),
      text: ' Ofereça a primeira lavagem com desconto.',
      ctaLabel: 'Criar oferta',
      href: newCampaignHref([]),
    })
  }

  return actions
}

export function getBaseHeadline(inactive: number): string {
  return plural(
    inactive,
    '1 cliente esperando para voltar a lavar',
    `${formatCompactCount(inactive)} clientes esperando para voltar a lavar`,
  )
}

export function getBaseSubtitle(active: number, novos: number): string {
  const activeText = plural(active, '1 cliente ativo', `${formatCount(active)} clientes ativos`)
  const newText = plural(novos, '1 novo', `${formatCount(novos)} novos`)
  return `Você tem ${activeText} e ${newText}. Veja abaixo por onde começar.`
}

/** Ticket médio com o dia mais forte da base; null quando a integração não traz ticket. */
export function getTicketInsight(
  patterns: CustomerInsightsPatterns | undefined,
): { value: string; caption: string } | null {
  if (!patterns || !(patterns.averageTicket > 0)) return null
  const topDay = patterns.topOrderDays?.[0]
  return {
    value: formatCurrency(patterns.averageTicket),
    caption: topDay ? `${orderDayLabel(topDay.day)} é o dia mais forte` : 'por compra',
  }
}
