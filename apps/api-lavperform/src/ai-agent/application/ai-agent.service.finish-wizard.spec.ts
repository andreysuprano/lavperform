import { AiAgentService } from './ai-agent.service';
import type { PrismaService } from '../../prisma/prisma.service';
import type { LavaiAgentApiService } from '../../integrations/over-agent-api/over-agent-api.service';
import type { UazapiClient } from '../../whatsapp/uazapi/uazapi.client';
import type { ConfigService } from '@nestjs/config';
import type { PromptSheetService } from './prompt-sheet.service';

describe('AiAgentService.finishWizard: telefones bloqueados', () => {
  const lavai = { updateFilterConfig: jest.fn() };
  const sheets = { get: jest.fn(), adoptAndClear: jest.fn(), markPending: jest.fn() };
  const service = new AiAgentService(
    {} as PrismaService,
    lavai as unknown as LavaiAgentApiService,
    {} as UazapiClient,
    { get: jest.fn() } as unknown as ConfigService,
    sheets as unknown as PromptSheetService,
  );

  const sheetWith = (answers: Record<string, string>) => ({
    agentName: 'Aria',
    agentObjective: 'Responder clientes',
    pendingAgentId: 'agente-1',
    serviceModel: 'SELF_SERVICE',
    answers,
  });

  beforeEach(() => jest.clearAllMocks());

  it('grava os números bloqueados nos filtros do agente criado', async () => {
    sheets.get.mockResolvedValue(sheetWith({ blockedPhones: '5511999998888,554133334444' }));

    await expect(service.finishWizard('empresa-1')).resolves.toEqual({ id: 'agente-1' });

    expect(lavai.updateFilterConfig).toHaveBeenCalledWith('agente-1', {
      blockedPhones: ['5511999998888', '554133334444'],
    });
    expect(sheets.adoptAndClear).toHaveBeenCalledWith('empresa-1', 'agente-1');
  });

  it('não mexe nos filtros quando não há número bloqueado', async () => {
    sheets.get.mockResolvedValue(sheetWith({ blockedPhones: 'Não tem' }));

    await service.finishWizard('empresa-1');

    expect(lavai.updateFilterConfig).not.toHaveBeenCalled();
  });
});
