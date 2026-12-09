import Papa from 'papaparse'

export const BLOCKED_PHONES_ACCEPT =
  '.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

const PHONE_HEADERS = ['telefone', 'celular', 'whatsapp', 'fone', 'phone']

function cellText(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value).trim()
}

function normalizeHeader(value: unknown): string {
  return cellText(value)
    .replace(/^\uFEFF/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/**
 * Escolhe as células de telefone de uma planilha.
 * Com uma coluna de telefone no cabeçalho, lê só ela (sem o cabeçalho).
 * Sem cabeçalho conhecido, lê a primeira coluna de todas as linhas.
 * Assim CPF e outros números de outras colunas não entram como telefone.
 */
export function phoneCellsFromRows(rows: unknown[][]): string[] {
  const header = (rows[0] ?? []).map(normalizeHeader)
  const phoneColumn = header.findIndex((name) =>
    PHONE_HEADERS.some((keyword) => name.includes(keyword)),
  )
  const column = phoneColumn === -1 ? 0 : phoneColumn
  const dataRows = phoneColumn === -1 ? rows : rows.slice(1)
  return dataRows.map((row) => cellText(row?.[column])).filter((cell) => cell !== '')
}

/** Lê um .csv ou .xlsx (primeira aba) e devolve as células de telefone. */
export async function readPhoneCells(file: File): Promise<string[]> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.csv')) {
    const result = Papa.parse<string[]>(await file.text(), { skipEmptyLines: true })
    return phoneCellsFromRows(result.data)
  }
  if (name.endsWith('.xlsx')) {
    const { readSheet } = await import('read-excel-file/browser')
    return phoneCellsFromRows(await readSheet(file))
  }
  throw new Error('Formato não suportado. Envie um arquivo .csv ou .xlsx.')
}
