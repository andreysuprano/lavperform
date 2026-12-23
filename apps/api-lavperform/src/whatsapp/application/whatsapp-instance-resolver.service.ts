import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WhatsappInstance } from '../domain/whatsapp-instance.entity';
import { WhatsappInstanceMapper } from '../infrastructure/persistence/mappers/whatsapp-instance.mapper';

export type WhatsappInstanceRole = 'owner' | 'shared' | 'none';

export type WhatsappShareCompany = {
  id: string;
  name: string;
  email: string;
};

export type ResolvedWhatsappInstance = {
  role: WhatsappInstanceRole;
  instance: WhatsappInstance | null;
  ownerCompany: { id: string; name: string } | null;
  sharedCompanies: WhatsappShareCompany[];
};

const SHARED_MANAGE_MESSAGE =
  'O WhatsApp desta loja é compartilhado. Só a loja dona gerencia a conexão.';

@Injectable()
export class WhatsappInstanceResolver {
  constructor(private readonly prisma: PrismaService) {}

  async resolveForCompany(companyId: string): Promise<ResolvedWhatsappInstance> {
    const ownInstance = await this.prisma.whatsappInstance.findUnique({
      where: { companyId },
    });

    if (ownInstance) {
      const [ownerCompany, shares] = await Promise.all([
        this.prisma.company.findUnique({
          where: { id: companyId },
          select: { id: true, name: true },
        }),
        this.prisma.whatsappInstanceShare.findMany({
          where: { whatsappInstanceId: ownInstance.id },
          include: {
            company: { select: { id: true, name: true, email: true } },
          },
          orderBy: { createdAt: 'asc' },
        }),
      ]);

      return {
        role: 'owner',
        instance: WhatsappInstanceMapper.toDomain(ownInstance),
        ownerCompany: ownerCompany
          ? { id: ownerCompany.id, name: ownerCompany.name }
          : { id: companyId, name: '' },
        sharedCompanies: shares.map((share) => share.company),
      };
    }

    const share = await this.prisma.whatsappInstanceShare.findUnique({
      where: { companyId },
      include: { whatsappInstance: true },
    });

    if (!share?.whatsappInstance) {
      return {
        role: 'none',
        instance: null,
        ownerCompany: null,
        sharedCompanies: [],
      };
    }

    const ownerCompany = await this.prisma.company.findUnique({
      where: { id: share.whatsappInstance.companyId },
      select: { id: true, name: true },
    });

    return {
      role: 'shared',
      instance: WhatsappInstanceMapper.toDomain(share.whatsappInstance),
      ownerCompany: ownerCompany
        ? { id: ownerCompany.id, name: ownerCompany.name }
        : { id: share.whatsappInstance.companyId, name: '' },
      sharedCompanies: [],
    };
  }

  async listGroupCompanyIds(instanceId: string): Promise<string[]> {
    const instance = await this.prisma.whatsappInstance.findUnique({
      where: { id: instanceId },
      select: { companyId: true },
    });

    if (!instance) {
      return [];
    }

    const shares = await this.prisma.whatsappInstanceShare.findMany({
      where: { whatsappInstanceId: instanceId },
      select: { companyId: true },
    });

    return [instance.companyId, ...shares.map((share) => share.companyId)];
  }

  async assertOwnerCanManage(companyId: string): Promise<void> {
    const resolved = await this.resolveForCompany(companyId);
    if (resolved.role === 'shared') {
      throw new ConflictException(SHARED_MANAGE_MESSAGE);
    }
  }
}
