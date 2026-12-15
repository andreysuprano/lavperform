import { QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { queryClient } from '@/lib/react-query'

import { useBulkDeleteCustomers, useCustomers, useDeleteCustomer } from './useCustomers'

const api = vi.hoisted(() => ({ ids: [] as string[] }))

vi.mock('@/services', () => ({
  customerService: {
    listCustomers: async () => ({
      data: { items: api.ids.map((id) => ({ id })), meta: {} },
    }),
    deleteCustomer: async (_companyId: string, customerId: string) => {
      api.ids = api.ids.filter((id) => id !== customerId)
    },
    bulkDeleteCustomers: async (_companyId: string, customerIds: string[]) => {
      api.ids = api.ids.filter((id) => !customerIds.includes(id))
      return { data: { deleted: customerIds.length, skippedWithMessages: 0 } }
    },
  },
}))

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
)

/** Abre a listagem (como o editor de listas personalizadas) e devolve os ids exibidos. */
async function openListing() {
  const view = renderHook(() => useCustomers('company-1', { page: 1, limit: 50 }), {
    wrapper,
  })
  await waitFor(() => expect(view.result.current.isSuccess).toBe(true))
  const ids = view.result.current.data?.items.map((item) => item.id)
  view.unmount()
  return ids
}

describe('cache da listagem de clientes após exclusão', () => {
  beforeEach(() => {
    api.ids = ['c1', 'c2', 'c3']
  })

  afterEach(() => {
    cleanup()
    queryClient.clear()
  })

  it('não reexibe cliente excluído ao reabrir uma listagem já visitada', async () => {
    expect(await openListing()).toEqual(['c1', 'c2', 'c3'])

    const { result } = renderHook(() => useDeleteCustomer(), { wrapper })
    await act(() =>
      result.current.mutateAsync({ companyId: 'company-1', customerId: 'c2' })
    )

    expect(await openListing()).toEqual(['c1', 'c3'])
  })

  it('não reexibe clientes excluídos em massa', async () => {
    await openListing()

    const { result } = renderHook(() => useBulkDeleteCustomers(), { wrapper })
    await act(() =>
      result.current.mutateAsync({
        companyId: 'company-1',
        customerIds: ['c1', 'c2'],
      })
    )

    expect(await openListing()).toEqual(['c3'])
  })
})
