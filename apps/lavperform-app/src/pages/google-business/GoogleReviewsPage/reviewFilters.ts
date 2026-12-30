import type { GoogleReview } from '@/services/googleMeuNegocio.service'

import { starCount } from '../parseGoogleProfileReport'

export type ReviewFilters = {
  stars: 'all' | '1' | '2' | '3' | '4' | '5'
  reply: 'all' | 'answered' | 'unanswered' | 'needs-human'
  sort: 'newest' | 'oldest' | 'stars-asc' | 'stars-desc'
}

export const DEFAULT_REVIEW_FILTERS: ReviewFilters = {
  stars: 'all',
  reply: 'all',
  sort: 'newest',
}

export function isDefaultView(filters: ReviewFilters) {
  return (
    filters.stars === DEFAULT_REVIEW_FILTERS.stars &&
    filters.reply === DEFAULT_REVIEW_FILTERS.reply &&
    filters.sort === DEFAULT_REVIEW_FILTERS.sort
  )
}

export function reviewDate(review: GoogleReview) {
  return review.createTime ?? review.updateTime ?? null
}

function timestamp(value: string | null | undefined) {
  if (!value) return null
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? null : time
}

function compareDates(left: GoogleReview, right: GoogleReview, direction: 1 | -1) {
  const a = timestamp(reviewDate(left))
  const b = timestamp(reviewDate(right))
  if (a === b) return 0
  if (a === null) return 1
  if (b === null) return -1
  return (a - b) * direction
}

export function filterReviews(reviews: GoogleReview[], filters: ReviewFilters) {
  return reviews
    .filter((review) => {
      if (filters.stars !== 'all' && String(starCount(review.starRating)) !== filters.stars) {
        return false
      }
      if (filters.reply === 'answered') return Boolean(review.replyComment)
      if (filters.reply === 'unanswered') return !review.replyComment
      if (filters.reply === 'needs-human') return Boolean(review.needsHuman)
      return true
    })
    .sort((left, right) => {
      if (filters.sort === 'oldest') return compareDates(left, right, 1)
      if (filters.sort === 'newest') return compareDates(left, right, -1)
      const diff = starCount(left.starRating) - starCount(right.starRating)
      if (diff !== 0) return filters.sort === 'stars-asc' ? diff : -diff
      return compareDates(left, right, -1)
    })
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ['year', 365 * DAY],
  ['month', 30 * DAY],
  ['week', 7 * DAY],
  ['day', DAY],
  ['hour', HOUR],
  ['minute', MINUTE],
]

const relativeFormat = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'always' })

export function formatReviewDate(value: string | null | undefined, now = new Date()) {
  const time = timestamp(value)
  if (time === null) return null
  const elapsed = now.getTime() - time
  const unit = UNITS.find(([, size]) => elapsed >= size)
  return {
    relative: unit
      ? relativeFormat.format(-Math.floor(elapsed / unit[1]), unit[0])
      : 'agora',
    date: new Date(time).toLocaleDateString('pt-BR'),
  }
}
