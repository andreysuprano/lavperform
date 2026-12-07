import { normalizeBrazilianWhatsAppPhone } from './normalize-brazilian-whatsapp-phone';

/** Separadores aceitos numa lista digitada: vírgula, ponto e vírgula, quebra de linha ou barra vertical. */
const SEPARATORS = /[,;|\r\n]+/;

/**
 * Padroniza uma lista de telefones para o formato gravado: só dígitos, com DDI.
 * Número brasileiro sem DDI recebe 55. Número com "+" de outro país fica com o DDI dele.
 * Remove repetidos e devolve à parte o que não é telefone.
 */
export function normalizePhoneList(input: string | readonly string[]): {
  phones: string[];
  invalid: string[];
} {
  const items = (typeof input === 'string' ? [input] : input)
    .flatMap((item) => item.split(SEPARATORS))
    .map((item) => item.trim())
    .filter((item) => item !== '');
  const phones: string[] = [];
  const invalid: string[] = [];
  for (const item of items) {
    const phone = normalizeOne(item);
    if (!phone) invalid.push(item);
    else if (!phones.includes(phone)) phones.push(phone);
  }
  return { phones, invalid };
}

function normalizeOne(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+') && !digits.startsWith('55')) {
    return digits.length >= 8 && digits.length <= 15 ? digits : null;
  }
  return normalizeBrazilianWhatsAppPhone(digits);
}

/**
 * Formas do mesmo número no WhatsApp: celular brasileiro chega com ou sem o nono dígito.
 */
function phoneVariants(value: string): string[] {
  const digits = value.split('@')[0].replace(/\D/g, '');
  if (!digits) return [];
  const normalized = normalizeBrazilianWhatsAppPhone(digits) ?? digits;
  const variants = new Set([digits, normalized]);
  if (normalized.startsWith('55')) {
    const ddd = normalized.slice(2, 4);
    const local = normalized.slice(4);
    if (local.length === 9 && local.startsWith('9')) variants.add(`55${ddd}${local.slice(1)}`);
    if (local.length === 8 && /^[6-9]/.test(local)) variants.add(`55${ddd}9${local}`);
  }
  return [...variants];
}

/** true quando algum dos identificadores do contato está na lista de bloqueados. */
export function isBlockedPhone(
  contact: readonly (string | null | undefined)[],
  blockedPhones: readonly string[] | null | undefined,
): boolean {
  if (!blockedPhones || blockedPhones.length === 0) return false;
  const blocked = new Set(blockedPhones.flatMap(phoneVariants));
  return contact.some((value) => !!value && phoneVariants(value).some((variant) => blocked.has(variant)));
}
