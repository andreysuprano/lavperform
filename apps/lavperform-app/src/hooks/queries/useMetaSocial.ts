import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'

import {
  type CreateMetaPostsBody,
  type MetaPost,
  metaSocialService,
  type UpdateMetaPostBody,
} from '@/services/metaSocial.service'

const root = (companyId: string) => ['company', 'meta-social', companyId]
const key = (companyId: string, ...rest: string[]) => [
  ...root(companyId),
  ...rest,
]

function retry(failureCount: number, error: unknown) {
  if (failureCount >= 1) return false
  if (!axios.isAxiosError(error)) return true
  if (error.response?.status === 404) return false
  const action = (error.response?.data as { action?: string } | undefined)
    ?.action
  return !action || action === 'retry'
}

/** Acompanha posts que estão saindo ou prestes a sair. */
export function pollInterval(posts: MetaPost[], now = Date.now()) {
  const active = posts.some(
    (post) =>
      post.status === 'PUBLISHING' ||
      (post.status === 'SCHEDULED' &&
        post.scheduledAt !== null &&
        Math.abs(new Date(post.scheduledAt).getTime() - now) < 5 * 60_000)
  )
  return active ? 5_000 : false
}

const fresh = { refetchOnMount: true, retry, staleTime: 30_000 }

export function useMetaSocialAvailability(companyId?: string) {
  return useQuery({
    queryKey: ['company', 'meta-social-availability', companyId ?? ''],
    enabled: Boolean(companyId),
    retry: false,
    staleTime: 10 * 60_000,
    queryFn: async () =>
      (await metaSocialService.availability(companyId ?? '')).data,
  })
}

export function useMetaSocialStatus(companyId: string, enabled = true) {
  return useQuery({
    ...fresh,
    queryKey: key(companyId, 'status'),
    enabled: Boolean(companyId) && enabled,
    queryFn: async () => (await metaSocialService.status(companyId)).data,
  })
}

export function useMetaPosts(companyId: string, enabled = true) {
  return useQuery({
    ...fresh,
    queryKey: key(companyId, 'posts'),
    enabled: Boolean(companyId) && enabled,
    refetchInterval: (query) => pollInterval(query.state.data ?? []),
    queryFn: async () => (await metaSocialService.posts(companyId)).data,
  })
}

export function useMetaPost(companyId: string, postId: string, enabled = true) {
  return useQuery({
    ...fresh,
    queryKey: key(companyId, 'post', postId),
    enabled: Boolean(companyId && postId) && enabled,
    refetchInterval: (query) =>
      pollInterval(query.state.data ? [query.state.data] : []),
    queryFn: async () => (await metaSocialService.post(companyId, postId)).data,
  })
}

export function useMetaMedia(companyId: string, enabled = true) {
  return useQuery({
    ...fresh,
    queryKey: key(companyId, 'media'),
    enabled: Boolean(companyId) && enabled,
    queryFn: async () => (await metaSocialService.media(companyId)).data,
  })
}

function useInvalidate(companyId: string) {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: root(companyId) })
}

export function useStartMetaOauth(companyId: string) {
  return useMutation({
    mutationFn: async () =>
      (await metaSocialService.startOauth(companyId)).data,
  })
}

export function useDisconnectMeta(companyId: string) {
  const invalidate = useInvalidate(companyId)
  return useMutation({
    mutationFn: (connectionId: string) =>
      metaSocialService.disconnect(companyId, connectionId),
    onSuccess: invalidate,
  })
}

export function useSaveMetaSelection(companyId: string) {
  const invalidate = useInvalidate(companyId)
  return useMutation({
    mutationFn: (facebookPageId: string) =>
      metaSocialService.saveSelection(companyId, facebookPageId),
    onSuccess: invalidate,
  })
}

export function useUploadMetaMedia(companyId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (file: File) =>
      (await metaSocialService.uploadMedia(companyId, file)).data,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: key(companyId, 'media') }),
  })
}

export function useCreateMetaPosts(companyId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: CreateMetaPostsBody) =>
      (await metaSocialService.createPosts(companyId, body)).data,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: key(companyId, 'posts') }),
  })
}

export type MetaPostAction =
  | { kind: 'update'; body: UpdateMetaPostBody }
  | { kind: 'publish' }
  | { kind: 'cancel' }
  | { kind: 'delete' }

export function useMetaPostAction(companyId: string, postId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (action: MetaPostAction): Promise<MetaPost | null> => {
      if (action.kind === 'delete') {
        await metaSocialService.deletePost(companyId, postId)
        return null
      }
      const response =
        action.kind === 'update'
          ? await metaSocialService.updatePost(companyId, postId, action.body)
          : action.kind === 'publish'
            ? await metaSocialService.publishPost(companyId, postId)
            : await metaSocialService.cancelPost(companyId, postId)
      return response.data
    },
    onSuccess: (post) => {
      if (post) queryClient.setQueryData(key(companyId, 'post', postId), post)
      return queryClient.invalidateQueries({
        queryKey: key(companyId, 'posts'),
      })
    },
  })
}
