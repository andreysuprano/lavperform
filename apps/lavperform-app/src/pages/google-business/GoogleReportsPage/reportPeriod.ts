import type {
  DateRangePreset,
  DateRangeValue,
} from '@/components/forms/DateRangeFilter'
import {
  addMonths,
  diffInDays,
  fromYMD,
  MONTHS_PT,
  toBR,
  toYMD,
} from '@/components/forms/DateRangeFilter/utils'

export const REPORT_PRESETS: DateRangePreset[] = [7, 14, 30, 90]

export const DEFAULT_REPORT_PERIOD: DateRangeValue = {
  kind: 'preset',
  days: 30,
}

/** O Google guarda cerca de 18 meses de métricas do perfil. */
export const REPORT_MAX_RANGE_DAYS = 540

/**
 * Converte o período escolhido nas datas enviadas ao Google.
 * Os atalhos terminam ontem, porque o dia corrente ainda não tem dados.
 */
export function reportDates(period: DateRangeValue, now = new Date()) {
  if (period.kind === 'custom') {
    return { startDate: period.startDate, endDate: period.endDate }
  }
  const daysAgo = (days: number) =>
    toYMD(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days))
  return { startDate: daysAgo(period.days), endDate: daysAgo(1) }
}

export function reportDatesLabel(startDate: string, endDate: string) {
  const start = fromYMD(startDate)
  const end = fromYMD(endDate)
  if (!start || !end) return ''
  return startDate === endDate ? toBR(start) : `${toBR(start)} a ${toBR(end)}`
}

function monthLabel(month: string) {
  const [year, index] = month.split('-').map(Number)
  return `${MONTHS_PT[index - 1]} de ${year}`
}

/**
 * As palavras buscadas são mensais. Entram os meses com pelo menos 7 dias
 * dentro do período, para que um ou dois dias soltos não somem um mês
 * inteiro. Em períodos curtos, vale o mês com mais dias.
 */
export function reportMonths(
  startDate: string,
  endDate: string,
  now = new Date()
) {
  const start = fromYMD(startDate) ?? new Date()
  const end = fromYMD(endDate) ?? start
  const covered: Array<{ month: string; days: number }> = []
  for (let m = addMonths(start, 0); m <= end; m = addMonths(m, 1)) {
    const last = new Date(m.getFullYear(), m.getMonth() + 1, 0)
    const from = m < start ? start : m
    const to = last > end ? end : last
    covered.push({
      month: toYMD(m).slice(0, 7),
      days: diffInDays(from, to) + 1,
    })
  }
  let months = covered.filter((item) => item.days >= 7)
  if (months.length === 0) {
    months = [covered.reduce((best, item) => (item.days >= best.days ? item : best))]
  }
  // O Google só publica as buscas depois que o mês termina.
  const latest = toYMD(addMonths(now, -1)).slice(0, 7)
  const clamp = (month: string) => (month > latest ? latest : month)
  const startMonth = clamp(months[0].month)
  const endMonth = clamp(months[months.length - 1].month)
  return { startMonth, endMonth, label: reportMonthsLabel(startMonth, endMonth) }
}

export function reportMonthsLabel(startMonth: string, endMonth: string) {
  if (startMonth === endMonth) return monthLabel(endMonth)
  if (startMonth.slice(0, 4) === endMonth.slice(0, 4)) {
    return `${MONTHS_PT[Number(startMonth.slice(5)) - 1]} a ${monthLabel(endMonth)}`
  }
  return `${monthLabel(startMonth)} a ${monthLabel(endMonth)}`
}
