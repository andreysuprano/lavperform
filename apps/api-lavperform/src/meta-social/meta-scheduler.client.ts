import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { MetaFailure, MetaSocialApiError } from './meta-social-errors';

export type UploadFile = {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
};

/** O scheduler devolve texto, lista de textos ou lista de { field, message }. */
function readMessage(message: unknown): string {
  if (typeof message === 'string') return message;
  if (!Array.isArray(message)) return '';
  return (message as unknown[])
    .map((item) =>
      typeof item === 'string'
        ? item
        : (item as { message?: string } | null)?.message,
    )
    .filter(Boolean)
    .join(' ');
}

@Injectable()
export class MetaSchedulerClient {
  constructor(private readonly config: ConfigService) {}

  isConfigured() {
    return Boolean(this.baseUrl() && this.serviceKey());
  }

  createTenant(externalId: string, name: string) {
    return this.send<{ tenantId: string; apiKey: string }>(
      'POST',
      '/internal/tenants',
      { 'X-Service-Key': this.serviceKey() },
      { externalId, name },
    );
  }

  request<T>(apiKey: string, method: string, path: string, body?: unknown) {
    return this.send<T>(method, path, { 'X-Api-Key': apiKey }, body);
  }

  upload<T>(apiKey: string, file: UploadFile) {
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }),
      file.originalname,
    );
    return this.send<T>('POST', '/media', { 'X-Api-Key': apiKey }, form);
  }

  private baseUrl() {
    return (this.config.get<string>('META_SCHEDULER_API_URL') ?? '')
      .trim()
      .replace(/\/$/, '');
  }

  private serviceKey() {
    return (this.config.get<string>('META_SCHEDULER_SERVICE_KEY') ?? '').trim();
  }

  private async send<T>(
    method: string,
    path: string,
    headers: Record<string, string>,
    body?: unknown,
  ): Promise<T> {
    if (!this.isConfigured()) {
      throw new MetaSocialApiError('Integração não configurada', 503, path);
    }
    const isForm = body instanceof FormData;
    let response: Response;
    let text: string;
    try {
      response = await fetch(`${this.baseUrl()}${path}`, {
        method,
        headers:
          isForm || body === undefined
            ? headers
            : { 'Content-Type': 'application/json', ...headers },
        body:
          body === undefined ? undefined : isForm ? body : JSON.stringify(body),
        // Agendar vídeo no Facebook envia o arquivo durante a chamada.
        signal: AbortSignal.timeout(method === 'GET' ? 20_000 : 180_000),
      });
      text = await response.text();
    } catch (error) {
      throw new MetaSocialApiError(
        error instanceof Error ? error.message : 'Falha de rede',
        503,
        path,
      );
    }
    let data: { message?: unknown; meta?: MetaFailure } | null;
    try {
      data = text ? (JSON.parse(text) as typeof data) : null;
    } catch {
      throw new MetaSocialApiError(
        `Resposta inválida (${response.status})`,
        response.ok ? 502 : response.status,
        path,
      );
    }
    if (!response.ok) {
      throw new MetaSocialApiError(
        readMessage(data?.message) || `Erro ${response.status}`,
        response.status,
        path,
        data?.meta,
      );
    }
    return data as T;
  }
}
