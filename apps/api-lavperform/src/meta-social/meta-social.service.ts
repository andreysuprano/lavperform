import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../prisma/prisma.service';
import { TokenCipher } from '../social-publishing/token-cipher';
import { MetaSchedulerClient, UploadFile } from './meta-scheduler.client';
import {
  CreateMetaPostsDto,
  MetaPlatform,
  UpdateMetaPostDto,
} from './meta-social.dto';
import {
  describeMetaSocialError,
  MetaSocialApiError,
  translatePublishError,
} from './meta-social-errors';

type InstagramAccount = {
  id: string;
  igUserId: string;
  username: string | null;
  name: string | null;
  pictureUrl?: string | null;
};

type FacebookPage = {
  id: string;
  pageId: string;
  name: string;
  pictureUrl?: string | null;
  instagramAccount: InstagramAccount | null;
};

type Connection = {
  id: string;
  metaUserName: string | null;
  status: string;
  tokenExpiresAt?: string | null;
  pages: FacebookPage[];
};

type Selection = {
  connectionId: string;
  facebookPageId: string;
  status: string;
  page: FacebookPage;
};

type PostTarget = {
  id: string;
  errorMessage: string | null;
  errorCode?: number | null;
  attempts?: unknown[];
  [key: string]: unknown;
};

type Post = { id: string; targets: PostTarget[]; [key: string]: unknown };

type Row = {
  encryptedApiKey: string;
  connectionId: string | null;
  facebookPageId: string | null;
};

const MEDIA_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/quicktime',
]);

const id = encodeURIComponent;

function present(post: Post) {
  return {
    ...post,
    targets: (post.targets ?? []).map(({ attempts, errorCode, ...target }) => ({
      ...target,
      attempts: attempts?.length ?? 0,
      errorMessage: translatePublishError(target.errorMessage, errorCode),
    })),
  };
}

function findSelection(connections: Connection[], pageId?: string | null) {
  const all: Selection[] = connections.flatMap((connection) =>
    connection.pages.map((page) => ({
      connectionId: connection.id,
      facebookPageId: page.id,
      status: connection.status,
      page,
    })),
  );
  const chosen = all.find((item) => item.facebookPageId === pageId);
  if (chosen) return chosen;
  return all.length === 1 ? all[0] : null;
}

