import { describe, expect, it } from 'vitest'

import {
  DEFAULT_MESSAGES_RANGE,
  filtersToMessagesQuery,
  isDefaultMessagesFilters,
  parseMessagesFiltersFromSearch,
  saleToHasSale,
  writeMessagesFiltersToSearch,
} from './campaignMessagesFilters'

const base = { dateRange: DEFAULT_MESSAGES_RANGE, rfv: [], status: [], sale: [] }

describe('filtro de venda das mensagens', () => {
  it('só filtra quando uma das duas opções está marcada', () => {
    expect(saleToHasSale(['with'])).toBe(true)
    expect(saleToHasSale(['without'])).toBe(false)
    expect(saleToHasSale([])).toBeUndefined()
    expect(saleToHasSale(['with', 'without'])).toBeUndefined()
  })

  it('envia hasSale para a API', () => {
    expect(filtersToMessagesQuery({ ...base, sale: ['with'] })).toEqual({ hasSale: true })
    expect(filtersToMessagesQuery({ ...base, sale: ['without'] })).toEqual({ hasSale: false })
    expect(filtersToMessagesQuery(base)).toBeUndefined()
  })

  it('guarda a seleção na URL e lê de volta, ignorando valor desconhecido', () => {
    const sp = writeMessagesFiltersToSearch(new URLSearchParams(), { ...base, sale: ['with'] })
    expect(sp.getAll('sale')).toEqual(['with'])
    expect(parseMessagesFiltersFromSearch(sp).sale).toEqual(['with'])
    expect(parseMessagesFiltersFromSearch(new URLSearchParams('sale=talvez')).sale).toEqual([])
  })

  it('conta como filtro aplicado', () => {
    expect(isDefaultMessagesFilters(base)).toBe(true)
    expect(isDefaultMessagesFilters({ ...base, sale: ['with'] })).toBe(false)
  })
})
