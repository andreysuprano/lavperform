import { ConflictException } from '@nestjs/common';
import { WhatsappInstanceStatus } from '@prisma/client';
import { WhatsappInstanceResolver } from 'src/whatsapp/application/whatsapp-instance-resolver.service';

describe('WhatsappInstanceResolver', () => {
  const prisma: any = {
    whatsappInstance: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    whatsappInstanceShare: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    company: {
      findUnique: jest.fn(),
    },
  };

  let resolver: WhatsappInstanceResolver;

  const ownerInstance = {
    id: 'inst-owner',
    name: 'lavie',
    status: WhatsappInstanceStatus.CONNECTED,
    token: 'tok-owner',
    phoneNumber: '5511999990000',
    companyId: 'owner-1',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    resolver = new WhatsappInstanceResolver(prisma);
  });

  it('resolves the company own instance as owner', async () => {
    prisma.whatsappInstance.findUnique.mockResolvedValue(ownerInstance);
    prisma.whatsappInstanceShare.findMany.mockResolvedValue([
      { companyId: 'store-2', company: { id: 'store-2', name: 'Loja 2', email: 'l2@x.com' } },
    ]);
    prisma.company.findUnique.mockResolvedValue({ id: 'owner-1', name: 'Lavie Centro' });

    const result = await resolver.resolveForCompany('owner-1');

    expect(result.role).toBe('owner');
    expect(result.instance?.id).toBe('inst-owner');
    expect(result.ownerCompany).toEqual({ id: 'owner-1', name: 'Lavie Centro' });
    expect(result.sharedCompanies).toEqual([
      { id: 'store-2', name: 'Loja 2', email: 'l2@x.com' },
    ]);
  });

  it('resolves a shared company to the owner instance', async () => {
    prisma.whatsappInstance.findUnique.mockResolvedValue(null);
    prisma.whatsappInstanceShare.findUnique.mockResolvedValue({
      companyId: 'store-2',
      whatsappInstanceId: 'inst-owner',
      whatsappInstance: ownerInstance,
    });
    prisma.company.findUnique.mockResolvedValue({ id: 'owner-1', name: 'Lavie Centro' });

    const result = await resolver.resolveForCompany('store-2');

    expect(result.role).toBe('shared');
    expect(result.instance?.token).toBe('tok-owner');
    expect(result.ownerCompany).toEqual({ id: 'owner-1', name: 'Lavie Centro' });
    expect(result.sharedCompanies).toEqual([]);
  });

  it('returns none when the company has no instance and no share', async () => {
    prisma.whatsappInstance.findUnique.mockResolvedValue(null);
    prisma.whatsappInstanceShare.findUnique.mockResolvedValue(null);

    const result = await resolver.resolveForCompany('store-3');

    expect(result).toEqual({
      role: 'none',
      instance: null,
      ownerCompany: null,
      sharedCompanies: [],
    });
  });

  it('lists owner plus shared company ids for an instance', async () => {
    prisma.whatsappInstance.findUnique.mockResolvedValue({ companyId: 'owner-1' });
    prisma.whatsappInstanceShare.findMany.mockResolvedValue([
      { companyId: 'store-2' },
      { companyId: 'store-3' },
    ]);

    await expect(resolver.listGroupCompanyIds('inst-owner')).resolves.toEqual([
      'owner-1',
      'store-2',
      'store-3',
    ]);
  });

  it('blocks connection management for a shared company', async () => {
    prisma.whatsappInstance.findUnique.mockResolvedValue(null);
    prisma.whatsappInstanceShare.findUnique.mockResolvedValue({
      companyId: 'store-2',
      whatsappInstance: ownerInstance,
    });
    prisma.company.findUnique.mockResolvedValue({ id: 'owner-1', name: 'Lavie Centro' });

    await expect(resolver.assertOwnerCanManage('store-2')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
