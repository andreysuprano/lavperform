import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { GmbApiError } from './gmb-errors';

@Injectable()
export class GmbApiClient {
  constructor(private readonly config: ConfigService) {}

  baseUrl(): string {
    const url = this.config.get<string>('GMB_API_URL')?.replace(/\/$/, '');
    if (!url) {
      throw new ServiceUnavailableException(
        'Google Meu Negócio indisponível no momento',
      );
    }
    return url;
  }

  async createTenant(externalId: string, name: string) {
    return this.send<{ tenantId: string; apiKey: string }>(
      'POST',
      '/v1/internal/tenants',
      {
        headers: {
          'X-Service-Key': this.config.get<string>('GMB_SERVICE_KEY') ?? '',
        },
        body: { externalId, name },
      },
    );
  }

  request<T>(apiKey: string, method: string, path: string, body?: unknown) {
    return this.send<T>(method, path, {
      headers: { 'X-Api-Key': apiKey },
      body,
    });
  }

  private async send<T>(
    method: string,
    path: string,
    options: { headers: Record<string, string>; body?: unknown },
  ): Promise<T> {
    const url = `${this.baseUrl()}${path}`;
    let response: Response;
    let text: string;
    try {
      response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', ...options.headers },
        body:
          options.body === undefined
            ? undefined
            : JSON.stringify(options.body),
      });
      text = await response.text();
    } catch (error) {
      throw new GmbApiError(
        error instanceof Error ? error.message : 'Falha de rede',
        503,
        undefined,
        path,
      );
    }
    let data;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      throw new GmbApiError(
        `Resposta inválida (${response.status})`,
        response.ok ? 502 : response.status,
        undefined,
        path,
      );
    }
    if (!response.ok) {
      const message = Array.isArray(data?.message)
        ? data.message.join(', ')
        : data?.message;
      throw new GmbApiError(
        message || `Erro ${response.status}`,
        response.status,
        data?.details,
        path,
      );
    }
    return data as T;
  }
}
