const TRANSLATED = '(Translated by Google)';
const ORIGINAL = '(Original)';

/**
 * O Google junta ao texto da avaliação uma tradução automática, em um de
 * dois formatos:
 *   "<original>\n\n(Translated by Google)\n<tradução>"
 *   "(Translated by Google) <tradução>\n\n(Original)\n<original>"
 * Mantém apenas o texto escrito pelo autor.
 */
export function originalReviewText<T>(text: T): T | string {
  if (typeof text !== 'string') return text;
  const marker = text.indexOf(TRANSLATED);
  if (marker === -1) return text;

  const before = text.slice(0, marker).trim();
  if (before) return before;

  const rest = text.slice(marker + TRANSLATED.length);
  const originalMarker = rest.indexOf(ORIGINAL);
  if (originalMarker === -1) return text;
  return rest.slice(originalMarker + ORIGINAL.length).trim() || text;
}

export function withOriginalReviewText<T>(review: T): T {
  if (!review || typeof review !== 'object') return review;
  const clean = { ...review } as Record<string, unknown>;
  for (const key of ['comment', 'replyComment']) {
    if (key in clean) clean[key] = originalReviewText(clean[key]);
  }
  return clean as T;
}
