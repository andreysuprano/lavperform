import assert from 'node:assert/strict'
import { it } from 'node:test'
import { LaundryKitClientCatalog } from './laundrykit-client-catalog.ts'

const client = (userId: string, name: string, cpf: string) => ({
  ID: `STORE_ID_1.${cpf}`,
  USER_ID: userId,
  USER: { USER_ID: userId, Details: { Name: name, Identifier: cpf } },
})

it('não junta clientes cujo ID começa com o mesmo prefixo', () => {
  const catalog = LaundryKitClientCatalog.fromClients([
    client('TOTEM_419367_1', 'Ana', '11111111111'),
    client('TOTEM_419367_2', 'Caio', '22222222222'),
  ])
  assert.equal(catalog.size, 2)
  assert.equal(catalog.resolveCustomer({ OP_ID: 'T1', USER_ID: 'TOTEM_419367_1' }).name, 'Ana')
})

it('ignora o sufixo de data do ID antigo', () => {
  const uuid = 'e2481a0d-214d-434a-be4b-b5b56a1c237e'
  const catalog = LaundryKitClientCatalog.fromClients([
    client(`${uuid}_1780761756720`, 'Gabi', '33333333333'),
  ])
  assert.equal(catalog.resolveCustomer({ OP_ID: 'T1', USER_ID: uuid }).name, 'Gabi')
})

it('usa o CPF da venda quando o ID se repete em pessoas diferentes', () => {
  const catalog = LaundryKitClientCatalog.fromClients([
    client('TOTEM', 'Ana', '11111111111'),
    client('TOTEM', 'Caio', '22222222222'),
  ])
  const customer = catalog.resolveCustomer({
    OP_ID: 'T1',
    USER_ID: 'TOTEM',
    USER_IDENTIFIER: '11111111111',
  })
  assert.equal(customer.name, 'Ana')
})