@Injectable()
export class MetaSocialService {
  private readonly logger = new Logger('MetaSocial');

  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: TokenCipher,
    private readonly client: MetaSchedulerClient,
    private readonly config: ConfigService,
  ) {}

  availability() {
    return { available: this.client.isConfigured() };
  }

  async status(companyId: string) {
    const empty = {
      configured: this.client.isConfigured(),
      connected: false,
      needsAttention: false,
      connections: [] as Connection[],
      selection: null as Selection | null,
    };
    if (!empty.configured) return empty;
    const row = await this.findRow(companyId);
    if (!row) return empty;
    let connections: Connection[];
    try {
      connections = await this.connections(this.apiKey(row));
    } catch (error) {
      // Chave perdida: conectar de novo emite outra.
      if (error instanceof MetaSocialApiError && error.status === 401) {
        return { ...empty, needsAttention: true };
      }
      throw error;
    }
    const selection = findSelection(connections, row.facebookPageId);
    return {
      configured: true,
      connected: connections.length > 0,
      needsAttention: selection
        ? selection.status !== 'ACTIVE'
        : connections.some((item) => item.status !== 'ACTIVE'),
      connections,
      selection,
    };
  }

  async startOauth(companyId: string) {
    const appUrl = (
      this.config.get<string>('APP_PUBLIC_URL') ||
      this.config.get<string>('FRONTEND_URL') ||
      ''
    ).replace(/\/$/, '');
    const start = (apiKey: string) =>
      this.client.request<{ url: string }>(apiKey, 'POST', '/auth/meta/start', {
        returnUrl: `${appUrl}/redes-sociais`,
      });
    const row = await this.findRow(companyId);
    if (!row) return start(await this.provision(companyId));
    try {
      return await start(this.apiKey(row));
    } catch (error) {
      if (error instanceof MetaSocialApiError && error.status === 401) {
        return start(await this.provision(companyId));
      }
      throw error;
    }
  }

  async disconnect(companyId: string, connectionId: string) {
    const { row, apiKey } = await this.requireRow(companyId);
    await this.client.request(
      apiKey,
      'DELETE',
      `/accounts/${id(connectionId)}`,
    );
    if (row.connectionId === connectionId) {
      await this.prisma.companyMetaSocial.update({
        where: { companyId },
        data: { connectionId: null, facebookPageId: null },
      });
    }
    return { ok: true };
  }

  async saveSelection(companyId: string, facebookPageId: string) {
    const { apiKey } = await this.requireRow(companyId);
    const selection = findSelection(
      await this.connections(apiKey),
      facebookPageId,
    );
    if (selection?.facebookPageId !== facebookPageId) {
      throw new BadRequestException('Escolha uma página da conta conectada.');
    }
    await this.prisma.companyMetaSocial.update({
      where: { companyId },
      data: { connectionId: selection.connectionId, facebookPageId },
    });
    return selection;
  }

  async listMedia(companyId: string) {
    const row = await this.findRow(companyId);
    if (!row) return [];
    return this.client.request(this.apiKey(row), 'GET', '/media');
  }

  async uploadMedia(companyId: string, file?: UploadFile) {
    if (!file) throw new BadRequestException('Escolha um arquivo.');
    if (!MEDIA_TYPES.has(file.mimetype)) {
      throw new BadRequestException(
        'Formato não aceito. Envie imagens JPG, PNG ou WebP, ou vídeos MP4 ou MOV.',
      );
    }
    const { apiKey } = await this.requireRow(companyId);
    return this.client.upload(apiKey, file);
  }

  async listPosts(companyId: string) {
    const row = await this.findRow(companyId);
    if (!row) return [];
    const posts = await this.client.request<Post[]>(
      this.apiKey(row),
      'GET',
      '/posts',
    );
    return posts.map(present);
  }

  async getPost(companyId: string, postId: string) {
    return this.postAction(companyId, 'GET', `/posts/${id(postId)}`);
  }

  async createPosts(companyId: string, input: CreateMetaPostsDto) {
    const { row, apiKey } = await this.requireRow(companyId);
    const selection = findSelection(
      await this.connections(apiKey),
      row.facebookPageId,
    );
    if (!selection) {
      throw new BadRequestException('Escolha a página da loja em Conexão.');
    }
    const platforms = new Set(input.items.map((item) => item.platform));
    if (platforms.size !== input.items.length) {
      throw new BadRequestException('Escolha cada rede uma vez só.');
    }
    const bodies = input.items.map(({ platform, type }) => {
      if (!type.startsWith(`${platform}_`)) {
        throw new BadRequestException(
          'Formato inválido para a rede escolhida.',
        );
      }
      const instagram = selection.page.instagramAccount;
      if (platform === 'INSTAGRAM' && !instagram) {
        throw new BadRequestException(
          'Esta página não tem um Instagram profissional vinculado.',
        );
      }
      return {
        platform,
        body: {
          type,
          message: input.message || undefined,
          link: type === 'FACEBOOK_FEED' ? input.link || undefined : undefined,
          scheduledAt: input.scheduledAt || undefined,
          mediaIds: input.mediaIds ?? [],
          publishNow: Boolean(input.publishNow) && !input.scheduledAt,
          ...(platform === 'FACEBOOK'
            ? { facebookPageIds: [selection.facebookPageId] }
            : { instagramAccountIds: [instagram!.id] }),
        },
      };
    });

    const posts: ReturnType<typeof present>[] = [];
    const failures: Array<{ platform: MetaPlatform; message: string }> = [];
    let firstError: unknown;
    for (const { platform, body } of bodies) {
      try {
        posts.push(
          present(
            await this.client.request<Post>(apiKey, 'POST', '/posts', body),
          ),
        );
      } catch (error) {
        if (!(error instanceof MetaSocialApiError)) throw error;
        firstError ??= error;
        this.logger.warn(`/posts -> ${error.status}: ${error.message}`);
        failures.push({
          platform,
          message: describeMetaSocialError(error).message,
        });
      }
    }
    if (posts.length === 0) throw firstError;
    return { posts, failures };
  }

  updatePost(companyId: string, postId: string, input: UpdateMetaPostDto) {
    return this.postAction(companyId, 'PATCH', `/posts/${id(postId)}`, {
      message: input.message,
      scheduledAt: input.scheduledAt,
    });
  }

  publishPost(companyId: string, postId: string) {
    return this.postAction(companyId, 'POST', `/posts/${id(postId)}/publish`);
  }

  cancelPost(companyId: string, postId: string) {
    return this.postAction(companyId, 'POST', `/posts/${id(postId)}/cancel`);
  }

  async deletePost(companyId: string, postId: string) {
    const { apiKey } = await this.requireRow(companyId);
    await this.client.request(apiKey, 'DELETE', `/posts/${id(postId)}`);
    return { ok: true };
  }

  private async postAction(
    companyId: string,
    method: string,
    path: string,
    body?: unknown,
  ) {
    const { apiKey } = await this.requireRow(companyId);
    return present(
      body === undefined
        ? await this.client.request<Post>(apiKey, method, path)
        : await this.client.request<Post>(apiKey, method, path, body),
    );
  }

  private connections(apiKey: string) {
    return this.client.request<Connection[]>(apiKey, 'GET', '/accounts');
  }

  private findRow(companyId: string) {
    return this.prisma.companyMetaSocial.findUnique({ where: { companyId } });
  }

  private async requireRow(companyId: string) {
    const row = await this.findRow(companyId);
    if (!row) {
      throw new BadRequestException('Conecte a conta da Meta em Conexão.');
    }
    return { row, apiKey: this.apiKey(row) };
  }

  private apiKey(row: Row) {
    const value = this.cipher.decrypt(row.encryptedApiKey);
    if (!value) {
      throw new BadRequestException('Conecte a conta da Meta em Conexão.');
    }
    return value;
  }

  private async provision(companyId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { name: true },
    });
    const created = await this.client.createTenant(
      `lavperform:${companyId}`,
      (company?.name || companyId).slice(0, 200),
    );
    const data = {
      schedulerTenantId: created.tenantId,
      encryptedApiKey: this.cipher.encrypt(created.apiKey),
    };
    await this.prisma.companyMetaSocial.upsert({
      where: { companyId },
      create: { companyId, ...data },
      update: data,
    });
    return created.apiKey;
  }
}
