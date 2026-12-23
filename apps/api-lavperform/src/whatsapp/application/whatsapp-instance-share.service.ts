import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WhatsappService } from './whatsapp.service';
import { WhatsappCompanyConnectionSnapshotService } from './whatsapp-company-connection-snapshot.service';
import { WhatsappInstanceResolver } from './whatsapp-instance-resolver.service';

export type SharePreview = {
  targetCompany: {
    id: string;
    name: string;
    email: string;
    businessPartnerId: string | null;
  };
  hasOwnInstance: boolean;
  currentShareOwnerName: string | null;
  targetOwnsGroup: boolean;
  differentBusinessPartner: boolean;
};

@Injectable()
export class WhatsappInstanceShareService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly resolver: WhatsappInstanceResolver,
    @Inject(forwardRef(() => WhatsappService))
    private readonly whatsappService: WhatsappService,
    private readonly snapshotService: WhatsappCompanyConnectionSnapshotService,
  ) {}

  async previewShare(
    ownerCompanyId: string,
    targetCompanyId: string,
  ): Promise<SharePreview> {
    const { owner, target } = await this.loadOwnerAndTarget(
      ownerCompanyId,
      targetCompanyId,
    );

    const [ownInstance, share, ownedShares] = await Promise.all([
      this.prisma.whatsappInstance.findUnique({
        where: { companyId: targetCompanyId },
        select: { id: true },
      }),
      this.prisma.whatsappInstanceShare.findUnique({
        where: { companyId: targetCompanyId },
        include: {
          whatsappInstance: {
            select: { company: { select: { name: true } } },
          },
        },
      }),
      this.prisma.whatsappInstance.findUnique({
        where: { companyId: targetCompanyId },
        select: { shares: { select: { id: true } } },
      }),
    ]);

    return {
      targetCompany: {
        id: target.id,
        name: target.name,
        email: target.email,
        businessPartnerId: target.businessPartnerId,
      },
      hasOwnInstance: Boolean(ownInstance),
      currentShareOwnerName: share?.whatsappInstance.company.name ?? null,
      targetOwnsGroup: (ownedShares?.shares.length ?? 0) > 0,
      differentBusinessPartner:
        Boolean(owner.businessPartnerId || target.businessPartnerId) &&
        owner.businessPartnerId !== target.businessPartnerId,
    };
  }

  async createShare(
    ownerCompanyId: string,
    targetCompanyId: string,
    confirmReplace = false,
  ) {
    if (ownerCompanyId === targetCompanyId) {
      throw new BadRequestException(
        'Não é possível compartilhar a instância com a própria loja.',
      );
    }

    const { owner, target } = await this.loadOwnerAndTarget(
      ownerCompanyId,
      targetCompanyId,
    );

    const ownerInstance = await this.prisma.whatsappInstance.findUnique({
      where: { companyId: ownerCompanyId },
    });

    if (!ownerInstance) {
      throw new BadRequestException(
        'A loja dona precisa ter uma instância WhatsApp para compartilhar.',
      );
    }

    const targetOwnInstance = await this.prisma.whatsappInstance.findUnique({
      where: { companyId: targetCompanyId },
      include: { shares: { select: { id: true } } },
    });

    if (targetOwnInstance && (targetOwnInstance.shares?.length ?? 0) > 0) {
      throw new ConflictException(
        'Esta loja já é dona de um WhatsApp compartilhado. Desvincule o grupo dela antes.',
      );
    }

    const existingShare = await this.prisma.whatsappInstanceShare.findUnique({
      where: { companyId: targetCompanyId },
    });

    if ((targetOwnInstance || existingShare) && !confirmReplace) {
      throw new ConflictException(
        targetOwnInstance
          ? 'Esta loja já possui instância WhatsApp própria. Confirme para desconectar a antiga e compartilhar.'
          : 'Esta loja já compartilha outro WhatsApp. Confirme para trocar o vínculo.',
      );
    }

    if (targetOwnInstance) {
      await this.whatsappService.deleteInstance(targetCompanyId);
    }

    if (existingShare) {
      await this.prisma.whatsappInstanceShare.delete({
        where: { id: existingShare.id },
      });
    }

    const share = await this.prisma.whatsappInstanceShare.create({
      data: {
        companyId: targetCompanyId,
        whatsappInstanceId: ownerInstance.id,
      },
    });

    await this.snapshotService.upsertFromEvent({
      companyId: targetCompanyId,
      instanceToken: ownerInstance.token,
      instanceName: ownerInstance.name,
      status: WhatsappCompanyConnectionSnapshotService.mapDbInstanceStatus(
        ownerInstance.status,
      ),
      eventAt: new Date(),
    });

    return {
      ...share,
      ownerCompany: { id: owner.id, name: owner.name },
      targetCompany: { id: target.id, name: target.name, email: target.email },
    };
  }

  async deleteShare(ownerCompanyId: string, shareCompanyId: string) {
    const ownerInstance = await this.prisma.whatsappInstance.findUnique({
      where: { companyId: ownerCompanyId },
      select: { id: true },
    });

    if (!ownerInstance) {
      throw new NotFoundException('Instância da loja dona não encontrada.');
    }

    const share = await this.prisma.whatsappInstanceShare.findUnique({
      where: { companyId: shareCompanyId },
    });

    if (!share || share.whatsappInstanceId !== ownerInstance.id) {
      throw new NotFoundException('Vínculo de WhatsApp não encontrado.');
    }

    await this.prisma.whatsappInstanceShare.delete({
      where: { id: share.id },
    });
    await this.snapshotService.markAbsent(shareCompanyId);

    return { message: 'Loja desvinculada do WhatsApp compartilhado.' };
  }

  private async loadOwnerAndTarget(
    ownerCompanyId: string,
    targetCompanyId: string,
  ) {
    if (ownerCompanyId === targetCompanyId) {
      throw new BadRequestException(
        'Não é possível compartilhar a instância com a própria loja.',
      );
    }

    const [owner, target] = await Promise.all([
      this.prisma.company.findUnique({
        where: { id: ownerCompanyId },
        select: {
          id: true,
          name: true,
          email: true,
          businessPartnerId: true,
        },
      }),
      this.prisma.company.findUnique({
        where: { id: targetCompanyId },
        select: {
          id: true,
          name: true,
          email: true,
          businessPartnerId: true,
        },
      }),
    ]);

    if (!owner || !target) {
      throw new NotFoundException('Empresa não encontrada');
    }

    return { owner, target };
  }
}
