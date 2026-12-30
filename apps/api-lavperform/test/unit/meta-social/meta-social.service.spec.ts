import { BadRequestException } from '@nestjs/common';

import { MetaSocialApiError } from '../../../src/meta-social/meta-social-errors';
import { MetaSocialService } from '../../../src/meta-social/meta-social.service';

const page = (id: string, withInstagram = true) => ({
  id,
  pageId: `fb-${id}`,
  name: `Página ${id}`,
  pictureUrl: null,
  instagramAccount: withInstagram
    ? { id: `ig-${id}`, igUserId: '9', username: 'loja', name: 'Loja' }
    : null,
});

const connection = (pages = [page('p1')], status = 'ACTIVE') => ({
  id: 'c1',
  metaUserName: 'Ana',
  status,
  pages,
});

const post = (overrides = {}) => ({
  id: 'post1',
  type: 'FACEBOOK_FEED',
  status: 'DRAFT',
  targets: [],
  ...overrides,
});

describe('MetaSocialService', () => {
  let prisma: any;
  let client: any;
  let service: MetaSocialService;
  const row = {
    companyId: 'co1',
    schedulerTenantId: 't1',
    encryptedApiKey: 'enc:key',
    connectionId: null,
    facebookPageId: null,
  };

  beforeEach(() => {
    prisma = {
      companyMetaSocial: {
        findUnique: jest.fn().mockResolvedValue(row),
        upsert: jest.fn().mockImplementation(async ({ create }) => create),
        update: jest.fn().mockResolvedValue({}),
      },
      company: { findUnique: jest.fn().mockResolvedValue({ name: 'Loja' }) },
    };
    client = {
      isConfigured: jest.fn().mockReturnValue(true),
      createTenant: jest
        .fn()
        .mockResolvedValue({ tenantId: 't1', apiKey: 'key' }),
      request: jest.fn(),
      upload: jest.fn(),
    };
    const cipher = {
      encrypt: (value: string) => `enc:${value}`,
      decrypt: (value: string) => value.replace('enc:', ''),
    };
    const config = { get: () => 'https://app.test/' };
    service = new MetaSocialService(
      prisma,
      cipher as never,
      client,
      config as never,
    );
  });

  it('reports an unconfigured integration without calling it', async () => {
    client.isConfigured.mockReturnValue(false);
    expect(service.availability()).toEqual({ available: false });
    expect(await service.status('co1')).toMatchObject({ configured: false });
    expect(client.request).not.toHaveBeenCalled();
  });

  it('creates the scheduler account on the first connect', async () => {
    prisma.companyMetaSocial.findUnique.mockResolvedValue(null);
    client.request.mockResolvedValue({ url: 'https://fb' });
    expect(await service.startOauth('co1')).toEqual({ url: 'https://fb' });
    expect(client.createTenant).toHaveBeenCalledWith('lavperform:co1', 'Loja');
    expect(prisma.companyMetaSocial.upsert.mock.calls[0][0].create).toEqual({
      companyId: 'co1',
      schedulerTenantId: 't1',
      encryptedApiKey: 'enc:key',
    });
    expect(client.request).toHaveBeenCalledWith(
      'key',
      'POST',
      '/auth/meta/start',
      { returnUrl: 'https://app.test/redes-sociais' },
    );
  });

  it('reuses the stored key', async () => {
    client.request.mockResolvedValue({ url: 'https://fb' });
    await service.startOauth('co1');
    expect(client.createTenant).not.toHaveBeenCalled();
  });

  it('renews a rejected key when connecting', async () => {
    client.request
      .mockRejectedValueOnce(new MetaSocialApiError('no', 401, '/'))
      .mockResolvedValueOnce({ url: 'https://fb' });
    await service.startOauth('co1');
    expect(client.createTenant).toHaveBeenCalledTimes(1);
  });

  it('selects the only page automatically', async () => {
    client.request.mockResolvedValue([connection()]);
    const status = await service.status('co1');
    expect(status.connected).toBe(true);
    expect(status.selection?.facebookPageId).toBe('p1');
  });

  it('waits for a choice when there are several pages', async () => {
    client.request.mockResolvedValue([connection([page('p1'), page('p2')])]);
    expect((await service.status('co1')).selection).toBeNull();
  });

  it('flags an expired connection', async () => {
    client.request.mockResolvedValue([connection([page('p1')], 'EXPIRED')]);
    expect((await service.status('co1')).needsAttention).toBe(true);
  });

  it('only saves pages that belong to the store', async () => {
    client.request.mockResolvedValue([connection()]);
    await expect(service.saveSelection('co1', 'other')).rejects.toThrow(
      BadRequestException,
    );
    await service.saveSelection('co1', 'p1');
    expect(prisma.companyMetaSocial.update).toHaveBeenCalledWith({
      where: { companyId: 'co1' },
      data: { connectionId: 'c1', facebookPageId: 'p1' },
    });
  });

  it('clears the selection on disconnect', async () => {
    prisma.companyMetaSocial.findUnique.mockResolvedValue({
      ...row,
      connectionId: 'c1',
      facebookPageId: 'p1',
    });
    client.request.mockResolvedValue({ ok: true });
    await service.disconnect('co1', 'c1');
    expect(client.request).toHaveBeenCalledWith(
      'key',
      'DELETE',
      '/accounts/c1',
    );
    expect(prisma.companyMetaSocial.update).toHaveBeenCalledWith({
      where: { companyId: 'co1' },
      data: { connectionId: null, facebookPageId: null },
    });
  });

  it('creates one post per network on the selected page', async () => {
    client.request.mockImplementation(async (_k, method, path, body) =>
      path === '/accounts' ? [connection()] : post({ type: body.type }),
    );
    const result = await service.createPosts('co1', {
      items: [
        { platform: 'FACEBOOK', type: 'FACEBOOK_PHOTO' },
        { platform: 'INSTAGRAM', type: 'INSTAGRAM_IMAGE' },
      ],
      message: 'Oi',
      mediaIds: ['m1'],
      publishNow: true,
    });
    expect(result.posts).toHaveLength(2);
    expect(result.failures).toEqual([]);
    expect(client.request.mock.calls[1][3]).toMatchObject({
      type: 'FACEBOOK_PHOTO',
      facebookPageIds: ['p1'],
      publishNow: true,
    });
    expect(client.request.mock.calls[2][3]).toMatchObject({
      type: 'INSTAGRAM_IMAGE',
      instagramAccountIds: ['ig-p1'],
    });
  });

  it('reports the network that failed after another succeeded', async () => {
    client.request
      .mockResolvedValueOnce([connection()])
      .mockResolvedValueOnce(post())
      .mockRejectedValueOnce(new MetaSocialApiError('Inválido', 400, '/posts'));
    const result = await service.createPosts('co1', {
      items: [
        { platform: 'FACEBOOK', type: 'FACEBOOK_PHOTO' },
        { platform: 'INSTAGRAM', type: 'INSTAGRAM_IMAGE' },
      ],
      mediaIds: ['m1'],
    });
    expect(result.posts).toHaveLength(1);
    expect(result.failures).toEqual([
      { platform: 'INSTAGRAM', message: 'Inválido' },
    ]);
  });

  it('throws when no post could be created', async () => {
    client.request
      .mockResolvedValueOnce([connection()])
      .mockRejectedValueOnce(new MetaSocialApiError('Inválido', 400, '/posts'));
    await expect(
      service.createPosts('co1', {
        items: [{ platform: 'FACEBOOK', type: 'FACEBOOK_FEED' }],
        message: 'Oi',
      }),
    ).rejects.toThrow(MetaSocialApiError);
  });

  it('rejects Instagram when the page has no account', async () => {
    client.request.mockResolvedValue([connection([page('p1', false)])]);
    await expect(
      service.createPosts('co1', {
        items: [{ platform: 'INSTAGRAM', type: 'INSTAGRAM_IMAGE' }],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects a type from another network', async () => {
    client.request.mockResolvedValue([connection()]);
    await expect(
      service.createPosts('co1', {
        items: [{ platform: 'FACEBOOK', type: 'INSTAGRAM_IMAGE' }],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('translates publish failures in the list', async () => {
    client.request.mockResolvedValue([
      post({
        status: 'FAILED',
        targets: [{ id: 't', errorMessage: 'raw', errorCode: 190 }],
      }),
    ]);
    const [item] = await service.listPosts('co1');
    expect(item.targets[0].errorMessage).toMatch(/Reconecte/);
  });

  it('returns no posts before the first connection', async () => {
    prisma.companyMetaSocial.findUnique.mockResolvedValue(null);
    expect(await service.listPosts('co1')).toEqual([]);
  });

  it('encodes ids forwarded to the scheduler', async () => {
    client.request.mockResolvedValue(post());
    await service.getPost('co1', '../accounts');
    expect(client.request).toHaveBeenCalledWith(
      'key',
      'GET',
      '/posts/..%2Faccounts',
    );
  });

  it('rejects unsupported uploads', async () => {
    await expect(
      service.uploadMedia('co1', {
        buffer: Buffer.from('x'),
        mimetype: 'application/pdf',
        originalname: 'a.pdf',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
