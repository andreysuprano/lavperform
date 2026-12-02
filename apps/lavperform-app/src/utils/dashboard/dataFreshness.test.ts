import { describe, expect, it } from 'vitest'

import {
  formatDataFreshnessDate,
  getDataFreshnessLabel,
} from './dataFreshness'

const tz = 'America/Sao_Paulo'
const now = new Date('2026-12-02T18:00:00Z')

describe('formatDataFreshnessDate', () => {
  it('formata dia, mês e hora no fuso informado', () => {
    expect(formatDataFreshnessDate('2026-12-02T17:32:00Z', now, tz)).toBe(
      '02/12 às 14:32'
    )
  })

  it('usa o dia do fuso, não o de UTC', () => {
    expect(formatDataFreshnessDate('2026-12-02T01:05:00Z', now, tz)).toBe(
      '01/12 às 22:05'
    )
  })

  it('mostra o ano quando não é o ano corrente', () => {
    expect(formatDataFreshnessDate('2025-12-28T12:05:00Z', now, tz)).toBe(
      '28/12/2025 às 09:05'
    )
  })
})

describe('getDataFreshnessLabel', () => {
  it('rótulo com registro', () => {
    expect(
      getDataFreshnessLabel(
        {
          lastReceivedAt: '2026-12-02T17:32:00Z',
          lastSourceName: 'VM Lav',
          connectedSources: ['VM Lav'],
        },
        now,
        tz
      )
    ).toBe('Dados atualizados em 02/12 às 14:32 · VM Lav')
  })

  it('rótulo sem registro e com conectadas', () => {
    expect(
      getDataFreshnessLabel(
        {
          lastReceivedAt: null,
          lastSourceName: null,
          connectedSources: ['Cicclo', 'API aberta'],
        },
        now,
        tz
      )
    ).toBe('Aguardando os primeiros dados · Cicclo, API aberta')
  })

  it('sem registro e sem conectadas não tem rótulo', () => {
    expect(
      getDataFreshnessLabel(
        { lastReceivedAt: null, lastSourceName: null, connectedSources: [] },
        now,
        tz
      )
    ).toBeNull()
  })

  it('sem dados (carregando ou erro) não tem rótulo', () => {
    expect(getDataFreshnessLabel(undefined, now, tz)).toBeNull()
  })
})
