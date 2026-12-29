import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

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
    const response = await fetch(`${this.baseUrl()}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...options.headers },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (!response.ok) {
      const message = Array.isArray(data?.message)
        ? data.message.join(', ')
        : data?.message;
      const error = new Error(message || `Erro ${response.status}`) as Error & {
        status: number;
      };
      error.status = response.status;
      throw error;
    }
    return data as T;
  }
}
