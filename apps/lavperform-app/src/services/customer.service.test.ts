import { describe, expect, it, vi } from 'vitest'

import { client } from './client'
import { customerService } from './customer.service'

describe('bulkDeleteCustomers', () => {
  it('divide seleções grandes em lotes e soma o resultado', async () => {
    const post = vi.spyOn(client, 'post').mockImplementation(
      async (_url, body: any) =>
        ({
          data: { deleted: body.customerIds.length - 1, skippedWithMessages: 1 },
        }) as any
    )
    const ids = Array.from({ length: 2500 }, (_, i) => `c${i}`)

    const { data } = await customerService.bulkDeleteCustomers('company-1', ids)

    expect(post.mock.calls.map(([, body]: any) => body.customerIds.length)).toEqual([
      1000, 1000, 500,
    ])
    expect(data).toEqual({ deleted: 2497, skippedWithMessages: 3 })
  })
})
