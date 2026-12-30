import { client } from './client'

export type GoogleMeuNegocioStatus = {
  configured: boolean
  connected: boolean
  needsAttention: boolean
  connections: Array<{ id: string; email: string; status: string }>
  selection: {
    connectionId: string | null
    locationId: string | null
    adsCustomerId: string | null
  }
}

export type GoogleLocation = {
  locationId: string
  title: string
  connectionId: string
}

export type GoogleAdsCustomer = {
  customerId: string
  descriptiveName?: string | null
  manager: boolean
}

export type GoogleReview = {
  reviewId: string
  reviewerName: string | null
  reviewerPhotoUrl?: string | null
  starRating: string | null
  comment: string | null
  replyComment: string | null
  createTime?: string | null
  updateTime?: string | null
  needsHuman?: boolean
}

export type GoogleReviewAgent = {
  enabled: boolean
  tone: string
  enabledAt: string | null
}

export type GoogleSearchKeywords = {
  /** Meses que o Google realmente devolveu. */
  startMonth?: string
  endMonth?: string
  keywords: Array<{
    keyword: string
    value: number
    threshold: number | null
  }>
}

export type GooglePost = {
  id: string
  googlePostId: string | null
  summary: string | null
  topicType: string
  state: string
  scheduledTime: string | null
}

export type GoogleBusinessProfileReport = {
  locationId?: string
  startDate?: string
  endDate?: string
  data: Record<string, unknown>
}

export type GoogleAdsCampaign = {
  id: string
  name: string
  impressions: number
  clicks: number
  costMicros: number
  conversions: number
}

export type GoogleAdsReport = {
  campaigns: GoogleAdsCampaign[]
}

export type GoogleCreatePostBody = {
  topicType: 'STANDARD' | 'EVENT' | 'OFFER'
  summary: string
  languageCode: 'pt-BR'
  scheduledTime?: string
  event?: {
    title: string
    schedule: {
      startDate: { year: number; month: number; day: number }
      endDate: { year: number; month: number; day: number }
    }
  }
  offer?: {
    couponCode?: string
  }
}

const base = (companyId: string) =>
  `/google-meu-negocio/companies/${companyId}`

export const googleMeuNegocioService = {
  status: (companyId: string) =>
    client.get<GoogleMeuNegocioStatus>(`${base(companyId)}/status`),
  startOauth: (companyId: string) =>
    client.post<{ url: string }>(`${base(companyId)}/oauth/start`),
  disconnect: (companyId: string, connectionId: string) =>
    client.delete(`${base(companyId)}/connections/${connectionId}`),
  locations: (companyId: string, connectionId: string) =>
    client.get<GoogleLocation[]>(
      `${base(companyId)}/connections/${connectionId}/locations`
    ),
  adsCustomers: (companyId: string, connectionId: string) =>
    client.get<GoogleAdsCustomer[]>(
      `${base(companyId)}/connections/${connectionId}/ads-customers`
    ),
  saveSelection: (
    companyId: string,
    body: {
      connectionId: string
      locationId: string
      adsCustomerId?: string | null
    }
  ) => client.put(`${base(companyId)}/selection`, body),
  businessProfileReport: (
    companyId: string,
    startDate: string,
    endDate: string
  ) =>
    client.get<GoogleBusinessProfileReport>(
      `${base(companyId)}/reports/business-profile`,
      {
        params: { startDate, endDate },
      }
    ),
  googleAdsReport: (companyId: string, startDate: string, endDate: string) =>
    client.get<GoogleAdsReport>(`${base(companyId)}/reports/google-ads`, {
      params: { startDate, endDate },
    }),
  searchKeywords: (companyId: string, startMonth: string, endMonth: string) =>
    client.get<GoogleSearchKeywords>(
      `${base(companyId)}/reports/search-keywords`,
      { params: { startMonth, endMonth } }
    ),
  reviewAgent: (companyId: string) =>
    client.get<GoogleReviewAgent>(`${base(companyId)}/review-agent`),
  saveReviewAgent: (
    companyId: string,
    body: { enabled: boolean; tone?: string }
  ) => client.put<GoogleReviewAgent>(`${base(companyId)}/review-agent`, body),
  reviews: (companyId: string) =>
    client.get<{ reviews: GoogleReview[] }>(`${base(companyId)}/reviews`),
  replyReview: (companyId: string, reviewId: string, comment: string) =>
    client.put(`${base(companyId)}/reviews/${reviewId}/reply`, { comment }),
  deleteReply: (companyId: string, reviewId: string) =>
    client.delete(`${base(companyId)}/reviews/${reviewId}/reply`),
  posts: (companyId: string) =>
    client.get<GooglePost[]>(`${base(companyId)}/posts`),
  createPost: (companyId: string, body: GoogleCreatePostBody) =>
    client.post(`${base(companyId)}/posts`, body),
  deletePost: (companyId: string, postId: string) =>
    client.delete(`${base(companyId)}/posts/${postId}`),
}
