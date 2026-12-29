export type GoogleProfileTotals = {
  impressions: number
  search: number
  maps: number
  mobile: number
  desktop: number
  calls: number
  directions: number
  website: number
  messages: number
}

export type GoogleProfilePoint = {
  date: string
  impressions: number
  maps: number
  search: number
  calls: number
  directions: number
  website: number
  messages: number
}

export type GoogleProfileReportView = {
  totals: GoogleProfileTotals
  series: GoogleProfilePoint[]
}

type DatedValue = {
  date?: { year?: number; month?: number; day?: number }
  value?: string | number
}

type MetricSeries = {
  dailyMetric?: string
  timeSeries?: { datedValues?: DatedValue[] }
}

const EMPTY_TOTALS: GoogleProfileTotals = {
  impressions: 0,
  search: 0,
  maps: 0,
  mobile: 0,
  desktop: 0,
  calls: 0,
  directions: 0,
  website: 0,
  messages: 0,
}

function asNumber(value: string | number | undefined) {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function dateKey(date?: DatedValue['date']) {
  if (!date?.year || !date.month || !date.day) return ''
  const month = String(date.month).padStart(2, '0')
  const day = String(date.day).padStart(2, '0')
  return `${date.year}-${month}-${day}`
}

function dateLabel(key: string) {
  const [, month, day] = key.split('-')
  return `${day}/${month}`
}

function metricSeries(data: unknown): MetricSeries[] {
  if (!data || typeof data !== 'object') return []
  const root = data as Record<string, unknown>
  const groups = Array.isArray(root.multiDailyMetricTimeSeries)
    ? root.multiDailyMetricTimeSeries
    : []
  return groups.flatMap((group) => {
    if (!group || typeof group !== 'object') return []
    const series = (group as { dailyMetricTimeSeries?: unknown }).dailyMetricTimeSeries
    return Array.isArray(series) ? (series as MetricSeries[]) : []
  })
}

function addMetric(totals: GoogleProfileTotals, metric: string, value: number) {
  if (metric.includes('IMPRESSIONS')) totals.impressions += value
  if (metric.includes('SEARCH')) totals.search += value
  if (metric.includes('MAPS')) totals.maps += value
  if (metric.includes('MOBILE')) totals.mobile += value
  if (metric.includes('DESKTOP')) totals.desktop += value
  if (metric === 'CALL_CLICKS') totals.calls += value
  if (metric === 'BUSINESS_DIRECTION_REQUESTS') totals.directions += value
  if (metric === 'WEBSITE_CLICKS') totals.website += value
  if (metric === 'MESSAGING_CLICKS') totals.messages += value
}

export function parseGoogleProfileReport(data: unknown): GoogleProfileReportView {
  const totals = { ...EMPTY_TOTALS }
  const byDate = new Map<string, GoogleProfilePoint>()

  for (const item of metricSeries(data)) {
    const metric = item.dailyMetric ?? ''
    for (const point of item.timeSeries?.datedValues ?? []) {
      const key = dateKey(point.date)
      if (!key) continue
      const value = asNumber(point.value)
      addMetric(totals, metric, value)
      const current = byDate.get(key) ?? {
        date: dateLabel(key),
        impressions: 0,
        maps: 0,
        search: 0,
        calls: 0,
        directions: 0,
        website: 0,
        messages: 0,
      }
      if (metric.includes('IMPRESSIONS')) current.impressions += value
      if (metric.includes('MAPS')) current.maps += value
      if (metric.includes('SEARCH')) current.search += value
      if (metric === 'CALL_CLICKS') current.calls += value
      if (metric === 'BUSINESS_DIRECTION_REQUESTS') current.directions += value
      if (metric === 'WEBSITE_CLICKS') current.website += value
      if (metric === 'MESSAGING_CLICKS') current.messages += value
      byDate.set(key, current)
    }
  }

  return {
    totals,
    series: [...byDate.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([, point]) => point),
  }
}

export function starCount(starRating: string | null | undefined) {
  const map: Record<string, number> = {
    ONE: 1,
    TWO: 2,
    THREE: 3,
    FOUR: 4,
    FIVE: 5,
  }
  return starRating ? (map[starRating] ?? 0) : 0
}
