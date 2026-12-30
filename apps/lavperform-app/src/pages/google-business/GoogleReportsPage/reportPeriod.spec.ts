import { describe, expect, it } from 'vitest'

import { reportDates, reportMonths } from './reportPeriod'

describe('reportDates', () => {
  it('termina os atalhos ontem e atravessa a virada do ano', () => {
    expect(
      reportDates({ kind: 'preset', days: 7 }, new Date(2027, 0, 3, 23))
    ).toEqual({ startDate: '2026-12-27', endDate: '2027-01-02' })
  })
})

describe('reportMonths', () => {
  it('ignora um mês com poucos dias no período', () => {
    expect(reportMonths('2026-11-30', '2026-12-29')).toEqual({
      startMonth: '2026-12',
      endMonth: '2026-12',
      label: 'dezembro de 2026',
    })
  })

  it('junta os meses cobertos por períodos longos', () => {
    expect(reportMonths('2026-10-01', '2026-12-29').label).toBe(
      'outubro a dezembro de 2026'
    )
    expect(reportMonths('2026-11-10', '2027-02-07').label).toBe(
      'novembro de 2026 a fevereiro de 2027'
    )
  })

  it('usa o mês com mais dias em períodos curtos', () => {
    expect(reportMonths('2026-11-26', '2026-12-02').startMonth).toBe('2026-11')
  })
})
