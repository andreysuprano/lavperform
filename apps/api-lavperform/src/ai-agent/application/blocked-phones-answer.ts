import { BadRequestException } from '@nestjs/common';

/** Pergunta opcional do assistente: não entra na ficha do prompt, vai para os filtros do agente. */
export const BLOCKED_PHONES_KEY = 'blockedPhones';

export const NO_BLOCKED_PHONES = 'Não tem';

const ABSENT = new Set(['', 'não tem', 'nao tem', 'não se aplica', 'nao se aplica', 'nenhum', 'não', 'nao']);
const SEPARATORS = /[,;|\r\n]+/;

/**
 * Padroniza um telefone para dígitos com DDI. Brasileiro sem DDI recebe 55;
 * número com "+" de outro país fica com o DDI dele. Devolve null quando não é telefone.
 */
function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (raw.trim().startsWith('+') && !digits.startsWith('55')) {
    return digits.length >= 8 && digits.length <= 15 ? digits : null;
  }
  const withCountry =
    !digits.startsWith('55') && (digits.length === 10 || digits.length === 11) ? `55${digits}` : digits;
  return withCountry.startsWith('55') && (withCountry.length === 12 || withCountry.length === 13)
    ? withCountry
    : null;
}

/** Lista de telefones da resposta, já padronizada e sem repetidos. Vazia quando a resposta é "Não tem". */
export function blockedPhonesFrom(answer: string | null | undefined): string[] {
  const value = (answer ?? '').trim();
  if (ABSENT.has(value.toLowerCase())) return [];
  const phones: string[] = [];
  for (const item of value.split(SEPARATORS)) {
    const phone = normalizePhone(item);
    if (phone && !phones.includes(phone)) phones.push(phone);
  }
  return phones;
}

/**
 * Valor gravado na ficha: lista CSV padronizada ("5511999998888,5541988887777") ou "Não tem".
 * Recusa quando algum item não é telefone, para a pessoa corrigir antes de seguir.
 */
export function blockedPhonesAnswer(answer: string): string {
  const value = answer.trim();
  if (ABSENT.has(value.toLowerCase())) return NO_BLOCKED_PHONES;
  const invalid = value
    .split(SEPARATORS)
    .map((item) => item.trim())
    .filter((item) => item !== '' && normalizePhone(item) === null);
  if (invalid.length > 0) {
    throw new BadRequestException(
      `Número inválido: ${invalid.join(', ')}. Use DDD e número, separados por vírgula.`,
    );
  }
  const phones = blockedPhonesFrom(value);
  return phones.length > 0 ? phones.join(',') : NO_BLOCKED_PHONES;
}
