import { describe, expect, it } from 'vitest'

import {
  customersHrefForSegment,
  parseRfvParam,
  RFV_SEARCH_PARAM,
  serializeRfvParam,
} from './rfvSearchParam'

describe('rfvSearchParam', () => {
  it('usa o parâmetro rfv', () => {
    expect(RFV_SEARCH_PARAM).toBe('rfv')
  })

  it('lê vazio como nenhum segmento', () => {
    expect(parseRfvParam(null)).toEqual([])
    expect(parseRfvParam('')).toEqual([])
  })

  it('ignora espaços, vazios e repetidos mantendo a ordem', () => {
    expect(parseRfvParam(' Campeões , ,Leais,Campeões ')).toEqual([
      'Campeões',
      'Leais',
    ])
  })

  it('grava a lista separada por vírgula e some quando vazia', () => {
    expect(serializeRfvParam([])).toBeNull()
    expect(serializeRfvParam(['Campeões', 'Leais'])).toBe('Campeões,Leais')
  })

  it('monta o link de Clientes para um segmento', () => {
    expect(customersHrefForSegment('Em risco')).toBe(
      '/customers?rfv=Em%20risco'
    )
  })
})
