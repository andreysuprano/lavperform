import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'

import { queryKeys } from '@/lib/react-query'
import { googleMeuNegocioService } from '@/services/googleMeuNegocio.service'

export function useGoogleMeuNegocioStatus(companyId?: string) {
  return useQuery({
    queryKey: queryKeys.company.googleMeuNegocio(companyId ?? ''),
    enabled: Boolean(companyId),
    queryFn: async () =>
      (await googleMeuNegocioService.status(companyId ?? '')).data,
  })
}

export function useStartGoogleOauth(companyId: string) {
  return useMutation({
    mutationFn: async () =>
      (await googleMeuNegocioService.startOauth(companyId)).data,
  })
}

export function useDisconnectGoogle(companyId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (connectionId: string) =>
      googleMeuNegocioService.disconnect(companyId, connectionId),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.company.googleMeuNegocio(companyId),
      }),
  })
}

export function useGoogleLocations(companyId: string, connectionId?: string | null) {
  return useQuery({
    queryKey: ['company', 'google-locations', companyId, connectionId],
    enabled: Boolean(companyId && connectionId),
    queryFn: async () =>
      (
        await googleMeuNegocioService.locations(
          companyId,
          connectionId ?? ''
        )
      ).data,
  })
}

export function useGoogleAdsCustomers(
  companyId: string,
  connectionId?: string | null
) {
  return useQuery({
    queryKey: ['company', 'google-ads-customers', companyId, connectionId],
    enabled: Boolean(companyId && connectionId),
    queryFn: async () =>
      (
        await googleMeuNegocioService.adsCustomers(
          companyId,
          connectionId ?? ''
        )
      ).data,
  })
}

export function useSaveGoogleSelection(companyId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      connectionId: string
      locationId: string
      adsCustomerId?: string | null
    }) => googleMeuNegocioService.saveSelection(companyId, body),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.company.googleMeuNegocio(companyId),
      }),
  })
}

/** Só repete a consulta quando a falha pode ser passageira. */
function retryReport(failureCount: number, error: unknown) {
  if (failureCount >= 1) return false
  if (!axios.isAxiosError(error)) return true
  const action = (error.response?.data as { action?: string } | undefined)
    ?.action
  return !action || action === 'retry'
}

export function useGoogleBusinessProfileReport(
  companyId: string,
  startDate: string,
  endDate: string,
  enabled = true
) {
  return useQuery({
    queryKey: [
      'company',
      'google-profile-report',
      companyId,
      startDate,
      endDate,
    ],
    enabled: Boolean(companyId) && enabled,
    retry: retryReport,
    queryFn: async () =>
      (
        await googleMeuNegocioService.businessProfileReport(
          companyId,
          startDate,
          endDate
        )
      ).data,
  })
}

export function useGoogleAdsReport(
  companyId: string,
  startDate: string,
  endDate: string,
  enabled = true
) {
  return useQuery({
    queryKey: ['company', 'google-ads-report', companyId, startDate, endDate],
    enabled: Boolean(companyId) && enabled,
    retry: retryReport,
    queryFn: async () =>
      (
        await googleMeuNegocioService.googleAdsReport(
          companyId,
          startDate,
          endDate
        )
      ).data,
  })
}

export function useGoogleSearchKeywords(
  companyId: string,
  startMonth: string,
  endMonth: string,
  enabled = true
) {
  return useQuery({
    queryKey: [
      'company',
      'google-search-keywords',
      companyId,
      startMonth,
      endMonth,
    ],
    enabled: Boolean(companyId) && enabled,
    retry: retryReport,
    queryFn: async () =>
      (
        await googleMeuNegocioService.searchKeywords(
          companyId,
          startMonth,
          endMonth
        )
      ).data,
  })
}

export function useGoogleReviewAgent(companyId?: string, enabled = true) {
  return useQuery({
    queryKey: ['company', 'google-review-agent', companyId],
    enabled: Boolean(companyId) && enabled,
    retry: retryReport,
    queryFn: async () =>
      (await googleMeuNegocioService.reviewAgent(companyId ?? '')).data,
  })
}

export function useSaveGoogleReviewAgent(companyId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { enabled: boolean; tone?: string }) =>
      googleMeuNegocioService.saveReviewAgent(companyId, body),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ['company', 'google-review-agent', companyId],
      }),
  })
}

export function useGoogleReviews(companyId?: string, enabled = true) {
  return useQuery({
    queryKey: ['company', 'google-reviews', companyId],
    enabled: Boolean(companyId) && enabled,
    retry: retryReport,
    queryFn: async () =>
      (await googleMeuNegocioService.reviews(companyId ?? '')).data,
  })
}

export function useReplyGoogleReview(companyId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      reviewId,
      comment,
    }: {
      reviewId: string
      comment: string
    }) => googleMeuNegocioService.replyReview(companyId, reviewId, comment),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ['company', 'google-reviews', companyId],
      }),
  })
}

export function useDeleteGoogleReply(companyId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (reviewId: string) =>
      googleMeuNegocioService.deleteReply(companyId, reviewId),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ['company', 'google-reviews', companyId],
      }),
  })
}

export function useGooglePosts(companyId?: string, enabled = true) {
  return useQuery({
    queryKey: ['company', 'google-posts', companyId],
    enabled: Boolean(companyId) && enabled,
    retry: retryReport,
    queryFn: async () =>
      (await googleMeuNegocioService.posts(companyId ?? '')).data,
  })
}

export function useCreateGooglePost(companyId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: Parameters<typeof googleMeuNegocioService.createPost>[1]) =>
      googleMeuNegocioService.createPost(companyId, body),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ['company', 'google-posts', companyId],
      }),
  })
}

export function useDeleteGooglePost(companyId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (postId: string) =>
      googleMeuNegocioService.deletePost(companyId, postId),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ['company', 'google-posts', companyId],
      }),
  })
}
