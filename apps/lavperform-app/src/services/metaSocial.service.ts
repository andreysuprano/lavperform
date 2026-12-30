import { client } from './client'

export type MetaPlatform = 'FACEBOOK' | 'INSTAGRAM'

export type MetaPostStatus =
  'DRAFT' | 'SCHEDULED' | 'PUBLISHING' | 'PUBLISHED' | 'FAILED' | 'CANCELLED'

export type MetaPostType =
  | 'FACEBOOK_FEED'
  | 'FACEBOOK_PHOTO'
  | 'FACEBOOK_MULTI_PHOTO'
  | 'FACEBOOK_VIDEO'
  | 'FACEBOOK_REEL'
  | 'FACEBOOK_STORY'
  | 'INSTAGRAM_IMAGE'
  | 'INSTAGRAM_VIDEO'
  | 'INSTAGRAM_REEL'
  | 'INSTAGRAM_STORY'
  | 'INSTAGRAM_CAROUSEL'

export type MetaInstagramAccount = {
  id: string
  igUserId: string
  username: string | null
  name: string | null
  pictureUrl?: string | null
}

export type MetaPage = {
  id: string
  pageId: string
  name: string
  pictureUrl?: string | null
  instagramAccount: MetaInstagramAccount | null
}

export type MetaConnection = {
  id: string
  metaUserName: string | null
  status: 'ACTIVE' | 'EXPIRED' | 'REVOKED'
  tokenExpiresAt?: string | null
  pages: MetaPage[]
}

export type MetaSelection = {
  connectionId: string
  facebookPageId: string
  status: MetaConnection['status']
  page: MetaPage
}

export type MetaSocialStatus = {
  configured: boolean
  connected: boolean
  needsAttention: boolean
  connections: MetaConnection[]
  selection: MetaSelection | null
}

export type MetaMedia = {
  id: string
  mimeType: string
  size: number
  publicUrl: string
  originalName: string
  createdAt: string
}

export type MetaPostTarget = {
  id: string
  platform: MetaPlatform
  status: MetaPostStatus | 'PENDING'
  permalink?: string | null
  errorMessage: string | null
  publishedAt: string | null
  pageName?: string | null
  instagramUsername?: string | null
  attempts?: number
}

export type MetaPost = {
  id: string
  type: MetaPostType
  status: MetaPostStatus
  message: string | null
  link: string | null
  scheduledAt: string | null
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  media: MetaMedia[]
  targets: MetaPostTarget[]
}

export type CreateMetaPostsBody = {
  items: Array<{ platform: MetaPlatform; type: MetaPostType }>
  message?: string
  link?: string
  scheduledAt?: string
  mediaIds: string[]
  publishNow?: boolean
}

export type CreateMetaPostsResult = {
  posts: MetaPost[]
  failures: Array<{ platform: MetaPlatform; message: string }>
}

export type UpdateMetaPostBody = {
  message?: string
  scheduledAt?: string | null
}

const base = (companyId: string) => `/meta-social/companies/${companyId}`

export const metaSocialService = {
  availability: (companyId: string) =>
    client.get<{ available: boolean }>(`${base(companyId)}/availability`),
  status: (companyId: string) =>
    client.get<MetaSocialStatus>(`${base(companyId)}/status`),
  startOauth: (companyId: string) =>
    client.post<{ url: string }>(`${base(companyId)}/oauth/start`),
  disconnect: (companyId: string, connectionId: string) =>
    client.delete(`${base(companyId)}/connections/${connectionId}`),
  saveSelection: (companyId: string, facebookPageId: string) =>
    client.put<MetaSelection>(`${base(companyId)}/selection`, {
      facebookPageId,
    }),
  media: (companyId: string) =>
    client.get<MetaMedia[]>(`${base(companyId)}/media`),
  uploadMedia: (companyId: string, file: File) => {
    const form = new FormData()
    form.append('file', file)
    return client.post<MetaMedia>(`${base(companyId)}/media`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  posts: (companyId: string) =>
    client.get<MetaPost[]>(`${base(companyId)}/posts`),
  post: (companyId: string, postId: string) =>
    client.get<MetaPost>(`${base(companyId)}/posts/${postId}`),
  createPosts: (companyId: string, body: CreateMetaPostsBody) =>
    client.post<CreateMetaPostsResult>(`${base(companyId)}/posts`, body),
  updatePost: (companyId: string, postId: string, body: UpdateMetaPostBody) =>
    client.patch<MetaPost>(`${base(companyId)}/posts/${postId}`, body),
  publishPost: (companyId: string, postId: string) =>
    client.post<MetaPost>(`${base(companyId)}/posts/${postId}/publish`),
  cancelPost: (companyId: string, postId: string) =>
    client.post<MetaPost>(`${base(companyId)}/posts/${postId}/cancel`),
  deletePost: (companyId: string, postId: string) =>
    client.delete(`${base(companyId)}/posts/${postId}`),
}
