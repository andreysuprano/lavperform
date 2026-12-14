import { MetaAccessIssueService } from 'src/integrations/meta/application/meta-access-issue.service';

const companyId = 'company-1';
const lostAccess = {
  response: {
    data: {
      error: {
        message: "Unsupported get request. Object with ID 'waba-1' does not exist",
        code: 100,
        error_subcode: 33,
      },
    },
  },
};

describe('MetaAccessIssueService', () => {
  function build() {
    const prisma: any = {
      metaIntegration: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const metaGraphClient = {
      probeWabaAccess: jest.fn().mockResolvedValue(undefined),
    };
    const service = new MetaAccessIssueService(prisma, metaGraphClient as any);
    return { service, prisma, metaGraphClient };
  }

  it('abre o alerta só quando ainda não havia um aberto', async () => {
    const { service, prisma } = build();

    await service.report(companyId, 'sem acesso');

    expect(prisma.metaIntegration.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.metaIntegration.updateMany).toHaveBeenCalledWith({
      where: { companyId, metaAccessIssueAt: null },
      data: {
        metaAccessIssueAt: expect.any(Date),
        metaAccessIssueMessage: 'sem acesso',
      },
    });
  });

  it('com alerta aberto, só atualiza a mensagem e mantém a data original', async () => {
    const { service, prisma } = build();
    prisma.metaIntegration.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });

    await service.report(companyId, 'outra mensagem');

    expect(prisma.metaIntegration.updateMany).toHaveBeenLastCalledWith({
      where: { companyId },
      data: { metaAccessIssueMessage: 'outra mensagem' },
    });
  });

  it('ignora erros da Meta que não são de acesso', async () => {
    const { service, prisma } = build();

    await service.reportIfAccessError(companyId, {
      response: { data: { error: { code: 100, error_subcode: 2388023, message: 'categoria' } } },
    });

    expect(prisma.metaIntegration.updateMany).not.toHaveBeenCalled();
  });

  it('abre o alerta na checagem diária e limpa quando a WABA volta', async () => {
    const { service, prisma, metaGraphClient } = build();
    prisma.metaIntegration.findMany.mockResolvedValue([
      { companyId, wabaId: 'waba-1', accessToken: 'token', metaAccessIssueAt: null },
      {
        companyId: 'company-2',
        wabaId: 'waba-2',
        accessToken: 'token',
        metaAccessIssueAt: new Date('2026-11-20T00:00:00.000Z'),
      },
    ]);
    metaGraphClient.probeWabaAccess
      .mockRejectedValueOnce(lostAccess)
      .mockResolvedValueOnce(undefined);

    const result = await service.checkActiveIntegrations();

    expect(result).toEqual({ checked: 2, lost: 1, restored: 1 });
    expect(prisma.metaIntegration.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { companyId, metaAccessIssueAt: null },
      }),
    );
    expect(prisma.metaIntegration.updateMany).toHaveBeenCalledWith({
      where: { companyId: 'company-2', metaAccessIssueAt: { not: null } },
      data: { metaAccessIssueAt: null, metaAccessIssueMessage: null },
    });
  });

  it('não alerta em falha transitória da Graph API', async () => {
    const { service, prisma, metaGraphClient } = build();
    prisma.metaIntegration.findMany.mockResolvedValue([
      { companyId, wabaId: 'waba-1', accessToken: 'token', metaAccessIssueAt: null },
    ]);
    metaGraphClient.probeWabaAccess.mockRejectedValue(new Error('socket hang up'));

    const result = await service.checkActiveIntegrations();

    expect(result.lost).toBe(0);
    expect(prisma.metaIntegration.updateMany).not.toHaveBeenCalled();
  });

  it('expõe o alerta para o app só quando está aberto', () => {
    const at = new Date('2026-12-01T10:00:00.000Z');
    expect(
      MetaAccessIssueService.toIssue({ metaAccessIssueAt: at, metaAccessIssueMessage: 'x' }),
    ).toEqual({ detectedAt: at, message: 'x' });
    expect(
      MetaAccessIssueService.toIssue({ metaAccessIssueAt: null, metaAccessIssueMessage: null }),
    ).toBeNull();
  });
});
