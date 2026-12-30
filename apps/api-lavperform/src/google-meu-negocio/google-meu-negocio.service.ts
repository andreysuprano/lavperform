import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../prisma/prisma.service';
import { TokenCipher } from '../social-publishing/token-cipher';
import { GmbApiClient } from './gmb-api.client';
import {
  closedMonthRange,
  earlierMonthRange,
  isMonthRange,
  lastClosedMonth,
  MonthRange,
} from './keyword-months';
import { withOriginalReviewText } from './review-text';

type ConnectionRow = { id: string; email: string; status: string };

@Injectable()
export class GoogleMeuNegocioService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: TokenCipher,
    private readonly gmb: GmbApiClient,
    private readonly config: ConfigService,
  ) {}

  async status(userId: string, companyId: string) {
    this.gmb.baseUrl();
    const row = await this.prisma.companyGoogleBusiness.findUnique({
      where: { companyId },
    });
    if (!row) {
      return {
        configured: true,
        connected: false,
        needsAttention: false,
        connections: [],
        selection: {
          connectionId: null,
          locationId: null,
          adsCustomerId: null,
        },
      };
    }
    try {
      const connections = await this.gmb.request<ConnectionRow[]>(
        this.apiKey(row.encryptedApiKey),
        'GET',
        '/v1/google/connections',
      );
      return {
        configured: true,
        connected: connections.length > 0,
        needsAttention: connections.some((item) => item.status !== 'active'),
        connections,
        selection: this.selection(row),
      };
    } catch (error) {
      const status = (error as { status?: number }).status;
      return {
        configured: true,
        connected: Boolean(row.connectionId),
        needsAttention: status === 403 || status === 401,
        connections: [],
        selection: this.selection(row),
      };
    }
  }

  async startOauth(userId: string, companyId: string) {
    this.gmb.baseUrl();
    let row = await this.prisma.companyGoogleBusiness.findUnique({
      where: { companyId },
    });
    if (!row) {
      const company = await this.prisma.company.findUnique({
        where: { id: companyId },
      });
      const created = await this.gmb.createTenant(
        companyId,
        company?.name ?? companyId,
      );
      row = await this.prisma.companyGoogleBusiness.upsert({
        where: { companyId },
        create: {
          companyId,
          gmbTenantId: created.tenantId,
          encryptedApiKey: this.cipher.encrypt(created.apiKey),
        },
        update: {
          gmbTenantId: created.tenantId,
          encryptedApiKey: this.cipher.encrypt(created.apiKey),
        },
      });
    }
    const appUrl = (this.config.get<string>('APP_PUBLIC_URL') ?? '').replace(
      /\/$/,
      '',
    );
    return this.gmb.request<{ url: string }>(
      this.apiKey(row.encryptedApiKey),
      'POST',
      '/v1/google/oauth/start',
      { returnUrl: `${appUrl}/google-meu-negocio` },
    );
  }

  async listConnections(userId: string, companyId: string) {
    const row = await this.requireRow(companyId);
    return this.gmb.request(
      this.apiKey(row.encryptedApiKey),
      'GET',
      '/v1/google/connections',
    );
  }

  async disconnect(userId: string, companyId: string, connectionId: string) {
    const row = await this.requireRow(companyId);
    await this.gmb.request(
      this.apiKey(row.encryptedApiKey),
      'DELETE',
      `/v1/google/connections/${connectionId}`,
    );
    await this.prisma.companyGoogleBusiness.update({
      where: { companyId },
      data: { connectionId: null, locationId: null, adsCustomerId: null },
    });
    return { ok: true };
  }

  async listLocations(
    userId: string,
    companyId: string,
    connectionId: string,
  ) {
    const row = await this.requireRow(companyId);
    return this.gmb.request(
      this.apiKey(row.encryptedApiKey),
      'GET',
      `/v1/google/connections/${connectionId}/locations`,
    );
  }

  async listAdsCustomers(
    userId: string,
    companyId: string,
    connectionId: string,
  ) {
    const row = await this.requireRow(companyId);
    return this.gmb.request(
      this.apiKey(row.encryptedApiKey),
      'GET',
      `/v1/google/connections/${connectionId}/ads-customers`,
    );
  }

  async reportsBusinessProfile(
    userId: string,
    companyId: string,
    startDate: string,
    endDate: string,
  ) {
    const { row, apiKey } = await this.requireSelection(companyId);
    const query = new URLSearchParams({
      connectionId: row.connectionId as string,
      locationId: row.locationId as string,
      startDate,
      endDate,
    });
    return this.gmb.request(
      apiKey,
      'GET',
      `/v1/reports/business-profile?${query}`,
    );
  }

  async reportsGoogleAds(
    userId: string,
    companyId: string,
    startDate: string,
    endDate: string,
  ) {
    const { row, apiKey } = await this.requireSelection(companyId);
    if (!row.adsCustomerId) {
      throw new BadRequestException(
        'Selecione a conta do Google Ads em Conexão',
      );
    }
    const query = new URLSearchParams({
      connectionId: row.connectionId as string,
      customerId: row.adsCustomerId,
      startDate,
      endDate,
    });
    return this.gmb.request(apiKey, 'GET', `/v1/reports/google-ads?${query}`);
  }

  async listReviews(userId: string, companyId: string, refresh = false) {
    const { row, apiKey } = await this.requireSelection(companyId);
    const reviews: unknown[] = [];
    let pageToken: string | undefined;
    do {
      const query = new URLSearchParams();
      if (pageToken) query.set('pageToken', pageToken);
      if (refresh) query.set('refresh', 'true');
      const suffix = query.toString() ? `?${query}` : '';
      const page = await this.gmb.request<{
        reviews?: unknown[];
        nextPageToken?: string;
      }>(apiKey, 'GET', `/v1/locations/${row.locationId}/reviews${suffix}`);
      reviews.push(...(page.reviews ?? []).map(withOriginalReviewText));
      pageToken = refresh ? page.nextPageToken : undefined;
    } while (pageToken);
    return { reviews };
  }

  async searchKeywords(
    userId: string,
    companyId: string,
    startMonth: string,
    endMonth: string,
  ) {
    const { row, apiKey } = await this.requireSelection(companyId);
    if (!isMonthRange(startMonth, endMonth)) {
      throw new BadRequestException('Período inválido');
    }
    const load = async (range: MonthRange) => {
      const query = new URLSearchParams({
        connectionId: row.connectionId as string,
        locationId: row.locationId as string,
        ...range,
      });
      const result = await this.gmb.request<{ keywords?: unknown[] }>(
        apiKey,
        'GET',
        `/v1/reports/search-keywords?${query}`,
      );
      return { ...result, ...range, keywords: result?.keywords ?? [] };
    };

    const range = closedMonthRange(startMonth, endMonth);
    const result = await load(range);
    // Os dados do mês recém-encerrado podem atrasar alguns dias.
    if (
      result.keywords.length === 0 &&
      range.endMonth === lastClosedMonth()
    ) {
      const earlier = await load(earlierMonthRange(range));
      if (earlier.keywords.length > 0) return earlier;
    }
    return result;
  }

  async replyReview(
    userId: string,
    companyId: string,
    reviewId: string,
    comment: string,
  ) {
    const { row, apiKey } = await this.requireSelection(companyId);
    return withOriginalReviewText(
      await this.gmb.request(
        apiKey,
        'PUT',
        `/v1/locations/${row.locationId}/reviews/${reviewId}/reply`,
        { comment },
      ),
    );
  }

  async deleteReply(userId: string, companyId: string, reviewId: string) {
    const { row, apiKey } = await this.requireSelection(companyId);
    return this.gmb.request(
      apiKey,
      'DELETE',
      `/v1/locations/${row.locationId}/reviews/${reviewId}/reply`,
    );
  }

  async listPosts(userId: string, companyId: string) {
    const { row, apiKey } = await this.requireSelection(companyId);
    return this.gmb.request(
      apiKey,
      'GET',
      `/v1/locations/${row.locationId}/posts`,
    );
  }

  async createPost(userId: string, companyId: string, body: unknown) {
    const { row, apiKey } = await this.requireSelection(companyId);
    return this.gmb.request(
      apiKey,
      'POST',
      `/v1/locations/${row.locationId}/posts`,
      body,
    );
  }

  async updatePost(
    userId: string,
    companyId: string,
    postId: string,
    body: unknown,
  ) {
    const { row, apiKey } = await this.requireSelection(companyId);
    return this.gmb.request(
      apiKey,
      'PATCH',
      `/v1/locations/${row.locationId}/posts/${postId}`,
      body,
    );
  }

  async deletePost(userId: string, companyId: string, postId: string) {
    const { row, apiKey } = await this.requireSelection(companyId);
    return this.gmb.request(
      apiKey,
      'DELETE',
      `/v1/locations/${row.locationId}/posts/${postId}`,
    );
  }

  async saveSelection(
    userId: string,
    companyId: string,
    input: {
      connectionId: string;
      locationId: string;
      adsCustomerId?: string | null;
    },
  ) {
    await this.requireRow(companyId);
    return this.prisma.companyGoogleBusiness.update({
      where: { companyId },
      data: {
        connectionId: input.connectionId,
        locationId: input.locationId,
        adsCustomerId: input.adsCustomerId ?? null,
      },
    });
  }

  private async requireSelection(companyId: string) {
    const row = await this.requireRow(companyId);
    if (!row.connectionId) {
      throw new BadRequestException('Conecte o Google em Conexão');
    }
    if (!row.locationId) {
      throw new BadRequestException('Selecione o perfil do Google em Conexão');
    }
    return { row, apiKey: this.apiKey(row.encryptedApiKey) };
  }

  private async requireRow(companyId: string) {
    this.gmb.baseUrl();
    const row = await this.prisma.companyGoogleBusiness.findUnique({
      where: { companyId },
    });
    if (!row) {
      throw new BadRequestException('Conecte o Google em Conexão');
    }
    return row;
  }

  private apiKey(encrypted: string) {
    const value = this.cipher.decrypt(encrypted);
    if (!value) {
      throw new BadRequestException('Conecte o Google em Conexão');
    }
    return value;
  }

  private selection(row: {
    connectionId: string | null;
    locationId: string | null;
    adsCustomerId: string | null;
  }) {
    return {
      connectionId: row.connectionId,
      locationId: row.locationId,
      adsCustomerId: row.adsCustomerId,
    };
  }
}
