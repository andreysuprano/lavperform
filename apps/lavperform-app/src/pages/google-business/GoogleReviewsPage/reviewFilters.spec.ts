import { describe, expect, it } from 'vitest'

import type { GoogleReview } from '@/services/googleMeuNegocio.service'

import {
  DEFAULT_REVIEW_FILTERS,
  filterReviews,
  formatReviewDate,
} from './reviewFilters'

function review(
  reviewId: string,
  starRating: string,
  createTime: string | null,
  replyComment: string | null = null
): GoogleReview {
  return {
    reviewId,
    reviewerName: reviewId,
    starRating,
    comment: null,
    replyComment,
    createTime,
  }
}

const list = [
  review('a', 'THREE', '2026-12-10T12:00:00.000Z', 'Obrigado'),
  review('b', 'FIVE', '2026-12-20T12:00:00.000Z'),
  review('c', 'ONE', '2026-12-01T12:00:00.000Z'),
  review('d', 'FIVE', '2026-12-25T12:00:00.000Z', 'Valeu'),
]

function ids(filters: Partial<typeof DEFAULT_REVIEW_FILTERS>, input = list) {
  return filterReviews(input, { ...DEFAULT_REVIEW_FILTERS, ...filters }).map(
    (item) => item.reviewId
  )
}

describe('filterReviews', () => {
  it('traz todas da mais recente para a mais antiga por padrão', () => {
    expect(ids({})).toEqual(['d', 'b', 'a', 'c'])
  })

  it('filtra pela quantidade de estrelas', () => {
    expect(ids({ stars: '5' })).toEqual(['d', 'b'])
  })

  it('filtra respondidas e não respondidas', () => {
    expect(ids({ reply: 'answered' })).toEqual(['d', 'a'])
    expect(ids({ reply: 'unanswered' })).toEqual(['b', 'c'])
    expect(ids({ reply: 'unanswered', stars: '5' })).toEqual(['b'])
  })

  it('filtra as que precisam de resposta humana', () => {
    const input = [{ ...list[2], needsHuman: true }, list[1]]
    expect(ids({ reply: 'needs-human' }, input)).toEqual(['c'])
  })

  it('ordena da mais antiga para a mais recente', () => {
    expect(ids({ sort: 'oldest' })).toEqual(['c', 'a', 'b', 'd'])
  })

  it('ordena por estrelas e desempata pela mais recente', () => {
    expect(ids({ sort: 'stars-asc' })).toEqual(['c', 'a', 'd', 'b'])
    expect(ids({ sort: 'stars-desc' })).toEqual(['d', 'b', 'a', 'c'])
  })

  it('deixa avaliações sem data no fim', () => {
    const input = [review('x', 'FIVE', null), ...list]
    expect(ids({ sort: 'newest' }, input).at(-1)).toBe('x')
    expect(ids({ sort: 'oldest' }, input).at(-1)).toBe('x')
  })
})

describe('formatReviewDate', () => {
  const now = new Date('2026-12-30T15:00:00.000Z')

  it('mostra há quanto tempo e a data', () => {
    expect(formatReviewDate('2026-12-27T15:00:00.000Z', now)).toEqual({
      relative: 'há 3 dias',
      date: '27/12/2026',
    })
    expect(formatReviewDate('2026-12-30T13:00:00.000Z', now)?.relative).toBe(
      'há 2 horas'
    )
    expect(formatReviewDate('2026-12-30T14:59:40.000Z', now)?.relative).toBe(
      'agora'
    )
    expect(formatReviewDate('2026-12-16T15:00:00.000Z', now)?.relative).toBe(
      'há 2 semanas'
    )
    expect(formatReviewDate('2026-10-30T15:00:00.000Z', now)?.relative).toBe(
      'há 2 meses'
    )
    expect(formatReviewDate('2024-12-30T15:00:00.000Z', now)?.relative).toBe(
      'há 2 anos'
    )
  })

  it('ignora data ausente ou inválida', () => {
    expect(formatReviewDate(null, now)).toBeNull()
    expect(formatReviewDate('abc', now)).toBeNull()
  })
})
