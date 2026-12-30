import { describe, expect, it } from 'vitest'

import { postFixture } from './fixtures'
import {
  countPosts,
  DEFAULT_POST_FILTERS,
  filterPosts,
  isDefaultPostView,
  postActions,
  postDate,
  postsByDay,
  postSummary,
  typeLabel,
  upcomingPosts,
} from './postModel'

const older = postFixture({
  id: 'a',
  type: 'FACEBOOK_FEED',
  status: 'PUBLISHED',
  message: 'Horário especial',
  scheduledAt: null,
  publishedAt: '2026-12-10T12:00:00.000Z',
})
const newer = postFixture({ id: 'b' })
const reel = postFixture({
  id: 'c',
  type: 'INSTAGRAM_REEL',
  status: 'FAILED',
  message: 'Bastidores',
  scheduledAt: '2026-12-25T12:00:00.000Z',
})
const all = [older, newer, reel]
const ids = (filters: Partial<typeof DEFAULT_POST_FILTERS>) =>
  filterPosts(all, { ...DEFAULT_POST_FILTERS, ...filters }).map((p) => p.id)

describe('postModel', () => {
  it('usa a data mais relevante de cada post', () => {
    expect(postDate(older)).toBe(older.publishedAt)
    expect(postDate(newer)).toBe(newer.scheduledAt)
    expect(postDate(postFixture({ scheduledAt: null }))).toBe(newer.createdAt)
  })

  it('ordena por data', () => {
    expect(ids({})).toEqual(['b', 'c', 'a'])
    expect(ids({ sort: 'oldest' })).toEqual(['a', 'c', 'b'])
  })

  it('filtra por status, rede, formato e texto sem acento', () => {
    expect(ids({ status: 'FAILED' })).toEqual(['c'])
    expect(ids({ platform: 'FACEBOOK' })).toEqual(['a'])
    expect(ids({ format: 'reel' })).toEqual(['c'])
    expect(ids({ search: 'promocao' })).toEqual(['b'])
  })

  it('reconhece a visão padrão', () => {
    expect(isDefaultPostView(DEFAULT_POST_FILTERS)).toBe(true)
    expect(isDefaultPostView({ ...DEFAULT_POST_FILTERS, search: 'x' })).toBe(
      false
    )
  })

  it('conta posts por status', () => {
    expect(countPosts(all)).toEqual({
      scheduled: 1,
      published: 1,
      draft: 0,
      failed: 1,
    })
  })

  it('lista os próximos agendamentos em ordem', () => {
    const later = postFixture({ id: 'd', scheduledAt: '2027-01-05T12:00:00Z' })
    expect(upcomingPosts([later, ...all]).map((p) => p.id)).toEqual(['b', 'd'])
  })

  it('agrupa por dia e ignora rascunhos e cancelados', () => {
    const at = new Date(2026, 11, 15, 10).toISOString()
    const groups = postsByDay([
      postFixture({ id: 'x', scheduledAt: at }),
      postFixture({ id: 'y', status: 'CANCELLED', scheduledAt: at }),
      postFixture({ id: 'z', status: 'DRAFT', scheduledAt: null }),
    ])
    expect(Object.keys(groups)).toEqual(['2026-12-15'])
    expect(groups['2026-12-15'].map((p) => p.id)).toEqual(['x'])
  })

  it('descreve tipo e conteúdo em português', () => {
    expect(typeLabel('INSTAGRAM_CAROUSEL')).toBe('Carrossel')
    expect(
      postSummary(postFixture({ message: null, type: 'FACEBOOK_STORY' }))
    ).toBe('Story sem legenda')
  })

  it('libera só as ações possíveis em cada status', () => {
    expect(postActions(newer)).toMatchObject({
      edit: true,
      reschedule: true,
      publish: true,
      cancel: true,
      remove: true,
    })
    expect(postActions(older)).toMatchObject({
      edit: true,
      reschedule: false,
      publish: false,
      cancel: false,
    })
    expect(postActions(postFixture({ status: 'PUBLISHED' })).edit).toBe(false)
    expect(postActions(postFixture({ status: 'PUBLISHING' })).remove).toBe(
      false
    )
    expect(postActions(reel)).toMatchObject({ publish: true, cancel: false })
  })
})
