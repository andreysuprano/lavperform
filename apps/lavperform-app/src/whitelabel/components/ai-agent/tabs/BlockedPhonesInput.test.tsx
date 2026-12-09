import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'

import { BlockedPhonesInput } from './BlockedPhonesInput'

const { readPhoneCells } = vi.hoisted(() => ({ readPhoneCells: vi.fn() }))

vi.mock('../blocked-phones-file', () => ({
  BLOCKED_PHONES_ACCEPT: '.csv,.xlsx',
  readPhoneCells,
}))

const phones = (n: number) => Array.from({ length: n }, (_, i) => `55119${String(i).padStart(8, '0')}`)

function renderInput(initial: string[]) {
  const onChange = vi.fn()
  function Harness() {
    const [values, setValues] = useState(initial)
    return (
      <BlockedPhonesInput
        onChange={(next) => {
          onChange(next)
          setValues(next)
        }}
        values={values}
      />
    )
  }
  render(
    <Provider>
      <Harness />
    </Provider>,
  )
  return { onChange }
}

const chips = () => within(screen.getByRole('list', { name: 'Telefones bloqueados' })).getAllByRole('listitem')
const phoneField = () => screen.getByPlaceholderText('(11) 99999-9999')
const searchField = () => screen.getByPlaceholderText('Buscar na lista, ex.: 99999-0000')

async function importCells(cells: string[]) {
  readPhoneCells.mockResolvedValueOnce(cells)
  const input = document.querySelector('input[type="file"]') as HTMLInputElement
  fireEvent.change(input, { target: { files: [new File(['x'], 'lista.csv')] } })
}

describe('BlockedPhonesInput', () => {
  afterEach(() => {
    cleanup()
    readPhoneCells.mockReset()
  })

  it('adiciona pelo campo e mostra o novo primeiro', () => {
    const { onChange } = renderInput(['5511999990001'])
    fireEvent.change(phoneField(), { target: { value: '41988887777' } })
    fireEvent.keyDown(phoneField(), { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith(['5511999990001', '5541988887777'])
    expect(chips()[0]).toHaveTextContent('+55 (41) 98888-7777')
  })

  it('recusa repetido sem o nono dígito', () => {
    const { onChange } = renderInput(['5511999998888'])
    fireEvent.change(phoneField(), { target: { value: '1199998888' } })
    fireEvent.keyDown(phoneField(), { key: 'Enter' })
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByText('+55 (11) 99999-8888 já está na lista.')).toBeInTheDocument()
  })

  it('aceita número colado com +55', () => {
    const { onChange } = renderInput([])
    fireEvent.change(phoneField(), { target: { value: '+55 11 99999-8888' } })
    fireEvent.keyDown(phoneField(), { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith(['5511999998888'])
  })

  it('guarda número estrangeiro colado com +', () => {
    const { onChange } = renderInput([])
    fireEvent.change(phoneField(), { target: { value: '+1 415 555 1234' } })
    fireEvent.keyDown(phoneField(), { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith(['14155551234'])
  })

  it('apaga o resumo quando a lista é recarregada de fora (depois de salvar)', async () => {
    readPhoneCells.mockResolvedValueOnce(['41988887777'])
    const { rerender } = render(
      <Provider>
        <BlockedPhonesInput onChange={() => {}} values={['5511999998888']} />
      </Provider>,
    )
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File(['x'], 'lista.csv')] } })
    expect(await screen.findByText(/Clique em Salvar filtros/)).toBeInTheDocument()
    rerender(
      <Provider>
        <BlockedPhonesInput onChange={() => {}} values={['5511999998888', '5541988887777']} />
      </Provider>,
    )
    expect(screen.queryByText(/Clique em Salvar filtros/)).not.toBeInTheDocument()
  })

  it('recusa número inválido', () => {
    const { onChange } = renderInput([])
    fireEvent.change(phoneField(), { target: { value: '1234' } })
    fireEvent.keyDown(phoneField(), { key: 'Enter' })
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByText('Informe DDD + número, ex.: (11) 99999-9999.')).toBeInTheDocument()
  })

  it('importa e resume', async () => {
    const { onChange } = renderInput(['5511999998888'])
    await importCells(['11999998888', '41988887777', '123'])
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(['5511999998888', '5541988887777']))
    expect(
      screen.getByText(
        '1 número adicionado · 1 já estava na lista · 1 inválido ignorado (123). Clique em Salvar filtros para aplicar.',
      ),
    ).toBeInTheDocument()
  })

  it('avisa quando o arquivo não tem telefone', async () => {
    const { onChange } = renderInput([])
    await importCells(['Nome', 'Maria'])
    expect(await screen.findByText('Nenhum telefone encontrado no arquivo.')).toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('mostra o erro de leitura do arquivo', async () => {
    renderInput([])
    readPhoneCells.mockRejectedValueOnce(new Error('Formato não suportado. Envie um arquivo .csv ou .xlsx.'))
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File(['x'], 'lista.xls')] } })
    expect(
      await screen.findByText('Formato não suportado. Envie um arquivo .csv ou .xlsx.'),
    ).toBeInTheDocument()
  })

  it('não importa nada quando passa de 2000', async () => {
    const { onChange } = renderInput(phones(1999))
    await importCells(['41988887777', '41988886666'])
    expect(
      await screen.findByText(
        'O arquivo traria 2 números novos, mas a lista aceita até 2000 (cabem mais 1). Nada foi importado.',
      ),
    ).toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('pagina de 50 em 50, mais recentes primeiro', () => {
    const list = phones(51)
    renderInput(list)
    expect(chips()).toHaveLength(50)
    expect(chips()[0]).toHaveTextContent('+55 (11) 90000-0050')
    fireEvent.click(screen.getByRole('button', { name: 'Próxima página' }))
    expect(chips()).toHaveLength(1)
    expect(chips()[0]).toHaveTextContent('+55 (11) 90000-0000')
  })

  it('volta uma página ao remover o único número da última', () => {
    renderInput(phones(51))
    fireEvent.click(screen.getByRole('button', { name: 'Próxima página' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remover +55 (11) 90000-0000' }))
    expect(chips()).toHaveLength(50)
    expect(screen.getByText('Página 1 de 1')).toBeInTheDocument()
  })

  it('busca encontra pelo número sem máscara', () => {
    renderInput(['5511999990001', '5541988887777', '5511999998888'])
    fireEvent.change(searchField(), { target: { value: '41988' } })
    expect(chips()).toHaveLength(1)
    expect(chips()[0]).toHaveTextContent('+55 (41) 98888-7777')
    expect(screen.getByText('1 encontrado de 3')).toBeInTheDocument()
  })

  it('avisa quando a busca não encontra nada', () => {
    renderInput(['5511999990001'])
    fireEvent.change(searchField(), { target: { value: '7777' } })
    expect(screen.getByText('Nenhum número da lista corresponde a “7777”.')).toBeInTheDocument()
  })
})
