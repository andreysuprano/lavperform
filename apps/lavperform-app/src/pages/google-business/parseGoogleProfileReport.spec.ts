import { describe, expect, it } from 'vitest'

import { parseGoogleProfileReport } from './parseGoogleProfileReport'

const sample = {
  multiDailyMetricTimeSeries: [
    {
      dailyMetricTimeSeries: [
        {
          dailyMetric: 'BUSINESS_IMPRESSIONS_MOBILE_MAPS',
          timeSeries: {
            datedValues: [
              { date: { year: 2026, month: 11, day: 29 }, value: '1' },
              { date: { year: 2026, month: 11, day: 30 }, value: '2' },
            ],
          },
        },
        {
          dailyMetric: 'BUSINESS_IMPRESSIONS_DESKTOP_SEARCH',
          timeSeries: {
            datedValues: [
              { date: { year: 2026, month: 11, day: 29 }, value: '3' },
              { date: { year: 2026, month: 11, day: 30 }, value: '4' },
            ],
          },
        },
        {
          dailyMetric: 'CALL_CLICKS',
          timeSeries: {
            datedValues: [
              { date: { year: 2026, month: 11, day: 29 }, value: '1' },
              { date: { year: 2026, month: 11, day: 30 } },
            ],
          },
        },
        {
          dailyMetric: 'BUSINESS_DIRECTION_REQUESTS',
          timeSeries: {
            datedValues: [
              { date: { year: 2026, month: 11, day: 29 }, value: '5' },
            ],
          },
        },
        {
          dailyMetric: 'WEBSITE_CLICKS',
          timeSeries: {
            datedValues: [
              { date: { year: 2026, month: 11, day: 30 }, value: '7' },
            ],
          },
        },
        {
          dailyMetric: 'MESSAGING_CLICKS',
          timeSeries: {
            datedValues: [
              { date: { year: 2026, month: 11, day: 30 }, value: '2' },
            ],
          },
        },
      ],
    },
  ],
}

describe('parseGoogleProfileReport', () => {
  it('soma as métricas e monta a série diária em português', () => {
    const parsed = parseGoogleProfileReport(sample)

    expect(parsed.totals.impressions).toBe(10)
    expect(parsed.totals.maps).toBe(3)
    expect(parsed.totals.search).toBe(7)
    expect(parsed.totals.calls).toBe(1)
    expect(parsed.totals.directions).toBe(5)
    expect(parsed.totals.website).toBe(7)
    expect(parsed.totals.messages).toBe(2)
    expect(parsed.series).toEqual([
      {
        date: '29/11',
        impressions: 4,
        maps: 1,
        search: 3,
        calls: 1,
        directions: 5,
        website: 0,
        messages: 0,
      },
      {
        date: '30/11',
        impressions: 6,
        maps: 2,
        search: 4,
        calls: 0,
        directions: 0,
        website: 7,
        messages: 2,
      },
    ])
  })
})
