import type {
  MetaMedia,
  MetaPost,
  MetaSocialStatus,
} from '@/services/metaSocial.service'

/** Dados de exemplo usados nos testes. */
export function mediaFixture(overrides: Partial<MetaMedia> = {}): MetaMedia {
  return {
    id: 'm1',
    mimeType: 'image/jpeg',
    size: 1000,
    publicUrl: 'https://cdn.test/m1.jpg',
    originalName: 'm1.jpg',
    createdAt: '2026-12-01T12:00:00.000Z',
    ...overrides,
  }
}

export function postFixture(overrides: Partial<MetaPost> = {}): MetaPost {
  return {
    id: 'post1',
    type: 'INSTAGRAM_IMAGE',
    status: 'SCHEDULED',
    message: 'Promoção de verão',
    link: null,
    scheduledAt: '2026-12-31T15:00:00.000Z',
    publishedAt: null,
    createdAt: '2026-12-20T12:00:00.000Z',
    updatedAt: '2026-12-20T12:00:00.000Z',
    media: [mediaFixture()],
    targets: [
      {
        id: 't1',
        platform: 'INSTAGRAM',
        status: 'SCHEDULED',
        errorMessage: null,
        publishedAt: null,
        instagramUsername: 'lavaloja',
        permalink: null,
      },
    ],
    ...overrides,
  }
}

export function statusFixture(
  overrides: Partial<MetaSocialStatus> = {}
): MetaSocialStatus {
  const page = {
    id: 'p1',
    pageId: '100',
    name: 'Lava Loja',
    pictureUrl: null,
    instagramAccount: {
      id: 'ig1',
      igUserId: '200',
      username: 'lavaloja',
      name: 'Lava Loja',
      pictureUrl: null,
    },
  }
  return {
    configured: true,
    connected: true,
    needsAttention: false,
    connections: [
      { id: 'c1', metaUserName: 'Ana Souza', status: 'ACTIVE', pages: [page] },
    ],
    selection: {
      connectionId: 'c1',
      facebookPageId: 'p1',
      status: 'ACTIVE',
      page,
    },
    ...overrides,
  }
}
