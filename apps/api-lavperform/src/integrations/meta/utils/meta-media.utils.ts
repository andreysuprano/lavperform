import { BadRequestException } from '@nestjs/common';
import {
  META_WHATSAPP_MEDIA_MAX_BYTES,
  MetaWhatsAppMediaKind,
} from './meta-media.constants';

export type MetaMediaHeaderFormat = 'IMAGE' | 'VIDEO' | 'DOCUMENT';

/**
 * Detecta o mime-type real pelos primeiros bytes do arquivo. Necessário
 * porque Firebase Storage costuma devolver `application/octet-stream`
 * mesmo para imagens válidas, o que faz a Meta recusar o upload.
 */
export function detectContentTypeFromMagicBytes(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }

  // GIF: 47 49 46 38 (GIF8)
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38
  ) {
    return 'image/gif';
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'image/webp';
  }

  // PDF: 25 50 44 46 ("%PDF")
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46
  ) {
    return 'application/pdf';
  }

  return null;
}

export function normalizeContentType(rawContentType: string | undefined): string {
  const cleaned = rawContentType?.split(';')[0]?.trim().toLowerCase();
  if (!cleaned) return 'image/jpeg';
  if (cleaned === 'image/jpg') return 'image/jpeg';
  return cleaned;
}

/**
 * Confia primeiro nos magic bytes; o header HTTP só vale quando o formato
 * não é reconhecido. `application/octet-stream` sem assinatura vira JPEG.
 */
export function resolveMediaContentType(
  fileBytes: Buffer,
  headerContentType: string | undefined,
): string {
  const detectedType = detectContentTypeFromMagicBytes(fileBytes);
  const normalizedHeader = normalizeContentType(headerContentType);
  return (
    detectedType ??
    (normalizedHeader === 'application/octet-stream'
      ? 'image/jpeg'
      : normalizedHeader)
  );
}

export function mediaKindFromContentType(
  contentType: string,
): MetaWhatsAppMediaKind | null {
  if (contentType.startsWith('image/')) return 'IMAGE';
  if (contentType.startsWith('video/')) return 'VIDEO';
  if (contentType.startsWith('audio/')) return 'AUDIO';
  if (contentType.startsWith('application/')) return 'DOCUMENT';
  return null;
}

export function getMediaMaxBytes(
  contentType: string,
  headerFormat?: MetaMediaHeaderFormat,
): number {
  if (headerFormat) {
    return META_WHATSAPP_MEDIA_MAX_BYTES[headerFormat];
  }
  const kind = mediaKindFromContentType(contentType);
  return META_WHATSAPP_MEDIA_MAX_BYTES[kind ?? 'IMAGE'];
}

export function formatBytesAsMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

/**
 * Recusa a mídia acima do limite do Cloud API antes do upload, com uma
 * mensagem que diz o tamanho e o limite. Sem isso a Meta devolve um erro
 * genérico e o usuário não sabe que o problema é o arquivo.
 */
export function assertMediaWithinMetaLimit(
  fileBytes: Buffer,
  contentType: string,
  headerFormat?: MetaMediaHeaderFormat,
): void {
  const maxBytes = getMediaMaxBytes(contentType, headerFormat);
  if (fileBytes.length <= maxBytes) return;

  const kind = headerFormat ?? mediaKindFromContentType(contentType) ?? 'IMAGE';
  throw new BadRequestException(
    `A mídia (${formatBytesAsMb(fileBytes.length)} MB) excede o limite da Meta para ${kind} ` +
      `(${formatBytesAsMb(maxBytes)} MB). Comprima ou escolha um arquivo menor.`,
  );
}

/**
 * Constrói um nome de arquivo seguro para enviar à Meta:
 *  - Decodifica caracteres percent-encoded (URLs do Supabase/Firebase
 *    costumam trazer `%2F` no path).
 *  - Remove caracteres especiais que a Meta rejeita.
 *  - Garante uma extensão coerente com o content-type: sem extensão, o
 *    endpoint /uploads responde 400.
 */
export function buildSafeMediaFileName(
  mediaUrl: string,
  contentType: string,
): string {
  const lastSegment = mediaUrl.split('?')[0].split('/').pop() ?? '';
  let decoded = lastSegment;
  try {
    decoded = decodeURIComponent(lastSegment);
  } catch {
    // Mantém o valor original se a URL estiver malformada.
  }

  const stem =
    decoded
      .split('/')
      .pop()!
      .replace(/[^a-zA-Z0-9._-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 64) || 'media';

  const expectedExt = extensionFromContentType(contentType);
  return stem.toLowerCase().endsWith(`.${expectedExt}`)
    ? stem
    : `${stem}.${expectedExt}`;
}

function extensionFromContentType(contentType: string): string {
  switch (contentType) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/gif':
      return 'gif';
    case 'video/mp4':
      return 'mp4';
    case 'application/pdf':
      return 'pdf';
    default:
      return 'bin';
  }
}
