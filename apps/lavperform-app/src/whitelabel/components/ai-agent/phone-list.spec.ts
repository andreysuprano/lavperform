import { describe, expect, it } from 'vitest'

import {
  formatPhone,
  isSamePhone,
  maskBrPhone,
  mergeBlockedPhones,
  normalizePhoneList,
  searchBlockedPhones,
} from './phone-list'

describe('isSamePhone', () => {
  it('trata celular com e sem o nono dígito como o mesmo', () => {
    expect(isSamePhone('5511999998888', '551199998888')).toBe(true)
    expect(isSamePhone('5511999998888', '5511999997777')).toBe(false)
  })
})

describe('searchBlockedPhones', () => {
  const list = ['5511999990001', '5541988887777', '5511999998888']

  it('sem busca devolve do mais recente ao mais antigo', () => {
    expect(searchBlockedPhones(list, '')).toEqual(['5511999998888', '5541988887777', '5511999990001'])
  })

  it('filtra pelos dígitos, ignorando a máscara', () => {
    expect(searchBlockedPhones(list, '(41) 98888')).toEqual(['5541988887777'])
  })

  it('número completo acha a versão sem o nono dígito', () => {
    expect(searchBlockedPhones(list, '(11) 9999-8888')).toEqual(['5511999998888'])
  })
})

describe('mergeBlockedPhones', () => {
  it('padroniza, conta repetidos (inclusive nono dígito) e separa inválidos', () => {
    expect(
      mergeBlockedPhones(
        ['5511999998888'],
        ['(11) 9999-8888', '41 98888-7777', '41988887777', '123', 'Maria'],
      ),
    ).toEqual({ added: ['5541988887777'], duplicates: 2, invalid: ['123'] })
  })
})

describe('maskBrPhone', () => {
  it('aplica a máscara enquanto digita', () => {
    expect(maskBrPhone('11999998888')).toBe('(11) 99999-8888')
    expect(maskBrPhone('1133334444')).toBe('(11) 3333-4444')
    expect(maskBrPhone('119')).toBe('(11) 9')
  })

  it('número colado com +55 perde o DDI e recebe a máscara', () => {
    expect(maskBrPhone('+55 11 99999-8888')).toBe('(11) 99999-8888')
  })

  it('número estrangeiro com + fica como foi digitado', () => {
    expect(maskBrPhone('+1 415 555 1234')).toBe('+1 415 555 1234')
    expect(maskBrPhone('+5')).toBe('+5')
  })
})

describe('DDD 55', () => {
  it('aceita número com DDD 55 sem o DDI', () => {
    expect(normalizePhoneList('(55) 99999-8888, (55) 3222-1111').phones).toEqual([
      '5555999998888',
      '555532221111',
    ])
  })
})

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
