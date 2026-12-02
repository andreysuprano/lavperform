import type { DashDataFreshnessProps } from '@/types'

/**
 * `dd/MM às HH:mm`, ou `dd/MM/yyyy às HH:mm` quando não é o ano corrente.
 * Sem `timeZone`, usa o fuso do navegador.
 */
export function formatDataFreshnessDate(
  iso: string,
  now: Date = new Date(),
  timeZone?: string
): string {
  const formatter = new Intl.DateTimeFormat('pt-BR', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  const parts = (date: Date) =>
    Object.fromEntries(
      formatter.formatToParts(date).map((part) => [part.type, part.value])
    )

  const date = parts(new Date(iso))
  const currentYear = parts(now).year
  const day =
    date.year === currentYear
      ? `${date.day}/${date.month}`
      : `${date.day}/${date.month}/${date.year}`

  return `${day} às ${date.hour}:${date.minute}`
}

/** Texto do selo da home; `null` quando o selo não deve aparecer. */
export function getDataFreshnessLabel(
  data: DashDataFreshnessProps | undefined,
  now: Date = new Date(),
  timeZone?: string
): string | null {
  if (!data) return null

  if (data.lastReceivedAt) {
    const when = formatDataFreshnessDate(data.lastReceivedAt, now, timeZone)
    return data.lastSourceName
      ? `Dados atualizados em ${when} · ${data.lastSourceName}`
      : `Dados atualizados em ${when}`
  }

  if (data.connectedSources.length > 0) {
    return `Aguardando os primeiros dados · ${data.connectedSources.join(', ')}`
  }

  return null
}
