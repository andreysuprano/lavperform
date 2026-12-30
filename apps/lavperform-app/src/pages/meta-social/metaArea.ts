import axios from 'axios'

import { toaster } from '@/components/ui/toaster'

export const META_ROUTES = {
  connection: '/redes-sociais',
  posts: '/redes-sociais/posts',
  composer: '/redes-sociais/posts/novo',
  calendar: '/redes-sociais/calendario',
  post: (id: string) => `/redes-sociais/posts/${id}`,
  postsWithStatus: (status: string) => `/redes-sociais/posts?status=${status}`,
  composerOn: (day: string) => `/redes-sociais/posts/novo?dia=${day}`,
  duplicate: (id: string) => `/redes-sociais/posts/novo?de=${id}`,
}

export const META_BLUE = '#0866FF'
export const BRAND = '#093A58'

export type MetaErrorAction = 'retry' | 'connection' | 'none'

type ErrorData = {
  message?: string | string[]
  code?: string
  action?: MetaErrorAction
}

const errorData = (error: unknown) =>
  axios.isAxiosError(error)
    ? (error.response?.data as ErrorData | undefined)
    : undefined

export function metaErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const data = errorData(error)
    const status = error.response?.status ?? 0
    if (status === 413 && !data?.code) {
      return 'O arquivo é grande demais. Envie um arquivo de até 100 MB.'
    }
    if (status >= 500 && !data?.code) return fallback
    // Listas vêm da validação automática, em inglês.
    if (Array.isArray(data?.message)) {
      return 'Confira os campos preenchidos e tente de novo.'
    }
    return typeof data?.message === 'string' && data.message
      ? data.message
      : fallback
  }
  return error instanceof Error && error.message ? error.message : fallback
}

export const metaErrorAction = (error: unknown): MetaErrorAction =>
  errorData(error)?.action ?? 'retry'

export const notify = (title: string, type: 'success' | 'error' = 'success') =>
  toaster.create({ title, type })
