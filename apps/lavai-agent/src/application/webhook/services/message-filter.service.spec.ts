import { MessageFilterService } from './message-filter.service';
import { MessageType } from '../types/incoming-message.types';
import type { IncomingMessage } from '../types/incoming-message.types';
import type { AgentWithConfigsData } from '../../agent/ports/agent.repository.port';

describe('MessageFilterService', () => {
  const humanTakeover = {
    isInTakeover: jest.fn(),
    setTakeover: jest.fn(),
    clearTakeover: jest.fn(),
  };
  const humanRelease = { release: jest.fn() };
  const idleClose = { cancelChat: jest.fn() };
  const typingPause = { clearAll: jest.fn() };
  const messageBuffer = { discard: jest.fn() };

  const service = new MessageFilterService(
    humanTakeover as never,
    humanRelease as never,
    idleClose as never,
    typingPause as never,
    messageBuffer as never,
  );

  const baseMessage = {
    webhookEventId: 'evt-1',
    companyId: 'company-1',
    messageId: 'msg-1',
    chatId: '5511999999999',
    senderId: 'sender-1',
    senderName: 'Staff',
    senderPhone: '5511999999999',
    isFromMe: false,
    wasSentByApi: false,
    isGroup: false,
    timestamp: Date.now(),
    instanceName: 'inst-1',
    instanceToken: 'tok-1',
    type: MessageType.TEXT,
    text: 'ok, vou atender',
  } as IncomingMessage;

  const agentWithIgnore = {
    id: 'agent-1',
    filterConfig: null,
    notificationConfig: {
      helpNotificationEnabled: true,
      helpNotificationPhone: '5511999999999',
      helpNotificationIgnoreReplies: true,
    },
  } as unknown as AgentWithConfigsData;

  beforeEach(() => {
    jest.clearAllMocks();
    humanTakeover.isInTakeover.mockResolvedValue(false);
  });

  it('descarta mensagem do telefone de notificação quando ignore está ligado', async () => {
    const result = await service.checkAccess(baseMessage, agentWithIgnore);

    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/ignorado/i);
  });

  it('descarta mesmo com DDI ausente no sender', async () => {
    const result = await service.checkAccess(
      { ...baseMessage, senderPhone: '11999999999', chatId: '11999999999' },
      agentWithIgnore,
    );

    expect(result.allowed).toBe(false);
  });

  it('permite mensagem do staff quando ignore está desligado', async () => {
    const agent = {
      ...agentWithIgnore,
      notificationConfig: {
        ...agentWithIgnore.notificationConfig,
        helpNotificationIgnoreReplies: false,
      },
    } as unknown as AgentWithConfigsData;

    const result = await service.checkAccess(baseMessage, agent);

    expect(result.allowed).toBe(true);
  });

  it('não renova o bloqueio quando a mensagem inteira é o termo', async () => {
    humanTakeover.isInTakeover.mockResolvedValue(true);
    const agent = {
      id: 'agent-1',
      filterConfig: null,
      notificationConfig: null,
      journeyConfig: { humanReleaseKeyword: '#ia' },
    } as unknown as AgentWithConfigsData;

    const result = await service.checkAccess(
      { ...baseMessage, isFromMe: true, wasSentByApi: false, text: '#IA' },
      agent,
    );

    expect(result.allowed).toBe(false);
    expect(typingPause.clearAll).toHaveBeenCalledWith('agent-1', '5511999999999');
    expect(messageBuffer.discard).toHaveBeenCalledWith('agent-1', '5511999999999');
    expect(humanRelease.release).toHaveBeenCalledWith('agent-1', '5511999999999');
    expect(typingPause.clearAll.mock.invocationCallOrder[0]).toBeLessThan(
      humanRelease.release.mock.invocationCallOrder[0],
    );
    expect(messageBuffer.discard.mock.invocationCallOrder[0]).toBeLessThan(
      humanRelease.release.mock.invocationCallOrder[0],
    );
    expect(idleClose.cancelChat).not.toHaveBeenCalled();
    expect(humanTakeover.setTakeover).not.toHaveBeenCalled();
    expect(humanTakeover.clearTakeover).not.toHaveBeenCalled();
  });

  it('renova os 10 minutos quando o atendente escreve outra coisa', async () => {
    const agent = {
      id: 'agent-1',
      filterConfig: null,
      notificationConfig: null,
      journeyConfig: { humanReleaseKeyword: '#ia' },
    } as unknown as AgentWithConfigsData;

    await service.checkAccess(
      { ...baseMessage, isFromMe: true, wasSentByApi: false, text: '#ia obrigado' },
      agent,
    );

    expect(typingPause.clearAll).toHaveBeenCalledWith('agent-1', '5511999999999');
    expect(messageBuffer.discard).toHaveBeenCalledWith('agent-1', '5511999999999');
    expect(idleClose.cancelChat).toHaveBeenCalledWith('agent-1', '5511999999999');
    expect(humanTakeover.setTakeover).toHaveBeenCalledWith('agent-1', '5511999999999');
    expect(typingPause.clearAll.mock.invocationCallOrder[0]).toBeLessThan(
      humanTakeover.setTakeover.mock.invocationCallOrder[0],
    );
    expect(messageBuffer.discard.mock.invocationCallOrder[0]).toBeLessThan(
      humanTakeover.setTakeover.mock.invocationCallOrder[0],
    );
    expect(idleClose.cancelChat.mock.invocationCallOrder[0]).toBeLessThan(
      humanTakeover.setTakeover.mock.invocationCallOrder[0],
    );
    expect(humanTakeover.clearTakeover).not.toHaveBeenCalled();
    expect(humanRelease.release).not.toHaveBeenCalled();
  });

  it('não responde nada ao telefone bloqueado, mesmo salvo em outro formato', async () => {
    const agent = {
      id: 'agent-1',
      filterConfig: { allowedPhones: [], allowedGroups: [], blockedPhones: ['5511999999999'] },
      notificationConfig: null,
    } as unknown as AgentWithConfigsData;

    const result = await service.checkAccess(
      { ...baseMessage, senderPhone: '551199999999', chatId: '551199999999@s.whatsapp.net' },
      agent,
    );

    expect(result).toEqual({ allowed: false, reason: 'Telefone bloqueado' });
    expect(humanTakeover.isInTakeover).not.toHaveBeenCalled();
  });

  it('responde quem não está na lista de bloqueados', async () => {
    const agent = {
      id: 'agent-1',
      filterConfig: { allowedPhones: [], allowedGroups: [], blockedPhones: ['5541988887777'] },
      notificationConfig: null,
    } as unknown as AgentWithConfigsData;

    const result = await service.checkAccess(baseMessage, agent);

    expect(result.allowed).toBe(true);
  });

  it('não responde o cliente enquanto o atendente está em controle', async () => {
    humanTakeover.isInTakeover.mockResolvedValue(true);
    const agent = {
      id: 'agent-1',
      filterConfig: null,
      notificationConfig: null,
    } as unknown as AgentWithConfigsData;

    const result = await service.checkAccess(
      { ...baseMessage, isFromMe: false, text: 'como funciona?' },
      agent,
    );

    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/atendente/i);
  });

  it('não coloca o chat em espera quando a conta manda o cartão de saudação', async () => {
    const agent = {
      id: 'agent-1',
      filterConfig: null,
      notificationConfig: null,
      journeyConfig: { humanReleaseKeyword: '#ia' },
    } as unknown as AgentWithConfigsData;
    const card = 'Seja bem vindo(a). '.repeat(12);

    const result = await service.checkAccess(
      { ...baseMessage, isFromMe: true, wasSentByApi: false, text: card },
      agent,
    );

    expect(result.allowed).toBe(false);
    expect(humanTakeover.setTakeover).not.toHaveBeenCalled();
    expect(idleClose.cancelChat).not.toHaveBeenCalled();
    expect(typingPause.clearAll).not.toHaveBeenCalled();
    expect(messageBuffer.discard).not.toHaveBeenCalled();
  });

  it('não coloca o chat em espera quando a mensagem é de um fluxo', async () => {
    const agent = {
      id: 'agent-1',
      filterConfig: null,
      notificationConfig: null,
    } as unknown as AgentWithConfigsData;

    await service.checkAccess(
      {
        ...baseMessage,
        isFromMe: true,
        wasSentByApi: false,
        sentByAutomation: true,
        text: 'Olá',
      },
      agent,
    );

    expect(humanTakeover.setTakeover).not.toHaveBeenCalled();
    expect(typingPause.clearAll).not.toHaveBeenCalled();
    expect(messageBuffer.discard).not.toHaveBeenCalled();
  });

  it('não cancela o prazo quando a mensagem saiu pela API', async () => {
    const agent = {
      id: 'agent-1',
      filterConfig: null,
      notificationConfig: null,
      journeyConfig: { humanReleaseKeyword: '#ia' },
    } as unknown as AgentWithConfigsData;

    await service.checkAccess(
      { ...baseMessage, isFromMe: true, wasSentByApi: true, text: 'resposta do bot' },
      agent,
    );

    expect(idleClose.cancelChat).not.toHaveBeenCalled();
    expect(humanTakeover.setTakeover).not.toHaveBeenCalled();
    expect(humanRelease.release).not.toHaveBeenCalled();
    expect(typingPause.clearAll).not.toHaveBeenCalled();
    expect(messageBuffer.discard).not.toHaveBeenCalled();
  });
});

