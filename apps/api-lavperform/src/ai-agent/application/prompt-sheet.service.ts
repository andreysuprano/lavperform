import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CompanyServiceModel, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BLOCKED_PHONES_KEY, blockedPhonesAnswer } from './blocked-phones-answer';

const STALE_MESSAGE = 'O texto mudou. Peça a alteração de novo.';

export type PromptSheetSnapshot = {
  name: string | null;
  phone: string | null;
  address: {
    street: string | null;
    number: string | null;
    complement: string | null;
    neighborhood: string | null;
    city: string | null;
    state: string | null;
    zipCode: string | null;
  };
  openingHours: Array<{
    dayOfWeek: string;
    openTime: string;
    closeTime: string;
    isOpen: boolean;
  }>;
};

export type PromptSheetResponse = {
  serviceModel: CompanyServiceModel;
  snapshot: PromptSheetSnapshot;
  answers: Record<string, string>;
  agentName: string | null;
  agentObjective: string | null;
  pendingAgentId: string | null;
  updatedAt: Date | null;
};

type LockedSheetRow = {
  id: string;
  answers: unknown;
  updatedAt: Date;
};

@Injectable()
export class PromptSheetService {
  constructor(private readonly prisma: PrismaService) {}

  async get(companyId: string, draftKey = 'draft'): Promise<PromptSheetResponse> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: {
        name: true,
        phone: true,
        serviceModel: true,
        address: {
          select: {
            street: true,
            number: true,
            complement: true,
            neighborhood: true,
            city: true,
            state: true,
            zipCode: true,
          },
        },
        openingHours: {
          select: {
            dayOfWeek: true,
            openTime: true,
            closeTime: true,
            isOpen: true,
          },
        },
      },
    });

    if (!company) {
      throw new NotFoundException('Empresa não encontrada');
    }

    const sheet = await this.prisma.promptSheet.findUnique({
      where: { companyId_draftKey: { companyId, draftKey } },
    });

    const emptyAddress = {
      street: null,
      number: null,
      complement: null,
      neighborhood: null,
      city: null,
      state: null,
      zipCode: null,
    };

    return {
      serviceModel: company.serviceModel,
      snapshot: {
        name: company.name,
        phone: company.phone,
        address: company.address
          ? {
              street: company.address.street,
              number: company.address.number,
              complement: company.address.complement,
              neighborhood: company.address.neighborhood,
              city: company.address.city,
              state: company.address.state,
              zipCode: company.address.zipCode,
            }
          : emptyAddress,
        openingHours: company.openingHours.map((row) => ({
          dayOfWeek: row.dayOfWeek,
          openTime: row.openTime,
          closeTime: row.closeTime,
          isOpen: row.isOpen,
        })),
      },
      answers: (sheet?.answers as Record<string, string> | null) ?? {},
      agentName: sheet?.agentName ?? null,
      agentObjective: sheet?.agentObjective ?? null,
      pendingAgentId: sheet?.pendingAgentId ?? null,
      updatedAt: sheet?.updatedAt ?? null,
    };
  }

  async putAnswer(
    companyId: string,
    draftKey: string,
    key: string,
    value: string,
  ): Promise<{ serviceModel: CompanyServiceModel; answers: Record<string, string>; updatedAt: Date }> {
    return this.writeAnswer(companyId, draftKey, key, value);
  }

  async assertSheetUnchanged(
    companyId: string,
    draftKey: string,
    expectedSheetUpdatedAt: string,
  ): Promise<void> {
    const existing = await this.prisma.promptSheet.findUnique({
      where: { companyId_draftKey: { companyId, draftKey } },
      select: { updatedAt: true },
    });

    const currentUpdatedAt = existing?.updatedAt?.toISOString() ?? null;
    if (currentUpdatedAt !== expectedSheetUpdatedAt) {
      throw new ConflictException(STALE_MESSAGE);
    }
  }

  async applyAcceptedAnswer(
    companyId: string,
    draftKey: string,
    key: string,
    value: string,
    expectedSheetUpdatedAt: string,
  ): Promise<{ serviceModel: CompanyServiceModel; answers: Record<string, string>; updatedAt: Date }> {
    return this.writeAnswer(companyId, draftKey, key, value, expectedSheetUpdatedAt);
  }

  private async writeAnswer(
    companyId: string,
    draftKey: string,
    key: string,
    value: string,
    expectedSheetUpdatedAt?: string,
  ): Promise<{ serviceModel: CompanyServiceModel; answers: Record<string, string>; updatedAt: Date }> {
    return this.prisma.$transaction(async (tx) => {
      const company = await tx.company.findUnique({
        where: { id: companyId },
        select: { serviceModel: true },
      });

      if (!company) {
        throw new NotFoundException('Empresa não encontrada');
      }

      const locked = await tx.$queryRaw<LockedSheetRow[]>`
        SELECT id, answers, "updatedAt"
        FROM "PromptSheet"
        WHERE "companyId" = ${companyId} AND "draftKey" = ${draftKey}
        FOR UPDATE
      `;

      if (expectedSheetUpdatedAt !== undefined) {
        const currentUpdatedAt = locked[0]?.updatedAt?.toISOString() ?? null;
        if (currentUpdatedAt !== expectedSheetUpdatedAt) {
          throw new ConflictException(STALE_MESSAGE);
        }
      }

      const stored = key === BLOCKED_PHONES_KEY ? blockedPhonesAnswer(value) : value;
      const prevAnswers =
        (locked[0]?.answers as Record<string, string> | null) ?? {};
      const answers: Record<string, string> = {
        ...prevAnswers,
        [key]: stored,
      };

      const sheet =
        locked.length === 0
          ? await tx.promptSheet.create({
              data: {
                companyId,
                draftKey,
                serviceModel: company.serviceModel,
                answers: answers as Prisma.InputJsonValue,
              },
            })
          : await tx.promptSheet.update({
              where: { id: locked[0].id },
              data: {
                answers: answers as Prisma.InputJsonValue,
                serviceModel: company.serviceModel,
              },
            });

      return {
        serviceModel: company.serviceModel,
        answers: sheet.answers as Record<string, string>,
        updatedAt: sheet.updatedAt,
      };
    });
  }

  async adopt(
    companyId: string,
    agentId: string,
  ): Promise<{ serviceModel: CompanyServiceModel; answers: Record<string, string>; updatedAt: Date }> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { serviceModel: true },
    });

    if (!company) {
      throw new NotFoundException('Empresa não encontrada');
    }

    const draft = await this.prisma.promptSheet.findUnique({
      where: { companyId_draftKey: { companyId, draftKey: 'draft' } },
    });

    const answers = (draft?.answers as Record<string, string> | null) ?? {};
    const serviceModel = company.serviceModel;

    const sheet = await this.prisma.promptSheet.upsert({
      where: { companyId_draftKey: { companyId, draftKey: agentId } },
      create: {
        companyId,
        draftKey: agentId,
        serviceModel,
        answers: answers as Prisma.InputJsonValue,
      },
      update: {
        serviceModel,
        answers: answers as Prisma.InputJsonValue,
      },
    });

    return {
      serviceModel: company.serviceModel,
      answers: sheet.answers as Record<string, string>,
      updatedAt: sheet.updatedAt,
    };
  }

  async putIntro(
    companyId: string,
    draftKey: string,
    input: {
      agentName?: string;
      agentObjective?: string;
      serviceModel?: 'CONVENTIONAL' | 'SELF_SERVICE';
      sheetUpdatedAt?: string;
    },
  ): Promise<PromptSheetResponse> {
    await this.prisma.$transaction(async (tx) => {
      const company = await tx.company.findUnique({
        where: { id: companyId },
        select: { serviceModel: true },
      });
      if (!company) {
        throw new NotFoundException('Empresa não encontrada');
      }

      if (input.serviceModel) {
        await tx.company.update({
          where: { id: companyId },
          data: { serviceModel: input.serviceModel },
        });
      }

      const locked = await tx.$queryRaw<LockedSheetRow[]>`
        SELECT id, answers, "updatedAt"
        FROM "PromptSheet"
        WHERE "companyId" = ${companyId} AND "draftKey" = ${draftKey}
        FOR UPDATE
      `;

      if (input.sheetUpdatedAt !== undefined) {
        const currentUpdatedAt = locked[0]?.updatedAt?.toISOString() ?? null;
        if (currentUpdatedAt !== input.sheetUpdatedAt) {
          throw new ConflictException(STALE_MESSAGE);
        }
      }

      const data = {
        ...(input.agentName !== undefined ? { agentName: input.agentName } : {}),
        ...(input.agentObjective !== undefined ? { agentObjective: input.agentObjective } : {}),
        serviceModel: input.serviceModel ?? company.serviceModel,
      };

      if (locked.length === 0) {
        await tx.promptSheet.create({
          data: {
            companyId,
            draftKey,
            answers: {},
            ...data,
          },
        });
      } else {
        await tx.promptSheet.update({
          where: { id: locked[0].id },
          data,
        });
      }
    });

    return this.get(companyId, draftKey);
  }

  async markPending(companyId: string, agentId: string): Promise<void> {
    await this.prisma.promptSheet.update({
      where: { companyId_draftKey: { companyId, draftKey: 'draft' } },
      data: { pendingAgentId: agentId },
    });
  }

  async adoptAndClear(companyId: string, agentId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const company = await tx.company.findUnique({
        where: { id: companyId },
        select: { serviceModel: true },
      });
      if (!company) {
        throw new NotFoundException('Empresa não encontrada');
      }

      const draft = await tx.promptSheet.findUnique({
        where: { companyId_draftKey: { companyId, draftKey: 'draft' } },
      });
      if (!draft) {
        const adopted = await tx.promptSheet.findUnique({
          where: { companyId_draftKey: { companyId, draftKey: agentId } },
        });
        if (!adopted) {
          throw new NotFoundException('Rascunho não encontrado');
        }
        return;
      }

      await tx.promptSheet.upsert({
        where: { companyId_draftKey: { companyId, draftKey: agentId } },
        create: {
          companyId,
          draftKey: agentId,
          serviceModel: company.serviceModel,
          answers: draft.answers as Prisma.InputJsonValue,
          agentName: draft.agentName,
          agentObjective: draft.agentObjective,
        },
        update: {
          serviceModel: company.serviceModel,
          answers: draft.answers as Prisma.InputJsonValue,
          agentName: draft.agentName,
          agentObjective: draft.agentObjective,
        },
      });
      await tx.promptSheet.delete({ where: { id: draft.id } });
    });
  }
}
