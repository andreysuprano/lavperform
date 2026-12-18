import axios from 'axios'

export interface LaundryKitRouteArgs {
  laundrykitUrl: string
  accessToken: string
  storeId: string
  fetchRetries: number
  onRetry?: (message: string) => void
}

export function normalizeAccessToken(rawToken: string): string {
  return rawToken.trim().replace(/^Bearer\s+/i, '')
}

export function buildLaundrykitHeaders(accessToken: string): Record<string, string> {
  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${normalizeAccessToken(accessToken)}`,
    Origin: 'https://www.laundrykit-dash.com',
    Referer: 'https://www.laundrykit-dash.com/',
    'User-Agent':
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36',
  }
}

function formatAxiosError(error: unknown): string {
  if (!axios.isAxiosError(error)) {
    return String(error)
  }
  const status = error.response?.status
  const statusText = error.response?.statusText
  const body = error.response?.data ?? error.message
  const statusLabel = status
    ? `HTTP ${status}${statusText ? ` ${statusText}` : ''}`
    : 'sem status HTTP'
  return `${statusLabel}: ${
    typeof body === 'string' ? body : JSON.stringify(body)
  }`
}

function isRetryableFetchError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false
  const status = error.response?.status
  if (status === 429) return true
  if (status !== undefined && status >= 500) return true
  return (
    error.code === 'ECONNABORTED' ||
    error.code === 'ECONNRESET' ||
    error.code === 'ETIMEDOUT'
  )
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function postLaundrykitRoute<T>(
  args: LaundryKitRouteArgs,
  body: Record<string, unknown>,
): Promise<T> {
  let lastError: unknown

  for (let attempt = 1; attempt <= args.fetchRetries; attempt += 1) {
    try {
      const response = await axios.post<T>(args.laundrykitUrl, body, {
        timeout: 120_000,
        headers: buildLaundrykitHeaders(args.accessToken),
        validateStatus: (status) => status >= 200 && status < 300,
      })
      return response.data
    } catch (error) {
      lastError = error

      if (attempt < args.fetchRetries && isRetryableFetchError(error)) {
        const waitMs = 1000 * attempt
        args.onRetry?.(
          `Tentativa ${attempt}/${args.fetchRetries} falhou (${formatAxiosError(
            error,
          )}). Retentando em ${waitMs}ms...`,
        )
        await sleep(waitMs)
        continue
      }

      throw error
    }
  }

  throw lastError
}

const MAX_PAGES = 1000

/**
 * A Laundry Kit responde em páginas: enquanto houver mais dados, devolve os
 * campos LAST_EVALUATED_KEY_*, que precisam voltar no DATA da próxima consulta.
 */
export async function postLaundrykitPages<T extends object>(
  args: LaundryKitRouteArgs,
  functionName: string,
  data: Record<string, unknown>,
  cursorFields: string[],
): Promise<T[]> {
  const pages: T[] = []
  const seen = new Set<string>()
  let cursor: Record<string, unknown> = {}

  while (pages.length < MAX_PAGES) {
    const page = await postLaundrykitRoute<T>(args, {
      FUNCTION: functionName,
      DATA: { ...data, ...cursor },
    })
    pages.push(page)

    const response = page as Record<string, unknown>
    const values = cursorFields.map((field) => response[field] ?? '')
    if (values.some((value) => value === '')) return pages

    const key = JSON.stringify(values)
    if (seen.has(key)) throw new Error(`Laundry Kit repetiu a página em ${functionName}`)
    seen.add(key)
    cursor = Object.fromEntries(cursorFields.map((field, index) => [field, values[index]]))
  }

  throw new Error(`Laundry Kit passou de ${MAX_PAGES} páginas em ${functionName}`)
}
