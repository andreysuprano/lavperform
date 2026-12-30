import { describe, expect, it } from 'vitest'

import {
  buildCreateBody,
  composerFromPost,
  type ComposerState,
  defaultSchedule,
  fileError,
  postTypeFor,
  scheduleError,
  validateComposer,
} from './composer'
import { mediaFixture, postFixture } from './fixtures'

const now = new Date('2026-12-30T12:00:00Z')
const image = mediaFixture()
const image2 = mediaFixture({ id: 'm2' })
const video = mediaFixture({ id: 'v1', mimeType: 'video/mp4' })

const state = (overrides: Partial<ComposerState> = {}): ComposerState => ({
  platforms: ['INSTAGRAM'],
  format: 'feed',
  media: [image],
  message: 'Oi',
  link: '',
  when: 'now',
  scheduledAt: '',
  ...overrides,
})

describe('postTypeFor', () => {
  it('deduz o tipo pelas mídias', () => {
    expect(postTypeFor('FACEBOOK', 'feed', [])).toBe('FACEBOOK_FEED')
    expect(postTypeFor('FACEBOOK', 'feed', [image])).toBe('FACEBOOK_PHOTO')
    expect(postTypeFor('FACEBOOK', 'feed', [image, image2])).toBe(
      'FACEBOOK_MULTI_PHOTO'
    )
    expect(postTypeFor('FACEBOOK', 'feed', [video])).toBe('FACEBOOK_VIDEO')
    expect(postTypeFor('INSTAGRAM', 'feed', [image])).toBe('INSTAGRAM_IMAGE')
    expect(postTypeFor('INSTAGRAM', 'feed', [video])).toBe('INSTAGRAM_REEL')
    expect(postTypeFor('INSTAGRAM', 'feed', [image, video])).toBe(
      'INSTAGRAM_CAROUSEL'
    )
    expect(postTypeFor('FACEBOOK', 'reel', [video])).toBe('FACEBOOK_REEL')
    expect(postTypeFor('INSTAGRAM', 'story', [image])).toBe('INSTAGRAM_STORY')
  })
})

describe('validateComposer', () => {
  const check = (overrides: Partial<ComposerState>) =>
    validateComposer(state(overrides), now)

  it('aceita um post completo', () => {
    expect(check({})).toBeNull()
  })

  it('exige uma rede', () => {
    expect(check({ platforms: [] })).toMatch(/onde publicar/)
  })

  it('exige mídia no Instagram e aceita só texto no Facebook', () => {
    expect(check({ media: [] })).toMatch(/Instagram/)
    expect(check({ platforms: ['FACEBOOK'], media: [] })).toBeNull()
    expect(check({ platforms: ['FACEBOOK'], media: [], message: ' ' })).toMatch(
      /texto/
    )
  })

  it('valida cada formato', () => {
    expect(check({ format: 'reel' })).toMatch(/vídeo/)
    expect(check({ format: 'story', media: [image, image2] })).toMatch(/uma/)
    expect(check({ platforms: ['FACEBOOK'], media: [image, video] })).toMatch(
      /Facebook/
    )
  })

  it('respeita os limites do Instagram', () => {
    expect(check({ message: 'a'.repeat(2201) })).toMatch(/2.200/)
    const tags = Array.from({ length: 31 }, (_, i) => `#t${i}`).join(' ')
    expect(check({ message: tags })).toMatch(/30 hashtags/)
  })

  it('valida o link', () => {
    expect(check({ platforms: ['FACEBOOK'], media: [], link: 'abc' })).toMatch(
      /link/
    )
  })

  it('exige horário ao agendar', () => {
    expect(check({ when: 'schedule' })).toMatch(/data/)
  })
})

describe('scheduleError', () => {
  const inMinutes = (n: number) => new Date(now.getTime() + n * 60_000)

  it('recusa o passado', () => {
    expect(scheduleError(inMinutes(-1), ['INSTAGRAM_IMAGE'], now)).toMatch(
      /futuro/
    )
  })

  it('aplica a janela do Facebook', () => {
    expect(scheduleError(inMinutes(5), ['FACEBOOK_PHOTO'], now)).toMatch(
      /10 minutos/
    )
    expect(
      scheduleError(inMinutes(31 * 1440), ['FACEBOOK_PHOTO'], now)
    ).toMatch(/30 dias/)
    expect(scheduleError(inMinutes(5), ['INSTAGRAM_IMAGE'], now)).toBeNull()
  })
})

describe('buildCreateBody', () => {
  it('monta um item por rede', () => {
    expect(
      buildCreateBody(state({ platforms: ['FACEBOOK', 'INSTAGRAM'] }))
    ).toEqual({
      items: [
        { platform: 'FACEBOOK', type: 'FACEBOOK_PHOTO' },
        { platform: 'INSTAGRAM', type: 'INSTAGRAM_IMAGE' },
      ],
      message: 'Oi',
      mediaIds: ['m1'],
      publishNow: true,
    })
  })

  it('omite legenda em stories e não publica rascunho', () => {
    const body = buildCreateBody(state({ format: 'story', when: 'draft' }))
    expect(body.message).toBeUndefined()
    expect(body.publishNow).toBeUndefined()
    expect(body.scheduledAt).toBeUndefined()
  })

  it('envia o horário em ISO', () => {
    const body = buildCreateBody(
      state({ when: 'schedule', scheduledAt: '2027-01-02T10:00' })
    )
    expect(body.scheduledAt).toBe(new Date('2027-01-02T10:00').toISOString())
  })
})

describe('estado inicial', () => {
  it('copia um post para duplicar', () => {
    const copy = composerFromPost(
      postFixture({ type: 'INSTAGRAM_REEL', media: [video] })
    )
    expect(copy).toMatchObject({
      platforms: ['INSTAGRAM'],
      format: 'reel',
      media: [video],
      message: 'Promoção de verão',
      when: 'draft',
    })
  })

  it('sugere um horário válido para o dia escolhido', () => {
    const morning = new Date(2026, 11, 30, 8, 10)
    expect(defaultSchedule('2027-01-05', morning)).toBe('2027-01-05T10:00')
    expect(defaultSchedule('2026-12-30', new Date(2026, 11, 30, 14, 10))).toBe(
      '2026-12-30T16:00'
    )
    expect(defaultSchedule(null, morning)).toBe('2026-12-30T10:00')
  })
})

describe('fileError', () => {
  it('recusa formato e tamanho inválidos', () => {
    expect(fileError({ type: 'image/gif', size: 10 })).toMatch(/Formato/)
    expect(fileError({ type: 'video/mp4', size: 101 * 1024 * 1024 })).toMatch(
      /100 MB/
    )
    expect(fileError({ type: 'image/png', size: 10 })).toBeNull()
  })
})
