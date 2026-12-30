import type {
  MetaMedia,
  MetaPlatform,
  MetaPost,
  MetaPostStatus,
  MetaPostTarget,
  MetaPostType,
} from '@/services/metaSocial.service'

export type PostFormat = 'feed' | 'reel' | 'story'

export type PostFilters = {
  status: MetaPostStatus | 'all'
  platform: MetaPlatform | 'all'
  format: PostFormat | 'all'
  search: string
  sort: 'newest' | 'oldest'
}

export const DEFAULT_POST_FILTERS: PostFilters = {
  status: 'all',
  platform: 'all',
  format: 'all',
  search: '',
  sort: 'newest',
}

export const PLATFORM_LABELS: Record<MetaPlatform, string> = {
  FACEBOOK: 'Facebook',
  INSTAGRAM: 'Instagram',
}

export const FORMAT_LABELS: Record<PostFormat, string> = {
  feed: 'Feed',
  reel: 'Reels',
  story: 'Story',
}

export const STATUS_LABELS: Record<MetaPostTarget['status'], string> = {
  DRAFT: 'Rascunho',
  PENDING: 'Aguardando',
  SCHEDULED: 'Agendado',
  PUBLISHING: 'Publicando',
  PUBLISHED: 'Publicado',
  FAILED: 'Com falha',
  CANCELLED: 'Cancelado',
}

export const STATUS_COLORS: Record<MetaPostTarget['status'], string> = {
  DRAFT: 'gray',
  PENDING: 'gray',
  SCHEDULED: 'blue',
  PUBLISHING: 'purple',
  PUBLISHED: 'green',
  FAILED: 'red',
  CANCELLED: 'orange',
}

const TYPE_LABELS: Record<MetaPostType, string> = {
  FACEBOOK_FEED: 'Texto',
  FACEBOOK_PHOTO: 'Foto',
  FACEBOOK_MULTI_PHOTO: 'Álbum',
  FACEBOOK_VIDEO: 'Vídeo',
  FACEBOOK_REEL: 'Reels',
  FACEBOOK_STORY: 'Story',
  INSTAGRAM_IMAGE: 'Foto',
  INSTAGRAM_VIDEO: 'Vídeo',
  INSTAGRAM_REEL: 'Reels',
  INSTAGRAM_STORY: 'Story',
  INSTAGRAM_CAROUSEL: 'Carrossel',
}

export const typeLabel = (type: MetaPostType) => TYPE_LABELS[type] ?? 'Post'

export const platformOf = (type: MetaPostType): MetaPlatform =>
  type.startsWith('INSTAGRAM_') ? 'INSTAGRAM' : 'FACEBOOK'

export function formatOf(type: MetaPostType): PostFormat {
  if (type.endsWith('_REEL') || type === 'INSTAGRAM_VIDEO') return 'reel'
  if (type.endsWith('_STORY')) return 'story'
  return 'feed'
}

export const isVideo = (media: Pick<MetaMedia, 'mimeType'>) =>
  media.mimeType.startsWith('video/')

export const postDate = (post: MetaPost) =>
  post.publishedAt ?? post.scheduledAt ?? post.createdAt

const time = (post: MetaPost) => new Date(postDate(post)).getTime()

export const postSummary = (post: MetaPost) =>
  post.message?.trim() || post.link || `${typeLabel(post.type)} sem legenda`

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

export function filterPosts(posts: MetaPost[], filters: PostFilters) {
  const search = normalize(filters.search)
  const direction = filters.sort === 'oldest' ? 1 : -1
  return posts
    .filter(
      (post) =>
        (filters.status === 'all' || post.status === filters.status) &&
        (filters.platform === 'all' ||
          platformOf(post.type) === filters.platform) &&
        (filters.format === 'all' || formatOf(post.type) === filters.format) &&
        (!search ||
          normalize(`${post.message ?? ''} ${post.link ?? ''}`).includes(
            search
          ))
    )
    .sort((a, b) => (time(a) - time(b)) * direction)
}

export const isDefaultPostView = (filters: PostFilters) =>
  (Object.keys(DEFAULT_POST_FILTERS) as Array<keyof PostFilters>).every(
    (key) => filters[key] === DEFAULT_POST_FILTERS[key]
  )

export function countPosts(posts: MetaPost[]) {
  const count = (status: MetaPostStatus) =>
    posts.filter((post) => post.status === status).length
  return {
    scheduled: count('SCHEDULED'),
    published: count('PUBLISHED'),
    draft: count('DRAFT'),
    failed: count('FAILED'),
  }
}

export const upcomingPosts = (posts: MetaPost[]) =>
  posts
    .filter((post) => post.status === 'SCHEDULED')
    .sort((a, b) => time(a) - time(b))

const pad = (value: number) => String(value).padStart(2, '0')

/** Dia no fuso do navegador, no formato AAAA-MM-DD. */
export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/** Valor aceito por um campo datetime-local. */
export const toLocalInput = (date: Date) =>
  `${dayKey(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`

export function postsByDay(posts: MetaPost[]) {
  const groups: Record<string, MetaPost[]> = {}
  const visible = posts
    .filter((post) => post.status !== 'DRAFT' && post.status !== 'CANCELLED')
    .sort((a, b) => time(a) - time(b))
  for (const post of visible) {
    const key = dayKey(new Date(postDate(post)))
    groups[key] = [...(groups[key] ?? []), post]
  }
  return groups
}

export function postActions(post: MetaPost) {
  const pending = ['DRAFT', 'SCHEDULED', 'FAILED'].includes(post.status)
  const editablePublished =
    post.status === 'PUBLISHED' &&
    platformOf(post.type) === 'FACEBOOK' &&
    formatOf(post.type) !== 'story'
  return {
    edit: pending || editablePublished,
    reschedule: pending,
    publish: pending,
    cancel: post.status === 'SCHEDULED',
    remove: post.status !== 'PUBLISHING',
  }
}

export const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

export const formatTime = (value: string) =>
  new Date(value).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })

export function postDateLabel(post: MetaPost) {
  const date = formatDateTime(postDate(post))
  if (post.publishedAt) return `Publicado em ${date}`
  if (post.scheduledAt) return `Agendado para ${date}`
  return `Criado em ${date}`
}

export const targetName = (target: MetaPostTarget) =>
  target.platform === 'INSTAGRAM'
    ? target.instagramUsername
      ? `@${target.instagramUsername}`
      : null
    : (target.pageName ?? null)
