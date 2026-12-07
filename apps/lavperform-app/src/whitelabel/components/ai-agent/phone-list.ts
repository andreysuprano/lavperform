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
  const withCountry =
    !digits.startsWith('55') && (digits.length === 10 || digits.length === 11) ? `55${digits}` : digits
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

/** "5511999998888" → "+55 (11) 99999-8888". Outros formatos aparecem com "+" e os dígitos. */
export function formatPhone(phone: string): string {
  const match = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(phone)
  if (!match) return `+${phone}`
  return `+55 (${match[1]}) ${match[2]}-${match[3]}`
}
