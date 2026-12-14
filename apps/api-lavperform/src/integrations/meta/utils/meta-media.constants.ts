/**
 * Limites oficiais do WhatsApp Cloud API para upload de mídia.
 * @see https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media
 */
export const META_WHATSAPP_MEDIA_MAX_BYTES = {
  IMAGE: 5 * 1024 * 1024,
  VIDEO: 16 * 1024 * 1024,
  DOCUMENT: 100 * 1024 * 1024,
  AUDIO: 16 * 1024 * 1024,
  STICKER: 100 * 1024,
} as const;

export type MetaWhatsAppMediaKind = keyof typeof META_WHATSAPP_MEDIA_MAX_BYTES;

/** Timeout generoso para download/upload de mídia (arquivos grandes / redes lentas). */
export const META_MEDIA_HTTP_TIMEOUT_MS = 120_000;
