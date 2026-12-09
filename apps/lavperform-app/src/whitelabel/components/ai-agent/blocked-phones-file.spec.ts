import { readSheet } from 'read-excel-file/browser'
import { describe, expect, it, vi } from 'vitest'

import { phoneCellsFromRows, readPhoneCells } from './blocked-phones-file'

vi.mock('read-excel-file/browser', () => ({
  readSheet: vi.fn(async () => [['Telefone'], [11999998888]]),
}))

describe('phoneCellsFromRows', () => {
  it('usa a coluna de telefone pelo cabeçalho e ignora o CPF', () => {
    expect(
      phoneCellsFromRows([
        ['Nome', 'CPF', 'Celular'],
        ['Ana', '12345678901', '(11) 99999-8888'],
        ['Bia', '98765432100', '41988887777'],
      ]),
    ).toEqual(['(11) 99999-8888', '41988887777'])
  })

  it('reconhece cabeçalho com maiúsculas e acento', () => {
    expect(phoneCellsFromRows([['Cliente', 'WhatsApp'], ['Ana', '11999998888']])).toEqual([
      '11999998888',
    ])
    expect(phoneCellsFromRows([['Nº', 'TELEFÔNE'], ['1', '11999998888']])).toEqual(['11999998888'])
  })

  it('reconhece nomes curtos de coluna e ignora o CPF', () => {
    expect(phoneCellsFromRows([['CPF', 'Cel.'], ['12345678901', '11999998888']])).toEqual([
      '11999998888',
    ])
    expect(phoneCellsFromRows([['CPF', 'Tel'], ['12345678901', '11999998888']])).toEqual([
      '11999998888',
    ])
    expect(phoneCellsFromRows([['CPF', 'Zap'], ['12345678901', '11999998888']])).toEqual([
      '11999998888',
    ])
  })

  it('não confunde palavras que só contêm as letras (Cancelado)', () => {
    expect(
      phoneCellsFromRows([['Cancelado', 'Telefone'], ['sim', '11999998888']]),
    ).toEqual(['11999998888'])
  })

  it('prefere celular ou whatsapp a telefone fixo', () => {
    expect(
      phoneCellsFromRows([
        ['Telefone fixo', 'Celular'],
        ['1133334444', '11999998888'],
      ]),
    ).toEqual(['11999998888'])
  })

  it('sem cabeçalho conhecido lê só a primeira coluna, inclusive a primeira linha', () => {
    expect(
      phoneCellsFromRows([
        ['11999998888', '12345678901'],
        ['41988887777', '98765432100'],
      ]),
    ).toEqual(['11999998888', '41988887777'])
  })

  it('converte número da planilha em texto e pula células vazias', () => {
    expect(phoneCellsFromRows([['telefone'], [11999998888], [null], [''], []])).toEqual([
      '11999998888',
    ])
  })
})

describe('readPhoneCells', () => {
  it('lê CSV do Excel pt-BR com ponto e vírgula e BOM', async () => {
    const file = new File(['\uFEFFNome;Celular\r\nAna;(11) 99999-8888\r\n'], 'lista.csv', {
      type: 'text/csv',
    })
    await expect(readPhoneCells(file)).resolves.toEqual(['(11) 99999-8888'])
  })

  it('lê .xlsx pela biblioteca', async () => {
    const file = new File(['x'], 'Lista.XLSX')
    await expect(readPhoneCells(file)).resolves.toEqual(['11999998888'])
  })

  it('troca o erro da biblioteca por uma mensagem em português', async () => {
    vi.mocked(readSheet).mockRejectedValueOnce(new Error('Invalid spreadsheet: no workbook'))
    await expect(readPhoneCells(new File(['x'], 'lista.xlsx'))).rejects.toThrow(
      'Não foi possível ler o arquivo. Confira se é um .csv ou .xlsx válido.',
    )
  })

  it('recusa outra extensão', async () => {
    await expect(readPhoneCells(new File(['x'], 'lista.xls'))).rejects.toThrow(
      'Formato não suportado. Envie um arquivo .csv ou .xlsx.',
    )
  })
})
