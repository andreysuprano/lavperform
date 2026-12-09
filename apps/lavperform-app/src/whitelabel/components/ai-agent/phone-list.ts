const SEPARATORS = /[,;|\r\n]+/

/**
 * Padroniza um telefone para dígitos com DDI, como o servidor grava.
 * Brasileiro sem DDI recebe 55; número com "+" de outro país fica com o DDI dele.
 */
function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '')
  if (raw.trim().startsWith('+') && !digits.startsWith('55')) {
    return digits.length >= 8 && digits.length <= 15 ? digits : null
  }
  // 10 ou 11 dígitos só podem ser DDD + número (com DDI seriam 12 ou 13), inclusive o DDD 55.
  const withCountry = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits
  return withCountry.startsWith('55') && (withCountry.length === 12 || withCountry.length === 13)
    ? withCountry
    : null
}

/** Lista padronizada e sem repetidos; o que não é telefone volta em invalid. */
export function normalizePhoneList(input: string | readonly string[]): {
  phones: string[]
  invalid: string[]
} {
  const items = (typeof input === 'string' ? [input] : input)
    .flatMap((item) => item.split(SEPARATORS))
    .map((item) => item.trim())
    .filter((item) => item !== '')
  const phones: string[] = []
  const invalid: string[] = []
  for (const item of items) {
    const phone = normalizePhone(item)
    if (!phone) invalid.push(item)
    else if (!phones.includes(phone)) phones.push(phone)
  }
  return { phones, invalid }
}

/** Mesmo limite da api e do lavai-agent (blockedPhones). */
export const MAX_BLOCKED_PHONES = 2000

/** Quantos números a lista de bloqueados mostra por página. */
export const BLOCKED_PHONES_PAGE_SIZE = 50

const onlyDigits = (value: string) => value.replace(/\D/g, '')

/**
 * Máscara de digitação com DDD: (11) 9999-9999 ou (11) 99999-9999.
 * Número colado com "+55" perde o DDI e recebe a máscara; outro "+DDI" fica como foi digitado.
 */
export function maskBrPhone(value: string): string {
  if (value.trim().startsWith('+')) {
    const international = onlyDigits(value)
    // trimStart: o espaço digitado entre os blocos do número estrangeiro precisa ficar.
    if (!international.startsWith('55') || international.length <= 2) return value.trimStart()
    return maskBrPhone(international.slice(2))
  }
  const digits = onlyDigits(value).slice(0, 11)
  if (!digits) return ''
  if (digits.length <= 2) return `(${digits}`
  const ddd = digits.slice(0, 2)
  const rest = digits.slice(2)
  if (rest.length <= 4) return `(${ddd}) ${rest}`
  const split = rest.length === 9 ? 5 : 4
  return `(${ddd}) ${rest.slice(0, split)}-${rest.slice(split)}`
}

/** Celular brasileiro com o nono dígito vira a forma sem ele, para comparar. */
function identityKey(phone: string): string {
  const digits = onlyDigits(phone)
  const match = /^55(\d{2})9(\d{8})$/.exec(digits)
  return match ? `55${match[1]}${match[2]}` : digits
}

/** Mesmo número com ou sem o nono dígito conta como o mesmo. */
export function isSamePhone(a: string, b: string): boolean {
  return identityKey(a) === identityKey(b)
}

/**
 * Do mais recente ao mais antigo (a lista guarda a ordem de inclusão), filtrado pelos
 * dígitos buscados. Um número completo também acha o mesmo celular com ou sem o nono dígito.
 */
export function searchBlockedPhones(values: string[], query: string): string[] {
  const newestFirst = [...values].reverse()
  const digits = onlyDigits(query)
  if (!digits) return newestFirst
  const full = normalizePhoneList([query]).phones[0]
  return newestFirst.filter(
    (phone) => phone.includes(digits) || (full !== undefined && isSamePhone(phone, full)),
  )
}

export interface BlockedPhonesImport {
  /** Números novos, padronizados, na ordem em que vieram. */
  added: string[]
  /** Quantos já estavam na lista ou se repetiam entre os novos. */
  duplicates: number
  /** Células com dígitos que não formam um telefone. */
  invalid: string[]
}

/** Separa, de células lidas de um arquivo, o que entra na lista. Célula sem dígitos é ignorada. */
export function mergeBlockedPhones(existing: string[], cells: string[]): BlockedPhonesImport {
  const seen = new Set(existing.map(identityKey))
  const result: BlockedPhonesImport = { added: [], duplicates: 0, invalid: [] }
  for (const raw of cells) {
    const cell = raw.trim()
    if (!/\d/.test(cell)) continue
    const phone = normalizePhoneList([cell]).phones[0]
    if (!phone) {
      result.invalid.push(cell)
      continue
    }
    const key = identityKey(phone)
    if (seen.has(key)) {
      result.duplicates += 1
      continue
    }
    seen.add(key)
    result.added.push(phone)
  }
  return result
}

/** "5511999998888" → "+55 (11) 99999-8888". Outros formatos aparecem com "+" e os dígitos. */
export function formatPhone(phone: string): string {
  const match = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(phone)
  if (!match) return `+${phone}`
  return `+55 (${match[1]}) ${match[2]}-${match[3]}`
}
