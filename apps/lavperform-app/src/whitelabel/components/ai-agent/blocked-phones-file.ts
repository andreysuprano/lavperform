import Papa from 'papaparse'

export const BLOCKED_PHONES_ACCEPT =
  '.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

/** Começo de palavra que indica celular (preferido numa lista de WhatsApp). */
const MOBILE_PREFIXES = ['cel', 'whats', 'zap', 'wpp']
/** Começo de palavra que indica qualquer telefone. */
const PHONE_PREFIXES = ['tel', 'fone', 'phone', 'contato']

const UNREADABLE_FILE = 'Não foi possível ler o arquivo. Confira se é um .csv ou .xlsx válido.'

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
  // Compara pelo começo de cada palavra: "Cel." e "Tel" contam, "Cancelado" não.
  const headerWords = (rows[0] ?? []).map((cell) =>
    normalizeHeader(cell).split(/[^a-z0-9]+/).filter(Boolean),
  )
  const columnWith = (prefixes: string[]) =>
    headerWords.findIndex((words) =>
      words.some((word) => prefixes.some((prefix) => word.startsWith(prefix))),
    )
  const mobileColumn = columnWith(MOBILE_PREFIXES)
  const phoneColumn = mobileColumn === -1 ? columnWith(PHONE_PREFIXES) : mobileColumn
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
    try {
      return phoneCellsFromRows(await readSheet(file))
    } catch {
      // A biblioteca responde em inglês; quem usa a tela vê a mensagem em português.
      throw new Error(UNREADABLE_FILE)
    }
  }
  throw new Error('Formato não suportado. Envie um arquivo .csv ou .xlsx.')
}
