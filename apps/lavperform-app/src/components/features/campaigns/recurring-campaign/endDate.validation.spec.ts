import { describe, expect, it } from 'vitest'

import {
  CAMPAIGN_END_DATE_RANGE_MESSAGE,
  isCampaignEndDateAfterStart,
} from './endDate.validation'

describe('intervalo da data fim da campanha', () => {
  it('aceita data fim vazia porque o prazo é opcional', () => {
    expect(isCampaignEndDateAfterStart('2026-12-23', '')).toBe(true)
    expect(isCampaignEndDateAfterStart('2026-12-23', null)).toBe(true)
  })

  it('aceita intervalo maior que 30 dias', () => {
    expect(isCampaignEndDateAfterStart('2026-12-23', '2027-02-01')).toBe(true)
  })

  it('aceita data fim no dia seguinte ao início', () => {
    expect(isCampaignEndDateAfterStart('2026-12-23', '2026-12-24')).toBe(true)
  })

  it('rejeita data fim igual ou anterior à data de início', () => {
    expect(isCampaignEndDateAfterStart('2026-12-23', '2026-12-23')).toBe(false)
    expect(isCampaignEndDateAfterStart('2026-12-23', '2026-12-22')).toBe(false)
  })

  it('explica que a data fim precisa ser posterior ao início', () => {
    expect(CAMPAIGN_END_DATE_RANGE_MESSAGE).toBe(
      'A data fim deve ser pelo menos 1 dia após a data de início',
    )
  })
})
