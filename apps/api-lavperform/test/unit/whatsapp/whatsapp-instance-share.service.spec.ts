import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { WhatsappInstanceShareService } from 'src/whatsapp/application/whatsapp-instance-share.service';

describe('WhatsappInstanceShareService', () => {
  const prisma: any = {
    company: { findUnique: jest.fn() },
    whatsappInstance: { findUnique: jest.fn() },
    whatsappInstanceShare: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  const resolver: any = {
    resolveForCompany: jest.fn(),
  };

  const whatsappService: any = {
    deleteInstance: jest.fn(),
  };

  const snapshotService: any = {
    upsertFromEvent: jest.fn(),
    markAbsent: jest.fn(),
  };

  let service: WhatsappInstanceShareService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new WhatsappInstanceShareService(
      prisma,
      resolver,
      whatsappService,
      snapshotService,
    );
  });

  it('rejects sharing a company with itself', async () => {
    await expect(
      service.createShare('owner-1', 'owner-1', false),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('requires confirmReplace when the target already has its own instance', async () => {
    prisma.company.findUnique
      .mockResolvedValueOnce({
        id: 'owner-1',
        name: 'Dona',
        businessPartnerId: 'p1',
      })
      .mockResolvedValueOnce({
        id: 'store-2',
        name: 'Loja 2',
        email: 'l2@x.com',
        businessPartnerId: 'p1',
      });
    prisma.whatsappInstance.findUnique
      .mockResolvedValueOnce({ id: 'inst-owner', companyId: 'owner-1' })
      .mockResolvedValueOnce({ id: 'inst-2', companyId: 'store-2', shares: [] });
    prisma.whatsappInstanceShare.findUnique.mockResolvedValue(null);
    prisma.whatsappInstanceShare.findMany.mockResolvedValue([]);

    await expect(
      service.createShare('owner-1', 'store-2', false),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(whatsappService.deleteInstance).not.toHaveBeenCalled();
  });

  it('deletes the target instance then creates the share when confirmReplace is true', async () => {
    prisma.company.findUnique
      .mockResolvedValueOnce({
        id: 'owner-1',
        name: 'Dona',
        businessPartnerId: 'p1',
      })
      .mockResolvedValueOnce({
        id: 'store-2',
        name: 'Loja 2',
        email: 'l2@x.com',
        businessPartnerId: 'p2',
      });
    prisma.whatsappInstance.findUnique
      .mockResolvedValueOnce({
        id: 'inst-owner',
        companyId: 'owner-1',
        token: 'tok',
        name: 'dona',
        status: 'CONNECTED',
        phoneNumber: '5511999990000',
      })
      .mockResolvedValueOnce({ id: 'inst-2', companyId: 'store-2', shares: [] });
    prisma.whatsappInstanceShare.findUnique.mockResolvedValue(null);
    prisma.whatsappInstanceShare.findMany.mockResolvedValue([]);
    prisma.whatsappInstanceShare.create.mockResolvedValue({
      id: 'share-1',
      companyId: 'store-2',
      whatsappInstanceId: 'inst-owner',
    });
    whatsappService.deleteInstance.mockResolvedValue(undefined);
    resolver.resolveForCompany.mockResolvedValue({
      role: 'owner',
      instance: {
        id: 'inst-owner',
        token: 'tok',
        name: 'dona',
        status: 'CONNECTED',
      },
    });

    const result = await service.createShare('owner-1', 'store-2', true);

    expect(whatsappService.deleteInstance).toHaveBeenCalledWith('store-2');
    expect(prisma.whatsappInstanceShare.create).toHaveBeenCalled();
    expect(result.companyId).toBe('store-2');
  });

  it('does not create the share when deleting the old instance fails', async () => {
    prisma.company.findUnique
      .mockResolvedValueOnce({
        id: 'owner-1',
        name: 'Dona',
        businessPartnerId: 'p1',
      })
      .mockResolvedValueOnce({
        id: 'store-2',
        name: 'Loja 2',
        email: 'l2@x.com',
        businessPartnerId: 'p1',
      });
    prisma.whatsappInstance.findUnique
      .mockResolvedValueOnce({ id: 'inst-owner', companyId: 'owner-1' })
      .mockResolvedValueOnce({ id: 'inst-2', companyId: 'store-2', shares: [] });
    prisma.whatsappInstanceShare.findUnique.mockResolvedValue(null);
    prisma.whatsappInstanceShare.findMany.mockResolvedValue([]);
    whatsappService.deleteInstance.mockRejectedValue(new Error('uazapi down'));

    await expect(
      service.createShare('owner-1', 'store-2', true),
    ).rejects.toThrow('uazapi down');
    expect(prisma.whatsappInstanceShare.create).not.toHaveBeenCalled();
  });

  it('unlinks a shared company and marks its snapshot absent', async () => {
    prisma.whatsappInstance.findUnique.mockResolvedValue({
      id: 'inst-owner',
      companyId: 'owner-1',
    });
    prisma.whatsappInstanceShare.findUnique.mockResolvedValue({
      id: 'share-1',
      companyId: 'store-2',
      whatsappInstanceId: 'inst-owner',
    });
    prisma.whatsappInstanceShare.delete.mockResolvedValue({});

    await service.deleteShare('owner-1', 'store-2');

    expect(prisma.whatsappInstanceShare.delete).toHaveBeenCalledWith({
      where: { id: 'share-1' },
    });
    expect(snapshotService.markAbsent).toHaveBeenCalledWith('store-2');
  });

  it('returns 404 when unlinking a company that is not in the group', async () => {
    prisma.whatsappInstance.findUnique.mockResolvedValue({
      id: 'inst-owner',
      companyId: 'owner-1',
    });
    prisma.whatsappInstanceShare.findUnique.mockResolvedValue(null);

    await expect(service.deleteShare('owner-1', 'store-9')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
