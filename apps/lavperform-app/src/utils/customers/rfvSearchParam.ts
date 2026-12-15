/** Parâmetro da URL de Clientes que guarda os segmentos RFV selecionados. */
export const RFV_SEARCH_PARAM = 'rfv'

export function parseRfvParam(value: string | null): string[] {
  if (!value) return []
  const segments = value
    .split(',')
    .map((segment) => segment.trim())
    .filter(Boolean)
  return Array.from(new Set(segments))
}

export function serializeRfvParam(segmentations: string[]): string | null {
  return segmentations.length > 0 ? segmentations.join(',') : null
}

export function customersHrefForSegment(segmentation: string): string {
  return `/customers?${RFV_SEARCH_PARAM}=${encodeURIComponent(segmentation)}`
}
