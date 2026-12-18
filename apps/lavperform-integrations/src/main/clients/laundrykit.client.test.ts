import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { it } from 'node:test'
import { fetchLaundrykitClientCatalog } from '../mappers/laundrykit-client-catalog.ts'
import { fetchLaundrykitOperations } from './laundrykit-operations.client.ts'

type Data = Record<string, unknown>

async function withServer(
  reply: (data: Data) => unknown,
  run: (args: Parameters<typeof fetchLaundrykitOperations>[0], calls: Data[]) => Promise<void>,
): Promise<void> {
  const calls: Data[] = []
  const server = createServer((request, response) => {
    let body = ''
    request.on('data', (chunk) => (body += chunk))
    request.on('end', () => {
      const data = JSON.parse(body).DATA as Data
      calls.push(data)
      response.setHeader('Content-Type', 'application/json')
      response.end(JSON.stringify(reply(data)))
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  try {
    await run(
      { laundrykitUrl: `http://127.0.0.1:${port}`, accessToken: 't', storeId: 'S', fetchRetries: 1 },
      calls,
    )
  } finally {
    server.closeAllConnections()
    server.close()
  }
}

const client = (id: string, cpf: string) => ({
  ID: `S.${cpf}`,
  USER_ID: id,
  USER: { Details: { Name: id, Identifier: cpf, Cellphone: '31911111111', CellphoneCode: '55' } },
})

it('busca todas as páginas de clientes', async () => {
  await withServer(
    (data) =>
      data.LAST_EVALUATED_KEY_CLIENT_ID === 'p2'
        ? { clients: [client('B', '22222222222')] }
        : { clients: [client('A', '11111111111')], LAST_EVALUATED_KEY_CLIENT_ID: 'p2' },
    async (args, calls) => {
      const catalog = await fetchLaundrykitClientCatalog(args)
      assert.equal(catalog.size, 2)
      assert.equal(catalog.resolveCustomer({ OP_ID: 'T1', USER_ID: 'B' }).phone, '5531911111111')
      assert.equal(calls.length, 2)
    },
  )
})

it('busca todas as páginas de vendas do dia', async () => {
  await withServer(
    (data) =>
      data.LAST_EVALUATED_KEY_OP_ID === 'T1' && data.LAST_EVALUATED_KEY_TIMESTAMP === 10
        ? { operations: [{ OP_ID: 'T2' }] }
        : {
            operations: [{ OP_ID: 'T1' }],
            LAST_EVALUATED_KEY_OP_ID: 'T1',
            LAST_EVALUATED_KEY_TIMESTAMP: 10,
          },
    async (args) => {
      const operations = await fetchLaundrykitOperations(args, 0, 99)
      assert.deepEqual(operations.map((operation) => operation.OP_ID), ['T1', 'T2'])
    },
  )
})

it('para com erro se a Laundry Kit repetir a mesma página', async () => {
  await withServer(
    () => ({ clients: [], LAST_EVALUATED_KEY_CLIENT_ID: 'p2' }),
    async (args) => {
      await assert.rejects(fetchLaundrykitClientCatalog(args), /repetiu a página/)
    },
  )
})
