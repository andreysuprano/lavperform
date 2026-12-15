import {
  resolveCampaignStatus,
  sortCampaignsByCreatedAtDesc,
} from '@/components/features/campaigns/recurring-campaign/RecurringCampaignList/recurringCampaignList.utils'
import type { RecurringCampaign, RecurringCampaignStatus } from '@/types'
import { formatCampaignCalendarDateBr } from '@/utils/date'

import { formatCompactCount, formatCount, type HomeAction, newCampaignHref } from './homeOverview'

/** Abaixo disso o alcance de uma campanha é considerado baixo. */
export const LOW_REACH = 0.1

const CAMPAIGNS_PATH = '/campaigns/recurring-campaigns'

export const CAMPAIGN_STATUS_LABEL: Record<
  RecurringCampaignStatus,
  { label: string; palette: 'green' | 'gray' | 'blue' | 'red' }
> = {
  IN_PROGRESS: { label: 'Em andamento', palette: 'green' },
  COMPLETED: { label: 'Concluída', palette: 'gray' },
  PROCESSING: { label: 'Processando', palette: 'blue' },
  FAILED: { label: 'Falhou', palette: 'red' },
}

const reachFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'percent',
  maximumFractionDigits: 1,
})

export function campaignMessagesSent(c: RecurringCampaign): number {
  return (c.campaignMetric ?? []).reduce((total, metric) => total + (metric.messagesSent ?? 0), 0)
}

export function getLiveCampaign(campaigns: RecurringCampaign[]): RecurringCampaign | null {
  return (
    sortCampaignsByCreatedAtDesc(campaigns).find(
      (campaign) => resolveCampaignStatus(campaign) === 'IN_PROGRESS',
    ) ?? null
  )
}

export function getRecentCampaigns(campaigns: RecurringCampaign[], limit = 4): RecurringCampaign[] {
  return sortCampaignsByCreatedAtDesc(campaigns).slice(0, limit)
}

export function reachRatio(sent: number, base: number): number {
  return base > 0 ? sent / base : 0
}

export function formatReach(ratio: number): string {
  return reachFormatter.format(ratio)
}

function formatPeriodDate(date: string, currentYear: number): string {
  const formatted = formatCampaignCalendarDateBr(date)
  const yearSuffix = `/${currentYear}`
  return formatted.endsWith(yearSuffix) ? formatted.slice(0, -yearSuffix.length) : formatted
}

export function formatCampaignPeriod(start: string, end: string | null, currentYear: number): string {
  const startText = formatPeriodDate(start, currentYear)
  if (!end) return `desde ${startText}`
  return `${startText} a ${formatPeriodDate(end, currentYear)}`
}

export function getContactsHeadline(contacts: number): string {
  return contacts === 1
    ? '1 contato pronto para voltar a lavar'
    : `${formatCompactCount(contacts)} contatos prontos para voltar a lavar`
}

export function getContactsActions(campaigns: RecurringCampaign[], contacts: number): HomeAction[] {
  const actions: HomeAction[] = [
    {
      id: 'coupon-campaign',
      emphasis: 'Criar campanha com cupom',
      text: ' para medir quem volta.',
      ctaLabel: 'Criar campanha',
      href: newCampaignHref([]),
    },
  ]

  const lastCompleted = sortCampaignsByCreatedAtDesc(campaigns).find(
    (campaign) => resolveCampaignStatus(campaign) === 'COMPLETED',
  )
  if (lastCompleted && contacts > 0) {
    const sent = campaignMessagesSent(lastCompleted)
    if (reachRatio(sent, contacts) < LOW_REACH) {
      actions.push({
        id: 'reach',
        emphasis: 'Aumentar o alcance:',
        text: ` a ${lastCompleted.name} chegou a ${formatCount(sent)} dos ${formatCount(contacts)} contatos.`,
        ctaLabel: 'Revisar envio',
        href: CAMPAIGNS_PATH,
      })
    }
  }

  return actions
}
