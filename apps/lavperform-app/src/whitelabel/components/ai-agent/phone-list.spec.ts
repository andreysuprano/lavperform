import { describe, expect, it } from 'vitest'

import { formatPhone, normalizePhoneList } from './phone-list'

describe('normalizePhoneList', () => {
  it('padroniza com DDI e remove repetidos', () => {
    expect(normalizePhoneList('(11) 99999-8888, 41 3333-4444; 5511999998888')).toEqual({
      phones: ['5511999998888', '554133334444'],
      invalid: [],
    })
  })

  it('separa o que não é telefone', () => {
    expect(normalizePhoneList(['123', '11999998888'])).toEqual({
      phones: ['5511999998888'],
      invalid: ['123'],
    })
  })
})

describe('formatPhone', () => {
  it('mostra o número brasileiro com DDD', () => {
    expect(formatPhone('5511999998888')).toBe('+55 (11) 99999-8888')
    expect(formatPhone('554133334444')).toBe('+55 (41) 3333-4444')
  })

  it('mostra o estrangeiro com +', () => {
    expect(formatPhone('12025550100')).toBe('+12025550100')
  })
})
