import type {
  CreateMetaPostsBody,
  MetaMedia,
  MetaPlatform,
  MetaPost,
  MetaPostType,
} from '@/services/metaSocial.service'

import {
  formatOf,
  isVideo,
  platformOf,
  type PostFormat,
  toLocalInput,
} from './postModel'

export type ComposerWhen = 'now' | 'schedule' | 'draft'

export type ComposerState = {
  platforms: MetaPlatform[]
  format: PostFormat
  media: MetaMedia[]
  message: string
  link: string
  when: ComposerWhen
  /** Valor local de um campo datetime-local. */
  scheduledAt: string
}

export const INSTAGRAM_CAPTION_LIMIT = 2200
export const CAPTION_LIMIT = 5000
export const MAX_MEDIA = 10

export const ACCEPTED_FILES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/quicktime',
]

const NATIVE_FACEBOOK_SCHEDULE: MetaPostType[] = [
  'FACEBOOK_FEED',
  'FACEBOOK_PHOTO',
  'FACEBOOK_MULTI_PHOTO',
  'FACEBOOK_VIDEO',
]

export function postTypeFor(
  platform: MetaPlatform,
  format: PostFormat,
  media: MetaMedia[]
): MetaPostType {
  if (format === 'reel') return `${platform}_REEL`
  if (format === 'story') return `${platform}_STORY`
  const single = media.length === 1 ? media[0] : undefined
  if (platform === 'INSTAGRAM') {
    if (media.length > 1) return 'INSTAGRAM_CAROUSEL'
    return single && isVideo(single) ? 'INSTAGRAM_REEL' : 'INSTAGRAM_IMAGE'
  }
  if (media.length === 0) return 'FACEBOOK_FEED'
  if (media.length > 1) return 'FACEBOOK_MULTI_PHOTO'
  return isVideo(media[0]) ? 'FACEBOOK_VIDEO' : 'FACEBOOK_PHOTO'
}

export const acceptsLink = (state: ComposerState) =>
  state.format === 'feed' &&
  state.media.length === 0 &&
  state.platforms.includes('FACEBOOK')

export const captionLimit = (platforms: MetaPlatform[]) =>
  platforms.includes('INSTAGRAM') ? INSTAGRAM_CAPTION_LIMIT : CAPTION_LIMIT

export function captionError(message: string, platforms: MetaPlatform[]) {
  const instagram = platforms.includes('INSTAGRAM')
  if (message.length > captionLimit(platforms)) {
    return instagram
      ? 'A legenda do Instagram aceita até 2.200 caracteres.'
      : 'O texto aceita até 5.000 caracteres.'
  }
  if (instagram && (message.match(/#[^\s#]+/g) ?? []).length > 30) {
    return 'O Instagram aceita até 30 hashtags por post.'
  }
  return null
}

function mediaError({ platforms, format, media }: ComposerState) {
  if (format === 'reel') {
    return media.length === 1 && isVideo(media[0])
      ? null
      : 'Escolha um vídeo para o Reels.'
  }
  if (format === 'story') {
    return media.length === 1
      ? null
      : 'Escolha uma única imagem ou um único vídeo para o Story.'
  }
  if (media.length > MAX_MEDIA) {
    return `Escolha até ${MAX_MEDIA} mídias por post.`
  }
  if (platforms.includes('INSTAGRAM') && media.length === 0) {
    return 'O Instagram precisa de pelo menos uma imagem ou vídeo.'
  }
  if (
    platforms.includes('FACEBOOK') &&
    media.length > 1 &&
    media.some(isVideo)
  ) {
    return 'No Facebook, um post com várias mídias aceita só imagens.'
  }
  return null
}

function isValidLink(value: string) {
  try {
    const url = new URL(value)
    return (
      ['http:', 'https:'].includes(url.protocol) &&
      /\.[a-z]{2,}$/i.test(url.hostname)
    )
  } catch {
    return false
  }
}

export function scheduleError(
  date: Date,
  types: MetaPostType[],
  now = new Date()
) {
  const delta = date.getTime() - now.getTime()
  if (Number.isNaN(delta)) return 'Informe a data e o horário do agendamento.'
  if (delta <= 0) return 'Escolha um horário no futuro.'
  if (!types.some((type) => NATIVE_FACEBOOK_SCHEDULE.includes(type))) {
    return null
  }
  if (delta < 10 * 60_000) {
    return 'No Facebook, agende com pelo menos 10 minutos de antecedência.'
  }
  if (delta > 30 * 24 * 60 * 60_000) {
    return 'No Facebook, agende para os próximos 30 dias.'
  }
  return null
}

export function validateComposer(state: ComposerState, now = new Date()) {
  const { platforms, format, media } = state
  if (platforms.length === 0) return 'Escolha onde publicar.'
  const invalidMedia = mediaError(state)
  if (invalidMedia) return invalidMedia
  if (
    platforms.includes('INSTAGRAM') &&
    media.some((item) => !isVideo(item) && item.mimeType !== 'image/jpeg')
  ) {
    return 'O Instagram aceita só imagens JPEG. Envie a imagem de novo para convertê-la.'
  }

  const message = format === 'story' ? '' : state.message.trim()
  const link = acceptsLink(state) ? state.link.trim() : ''
  if (link && !isValidLink(link)) {
    return 'Informe um link válido, como https://seusite.com.br.'
  }
  if (media.length === 0 && !message && !link) {
    return 'Escreva um texto, informe um link ou adicione uma mídia.'
  }
  const invalidCaption = captionError(message, platforms)
  if (invalidCaption) return invalidCaption

  if (state.when === 'schedule') {
    return scheduleError(
      new Date(state.scheduledAt),
      platforms.map((platform) => postTypeFor(platform, format, media)),
      now
    )
  }
  return null
}

export function buildCreateBody(state: ComposerState): CreateMetaPostsBody {
  const message = state.format === 'story' ? '' : state.message.trim()
  const link = acceptsLink(state) ? state.link.trim() : ''
  return {
    items: state.platforms.map((platform) => ({
      platform,
      type: postTypeFor(platform, state.format, state.media),
    })),
    ...(message ? { message } : {}),
    ...(link ? { link } : {}),
    mediaIds: state.media.map((item) => item.id),
    ...(state.when === 'now' ? { publishNow: true } : {}),
    ...(state.when === 'schedule'
      ? { scheduledAt: new Date(state.scheduledAt).toISOString() }
      : {}),
  }
}

export function composerFromPost(post: MetaPost): ComposerState {
  return {
    platforms: [platformOf(post.type)],
    format: formatOf(post.type),
    media: post.media,
    message: post.message ?? '',
    link: post.link ?? '',
    when: 'draft',
    scheduledAt: '',
  }
}

/** 10h do dia escolhido, ou a próxima hora cheia com folga. */
export function defaultSchedule(day: string | null, now = new Date()) {
  const soon = new Date(now)
  soon.setHours(soon.getHours() + 2, 0, 0, 0)
  if (day) {
    const chosen = new Date(`${day}T10:00`)
    if (chosen > soon) return toLocalInput(chosen)
  }
  return toLocalInput(soon)
}

export function fileError(file: { type: string; size: number }) {
  if (!ACCEPTED_FILES.includes(file.type)) {
    return 'Formato não aceito. Envie imagens JPG, PNG ou WebP, ou vídeos MP4 ou MOV.'
  }
  if (file.size > 100 * 1024 * 1024) {
    return 'O arquivo é grande demais. Envie um arquivo de até 100 MB.'
  }
  return null
}
