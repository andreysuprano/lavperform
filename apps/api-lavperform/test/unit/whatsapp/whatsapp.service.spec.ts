import { NotFoundException } from '@nestjs/common';
import { WhatsappInstanceStatus } from '@prisma/client';
import { WhatsappService } from 'src/whatsapp/application/whatsapp.service';

describe('WhatsappService', () => {
  const uazapiClient: any = {
    createInstance: jest.fn(),
    connectInstance: jest.fn(),
    getConnectionState: jest.fn(),
    deleteInstance: jest.fn(),
    getAllInstances: jest.fn(),
    sendMessageWithImage: jest.fn(),
    sendTextMessage: jest.fn(),
    sendTyping: jest.fn(),
    setWebhook: jest.fn(),
    checkNumbers: jest.fn(),
  };

  const whatsappInstanceRepository: any = {
    create: jest.fn(),
    findAll: jest.fn(),
    findById: jest.fn(),
    findByCompanyId: jest.fn(),
    update: jest.fn(),
    updateStatus: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  };

  const companyRepository: any = {
    findById: jest.fn(),
    findAll: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  };

  const aiAgentService: any = {
    ensureActiveAgentWebhook: jest.fn(),
  };

  const checkInstancePool: any = {
    getConnectedInstances: jest.fn(),
    nextIndex: jest.fn(),
    invalidate: jest.fn(),
  };

  const prisma: any = {
    customer: {
      update: jest.fn(),
    },
  };

  const snapshotService: any = {
    upsertFromEvent: jest.fn(),
    markAbsent: jest.fn(),
    upsertForGroup: jest.fn(),
    markAbsentForGroup: jest.fn(),
  };

  const instanceResolver: any = {
    resolveForCompany: jest.fn(),
    listGroupCompanyIds: jest.fn(),
    assertOwnerCanManage: jest.fn(),
  };

  let service: WhatsappService;
  const originalUazapiToken = process.env.UAZAPI_TOKEN;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.UAZAPI_TOKEN;
    snapshotService.upsertFromEvent = jest.fn().mockResolvedValue({});
    snapshotService.markAbsent = jest.fn().mockResolvedValue({});
    snapshotService.upsertForGroup = jest.fn().mockResolvedValue(undefined);
    snapshotService.markAbsentForGroup = jest.fn().mockResolvedValue(undefined);
    instanceResolver.assertOwnerCanManage = jest.fn().mockResolvedValue(undefined);
    instanceResolver.listGroupCompanyIds = jest.fn().mockResolvedValue(['comp1']);
    instanceResolver.resolveForCompany = jest.fn().mockImplementation(async (companyId: string) => {
      const instance = await whatsappInstanceRepository.findByCompanyId(companyId);
      return {
        role: instance ? 'owner' : 'none',
        instance,
        ownerCompany: instance ? { id: companyId, name: 'Comp X' } : null,
        sharedCompanies: [],
      };
    });
    service = new WhatsappService(
      uazapiClient,
      whatsappInstanceRepository,
      companyRepository,
      aiAgentService,
      checkInstancePool,
      prisma,
      snapshotService,
      instanceResolver,
    );
  });

  afterAll(() => {
    if (originalUazapiToken === undefined) {
      delete process.env.UAZAPI_TOKEN;
    } else {
      process.env.UAZAPI_TOKEN = originalUazapiToken;
    }
  });

  describe('createCompanyInstance', () => {
    it('throws when company is missing', async () => {
      companyRepository.findById = jest.fn().mockResolvedValue(null);

      await expect(service.createCompanyInstance('comp1')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('returns connection info for an existing connected instance', async () => {
      companyRepository.findById = jest.fn().mockResolvedValue({ id: 'comp1', name: 'Comp X' });
      whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue({
        id: 'inst1',
        token: 'tok1',
        status: WhatsappInstanceStatus.CONNECTED,
      });

      const result = await service.createCompanyInstance('comp1');

      expect(result).toEqual({
        instanceId: 'inst1',
        qrcode: '',
        pairingCode: '',
        code: '',
        status: WhatsappInstanceStatus.CONNECTED,
        message: '',
      });
      expect(uazapiClient.connectInstance).not.toHaveBeenCalled();
    });

    it('reuses pending instance and requests a new connection', async () => {
      companyRepository.findById = jest.fn().mockResolvedValue({ id: 'comp1', name: 'Comp X' });
      whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue({
        id: 'inst1',
        token: 'tok1',
        status: WhatsappInstanceStatus.PENDING,
      });
      uazapiClient.connectInstance = jest.fn().mockResolvedValue({
        instance: { qrcode: 'qr', paircode: 'pair' },
      });

      const result = await service.createCompanyInstance('comp1');

      expect(uazapiClient.connectInstance).toHaveBeenCalledWith('tok1');
      expect(result).toEqual({
        instanceId: 'inst1',
        qrcode: 'qr',
        pairingCode: 'pair',
        code: 'qr',
        status: WhatsappInstanceStatus.PENDING,
        message: '',
      });
    });

    it('creates instance and returns connection info', async () => {
      companyRepository.findById = jest.fn().mockResolvedValue({ id: 'comp1', name: 'Comp X' });
      whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue(null);
      uazapiClient.createInstance = jest
        .fn()
        .mockResolvedValue({ token: 'new-tok', info: 'scan' });
      uazapiClient.setWebhook = jest.fn().mockResolvedValue(undefined);
      whatsappInstanceRepository.create = jest.fn().mockResolvedValue({
        id: 'inst1',
        name: 'comp-x',
        status: WhatsappInstanceStatus.PENDING,
      });
      uazapiClient.connectInstance = jest.fn().mockResolvedValue({
        instance: { qrcode: 'qr', paircode: 'pair' },
      });

      const result = await service.createCompanyInstance('comp1');

      expect(uazapiClient.createInstance).toHaveBeenCalled();
      expect(uazapiClient.setWebhook).toHaveBeenCalledWith('new-tok', expect.any(String), ['connection']);
      expect(uazapiClient.connectInstance).toHaveBeenCalledWith('new-tok');
      expect(result).toEqual({
        instanceId: 'inst1',
        qrcode: 'qr',
        pairingCode: 'pair',
        code: 'qr',
        status: WhatsappInstanceStatus.PENDING,
        message: 'scan',
      });
    });

    describe('with a disconnected instance', () => {
      beforeEach(() => {
        companyRepository.findById = jest.fn().mockResolvedValue({ id: 'comp1', name: 'Comp X' });
        whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue({
          id: 'inst1',
          token: 'old-tok',
          status: WhatsappInstanceStatus.DISCONNECTED,
        });
        whatsappInstanceRepository.create = jest.fn();
        whatsappInstanceRepository.update = jest.fn().mockResolvedValue({
          id: 'inst1',
          status: WhatsappInstanceStatus.PENDING,
        });
        uazapiClient.createInstance = jest.fn().mockResolvedValue({ token: 'new-tok', info: 'scan' });
      });

      it('reuses it when it still exists on Uazapi', async () => {
        uazapiClient.connectInstance = jest
          .fn()
          .mockResolvedValue({ instance: { qrcode: 'qr', paircode: 'pair' } });

        const result = await service.createCompanyInstance('comp1');

        expect(uazapiClient.connectInstance).toHaveBeenCalledWith('old-tok');
        expect(uazapiClient.createInstance).not.toHaveBeenCalled();
        expect(whatsappInstanceRepository.updateStatus).toHaveBeenCalledWith(
          'inst1',
          WhatsappInstanceStatus.PENDING,
        );
        expect(result).toMatchObject({ qrcode: 'qr', status: WhatsappInstanceStatus.PENDING });
      });

      it('recreates it on the same record when Uazapi no longer has it', async () => {
        uazapiClient.connectInstance = jest
          .fn()
          .mockRejectedValueOnce(new Error('invalid token'))
          .mockResolvedValue({ instance: { qrcode: 'qr', paircode: 'pair' } });
        uazapiClient.getAllInstances = jest.fn().mockResolvedValue([{ token: 'other' }]);

        const result = await service.createCompanyInstance('comp1');

        expect(whatsappInstanceRepository.update).toHaveBeenCalledWith(
          'inst1',
          expect.objectContaining({ token: 'new-tok', status: WhatsappInstanceStatus.PENDING }),
        );
        expect(whatsappInstanceRepository.create).not.toHaveBeenCalled();
        expect(uazapiClient.connectInstance).toHaveBeenLastCalledWith('new-tok');
        expect(result).toMatchObject({ instanceId: 'inst1', qrcode: 'qr' });
      });

      it.each([
        ['it is still listed', () => Promise.resolve([{ token: 'old-tok' }])],
        ['the list is empty', () => Promise.resolve([])],
        ['the list fails', () => Promise.reject(new Error('offline'))],
      ])('does not recreate it when %s', async (_case, list) => {
        uazapiClient.connectInstance = jest.fn().mockRejectedValue(new Error('timeout'));
        uazapiClient.getAllInstances = jest.fn().mockImplementation(list);

        await expect(service.createCompanyInstance('comp1')).rejects.toThrow('timeout');
        expect(uazapiClient.createInstance).not.toHaveBeenCalled();
      });
    });

    it('rethrows error from Uazapi client', async () => {
      companyRepository.findById = jest.fn().mockResolvedValue({ id: 'comp1', name: 'Comp X' });
      whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue(null);
      uazapiClient.createInstance = jest.fn().mockRejectedValue(new Error('uz-fail'));

      await expect(service.createCompanyInstance('comp1')).rejects.toThrow('uz-fail');
    });
  });

  describe('getInstanceConnection', () => {
    it('returns disconnected when instance is absent', async () => {
      whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue(null);

      const result = await service.getInstanceConnection('comp1');

      expect(result).toEqual({ status: WhatsappInstanceStatus.DISCONNECTED });
    });

    it('reuses existing connection info when already connected', async () => {
      whatsappInstanceRepository.findByCompanyId = jest
        .fn()
        .mockResolvedValue({ id: 'inst1', token: 'tok', status: WhatsappInstanceStatus.CONNECTED });

      const result = await service.getInstanceConnection('comp1');

      expect(result).toEqual({
        status: WhatsappInstanceStatus.CONNECTED,
        message: 'Instância já está conectada',
      });
      expect(uazapiClient.connectInstance).not.toHaveBeenCalled();
    });

    it('connects pending instance and updates status', async () => {
      whatsappInstanceRepository.findByCompanyId = jest
        .fn()
        .mockResolvedValue({ id: 'inst2', token: 'tok2', status: WhatsappInstanceStatus.PENDING });
      uazapiClient.connectInstance = jest
        .fn()
        .mockResolvedValue({ instance: { qrcode: 'qr2', paircode: 'pair2' } });
      whatsappInstanceRepository.updateStatus = jest.fn().mockResolvedValue({ id: 'inst2' });

      const result = await service.getInstanceConnection('comp1');

      expect(uazapiClient.connectInstance).toHaveBeenCalledWith('tok2');
      expect(whatsappInstanceRepository.updateStatus).toHaveBeenCalledWith('inst2', WhatsappInstanceStatus.PENDING);
      expect(result).toEqual({
        qrcode: 'qr2',
        pairingCode: 'pair2',
        code: 'qr2',
        status: WhatsappInstanceStatus.PENDING,
        message: 'Escaneie o QR Code para conectar a instância',
      });
    });
  });

  describe('getInstanceStatus', () => {
    it('maps uazapi status and updates when changed', async () => {
      whatsappInstanceRepository.findByCompanyId = jest
        .fn()
        .mockResolvedValue({ id: 'inst1', token: 'tok', companyId: 'comp1', status: WhatsappInstanceStatus.PENDING });
      uazapiClient.getConnectionState = jest
        .fn()
        .mockResolvedValue({ instance: { status: 'connected', name: 'comp-x' } });
      whatsappInstanceRepository.updateStatus = jest
        .fn()
        .mockResolvedValue({ id: 'inst1', status: WhatsappInstanceStatus.CONNECTED });

      const result = await service.getInstanceStatus('comp1');

      expect(whatsappInstanceRepository.updateStatus).toHaveBeenCalledWith('inst1', WhatsappInstanceStatus.CONNECTED);
      expect(aiAgentService.ensureActiveAgentWebhook).toHaveBeenCalledWith('comp1');
      expect(result).toEqual({
        status: WhatsappInstanceStatus.CONNECTED,
        message: 'Instância comp-x está connected',
        phoneNumber: null,
        role: 'owner',
        ownerCompanyName: 'Comp X',
        agentOwnerName: null,
      });
    });

    it('does not ensure agent webhook when transitioning to a non-connected status', async () => {
      whatsappInstanceRepository.findByCompanyId = jest
        .fn()
        .mockResolvedValue({ id: 'inst3', token: 'tok', companyId: 'comp1', status: WhatsappInstanceStatus.CONNECTED });
      uazapiClient.getConnectionState = jest
        .fn()
        .mockResolvedValue({ instance: { status: 'connecting', name: 'inst' } });
      whatsappInstanceRepository.updateStatus = jest.fn().mockResolvedValue({});

      await service.getInstanceStatus('comp1');

      expect(whatsappInstanceRepository.updateStatus).toHaveBeenCalledWith('inst3', WhatsappInstanceStatus.PENDING);
      expect(aiAgentService.ensureActiveAgentWebhook).not.toHaveBeenCalled();
    });

    it('returns disconnected when uazapi state is disconnected', async () => {
      whatsappInstanceRepository.findByCompanyId = jest
        .fn()
        .mockResolvedValue({ id: 'inst2', token: 'tok', status: WhatsappInstanceStatus.DISCONNECTED });
      uazapiClient.getConnectionState = jest
        .fn()
        .mockResolvedValue({ instance: { status: 'disconnected', name: 'inst' } });
      whatsappInstanceRepository.updateStatus = jest.fn();

      const result = await service.getInstanceStatus('comp1');

      expect(result.status).toBe(WhatsappInstanceStatus.DISCONNECTED);
      expect(whatsappInstanceRepository.updateStatus).not.toHaveBeenCalled();
    });

    it('returns disconnected when instance does not exist', async () => {
      whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue(null);

      const result = await service.getInstanceStatus('comp1');

      expect(result).toEqual({
        status: WhatsappInstanceStatus.DISCONNECTED,
        phoneNumber: null,
        role: 'none',
        ownerCompanyName: null,
        agentOwnerName: null,
      });
    });

    it('persists the connected phone number taken from the session jid', async () => {
      whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue({
        id: 'inst1',
        token: 'tok',
        companyId: 'comp1',
        status: WhatsappInstanceStatus.PENDING,
        phoneNumber: null,
      });
      uazapiClient.getConnectionState = jest.fn().mockResolvedValue({
        instance: { status: 'connected', name: 'comp-x' },
        status: { jid: '5511999990000@s.whatsapp.net' },
      });
      whatsappInstanceRepository.updateStatus = jest.fn().mockResolvedValue({});
      whatsappInstanceRepository.update = jest.fn().mockResolvedValue({});

      const result = await service.getInstanceStatus('comp1');

      expect(whatsappInstanceRepository.update).toHaveBeenCalledWith('inst1', {
        phoneNumber: '5511999990000',
      });
      expect(result.phoneNumber).toBe('5511999990000');
    });

    it('falls back to the instance owner when the jid is missing', async () => {
      whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue({
        id: 'inst1',
        token: 'tok',
        companyId: 'comp1',
        status: WhatsappInstanceStatus.CONNECTED,
        phoneNumber: '',
      });
      uazapiClient.getConnectionState = jest.fn().mockResolvedValue({
        instance: { status: 'connected', name: 'comp-x', owner: '5511888880000' },
        status: { jid: '' },
      });
      whatsappInstanceRepository.update = jest.fn().mockResolvedValue({});

      const result = await service.getInstanceStatus('comp1');

      expect(whatsappInstanceRepository.update).toHaveBeenCalledWith('inst1', {
        phoneNumber: '5511888880000',
      });
      expect(result.phoneNumber).toBe('5511888880000');
    });

    it('keeps the last known number when uazapi returns no jid or owner', async () => {
      whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue({
        id: 'inst1',
        token: 'tok',
        companyId: 'comp1',
        status: WhatsappInstanceStatus.CONNECTED,
        phoneNumber: '5511999990000',
      });
      uazapiClient.getConnectionState = jest.fn().mockResolvedValue({
        instance: { status: 'connected', name: 'comp-x' },
        status: {},
      });
      whatsappInstanceRepository.update = jest.fn().mockResolvedValue({});

      const result = await service.getInstanceStatus('comp1');

      expect(whatsappInstanceRepository.update).not.toHaveBeenCalled();
      expect(result.phoneNumber).toBe('5511999990000');
    });

    it('does not rewrite the number when it did not change', async () => {
      whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue({
        id: 'inst1',
        token: 'tok',
        companyId: 'comp1',
        status: WhatsappInstanceStatus.CONNECTED,
        phoneNumber: '5511999990000',
      });
      uazapiClient.getConnectionState = jest.fn().mockResolvedValue({
        instance: { status: 'connected', name: 'comp-x' },
        status: { jid: '5511999990000:12@s.whatsapp.net' },
      });
      whatsappInstanceRepository.update = jest.fn().mockResolvedValue({});

      await service.getInstanceStatus('comp1');

      expect(whatsappInstanceRepository.update).not.toHaveBeenCalled();
    });

    it('returns the last known number while disconnected without clearing it', async () => {
      whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue({
        id: 'inst1',
        token: 'tok',
        companyId: 'comp1',
        status: WhatsappInstanceStatus.CONNECTED,
        phoneNumber: '5511999990000',
      });
      uazapiClient.getConnectionState = jest.fn().mockResolvedValue({
        instance: { status: 'disconnected', name: 'comp-x' },
        status: {},
      });
      whatsappInstanceRepository.updateStatus = jest.fn().mockResolvedValue({});
      whatsappInstanceRepository.update = jest.fn().mockResolvedValue({});

      const result = await service.getInstanceStatus('comp1');

      expect(whatsappInstanceRepository.update).not.toHaveBeenCalled();
      expect(result.status).toBe(WhatsappInstanceStatus.DISCONNECTED);
      expect(result.phoneNumber).toBe('5511999990000');
    });

    it('reports an empty stored number as null', async () => {
      whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue({
        id: 'inst1',
        token: 'tok',
        companyId: 'comp1',
        status: WhatsappInstanceStatus.DISCONNECTED,
        phoneNumber: '',
      });
      uazapiClient.getConnectionState = jest.fn().mockResolvedValue({
        instance: { status: 'disconnected', name: 'comp-x' },
        status: {},
      });

      const result = await service.getInstanceStatus('comp1');

      expect(result.phoneNumber).toBeNull();
    });

    it('maps unknown states to pending and updates when different', async () => {
      whatsappInstanceRepository.findByCompanyId = jest
        .fn()
        .mockResolvedValue({ id: 'inst3', token: 'tok', status: WhatsappInstanceStatus.CONNECTED });
      uazapiClient.getConnectionState = jest
        .fn()
        .mockResolvedValue({ instance: { status: 'connecting', name: 'inst' } });
      whatsappInstanceRepository.updateStatus = jest.fn().mockResolvedValue({});

      const result = await service.getInstanceStatus('comp1');

      expect(whatsappInstanceRepository.updateStatus).toHaveBeenCalledWith('inst3', WhatsappInstanceStatus.PENDING);
      expect(result.status).toBe(WhatsappInstanceStatus.PENDING);
    });
  });

  describe('deleteInstance', () => {
    it('throws when no instance exists', async () => {
      whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue(null);

      await expect(service.deleteInstance('comp1')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('deletes instance remotely and locally', async () => {
      whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue({ id: 'inst1', token: 'tok' });
      uazapiClient.deleteInstance = jest.fn().mockResolvedValue(undefined);
      whatsappInstanceRepository.delete = jest.fn().mockResolvedValue({ id: 'inst1' });

      await service.deleteInstance('comp1');

      expect(uazapiClient.deleteInstance).toHaveBeenCalledWith('tok');
      expect(whatsappInstanceRepository.delete).toHaveBeenCalledWith('inst1');
    });

    it('deletes locally when Uazapi no longer has the instance', async () => {
      whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue({ id: 'inst1', token: 'tok' });
      uazapiClient.deleteInstance = jest.fn().mockRejectedValue(new Error('invalid token'));
      uazapiClient.getAllInstances = jest.fn().mockResolvedValue([{ token: 'other' }]);
      whatsappInstanceRepository.delete = jest.fn().mockResolvedValue(undefined);

      await service.deleteInstance('comp1');

      expect(whatsappInstanceRepository.delete).toHaveBeenCalledWith('inst1');
      expect(snapshotService.markAbsentForGroup).toHaveBeenCalledWith(['comp1']);
    });

    it('propagates errors when deletion fails', async () => {
      whatsappInstanceRepository.findByCompanyId = jest.fn().mockResolvedValue({ id: 'inst1', token: 'tok' });
      uazapiClient.deleteInstance = jest.fn().mockRejectedValue(new Error('fail'));
      uazapiClient.getAllInstances = jest.fn().mockResolvedValue([{ token: 'tok' }]);

      await expect(service.deleteInstance('comp1')).rejects.toThrow('Erro ao deletar instância: fail');
    });
  });

  describe('sendMessageWithImage', () => {
    it('propagates errors from client', async () => {
      uazapiClient.sendMessageWithImage = jest.fn().mockRejectedValue(new Error('provider fail'));

      await expect(service.sendMessageWithImage('1', 'msg', 'url', 'tok')).rejects.toThrow(
        'Erro ao enviar mensagem com imagem',
      );
    });
  });

  describe('sendTyping', () => {
    it('forwards typing event', async () => {
      uazapiClient.sendTyping = jest.fn().mockResolvedValue(undefined);

      await service.sendTyping('5511', 'tok');

      expect(uazapiClient.sendTyping).toHaveBeenCalledWith('5511', 'tok');
    });
  });

  describe('checkWhatsappNumber', () => {
    it('uses the rotated instance token instead of UAZAPI_TOKEN', async () => {
      process.env.UAZAPI_TOKEN = 'global-token';
      checkInstancePool.getConnectedInstances.mockResolvedValue([
        { name: 'a', token: 'tok-a' },
        { name: 'b', token: 'tok-b' },
      ]);
      checkInstancePool.nextIndex.mockReturnValue(0);
      uazapiClient.checkNumbers.mockResolvedValue([{ phone: '5511999999999', exists: true }]);

      const result = await service.checkWhatsappNumber('5511999999999');

      expect(result).toBe(true);
      expect(uazapiClient.checkNumbers).toHaveBeenCalledWith(['5511999999999'], 'tok-a');
      expect(uazapiClient.checkNumbers).not.toHaveBeenCalledWith(
        expect.anything(),
        'global-token',
      );
    });

    it('tries the next instance when the first check fails', async () => {
      checkInstancePool.getConnectedInstances.mockResolvedValue([
        { name: 'a', token: 'tok-a' },
        { name: 'b', token: 'tok-b' },
      ]);
      checkInstancePool.nextIndex.mockReturnValue(0);
      uazapiClient.checkNumbers
        .mockRejectedValueOnce(new Error('instance down'))
        .mockResolvedValueOnce([{ phone: '5511999999999', exists: false }]);

      const result = await service.checkWhatsappNumber('5511999999999');

      expect(result).toBe(false);
      expect(uazapiClient.checkNumbers).toHaveBeenNthCalledWith(1, ['5511999999999'], 'tok-a');
      expect(uazapiClient.checkNumbers).toHaveBeenNthCalledWith(2, ['5511999999999'], 'tok-b');
      expect(checkInstancePool.invalidate).toHaveBeenCalled();
    });

    it('throws when the pool is empty and there is no fallback token', async () => {
      checkInstancePool.getConnectedInstances.mockResolvedValue([]);

      await expect(service.checkWhatsappNumber('5511999999999')).rejects.toThrow(
        'Nenhuma instância Uazapi conectada para validação',
      );
      expect(uazapiClient.checkNumbers).not.toHaveBeenCalled();
    });

    it('falls back to UAZAPI_TOKEN when the pool is empty', async () => {
      process.env.UAZAPI_TOKEN = 'fallback-tok';
      checkInstancePool.getConnectedInstances.mockResolvedValue([]);
      uazapiClient.checkNumbers.mockResolvedValue([{ phone: '5511999999999', exists: true }]);

      const result = await service.checkWhatsappNumber('5511999999999');

      expect(result).toBe(true);
      expect(uazapiClient.checkNumbers).toHaveBeenCalledWith(['5511999999999'], 'fallback-tok');
    });

    it('throws when every connected instance fails', async () => {
      checkInstancePool.getConnectedInstances.mockResolvedValue([
        { name: 'a', token: 'tok-a' },
      ]);
      checkInstancePool.nextIndex.mockReturnValue(0);
      uazapiClient.checkNumbers.mockRejectedValue(new Error('down'));

      await expect(service.checkWhatsappNumber('5511999999999')).rejects.toThrow('down');
      expect(checkInstancePool.invalidate).toHaveBeenCalled();
    });

    it('starts at nextIndex and wraps around the ring', async () => {
      checkInstancePool.getConnectedInstances.mockResolvedValue([
        { name: 'a', token: 'tok-a' },
        { name: 'b', token: 'tok-b' },
        { name: 'c', token: 'tok-c' },
      ]);
      checkInstancePool.nextIndex.mockReturnValue(1);
      uazapiClient.checkNumbers
        .mockRejectedValueOnce(new Error('b down'))
        .mockRejectedValueOnce(new Error('c down'))
        .mockResolvedValueOnce([{ phone: '5511999999999', exists: true }]);

      const result = await service.checkWhatsappNumber('5511999999999');

      expect(result).toBe(true);
      expect(uazapiClient.checkNumbers).toHaveBeenNthCalledWith(1, ['5511999999999'], 'tok-b');
      expect(uazapiClient.checkNumbers).toHaveBeenNthCalledWith(2, ['5511999999999'], 'tok-c');
      expect(uazapiClient.checkNumbers).toHaveBeenNthCalledWith(3, ['5511999999999'], 'tok-a');
    });

    it('returns false when the provider responds with an empty list', async () => {
      checkInstancePool.getConnectedInstances.mockResolvedValue([
        { name: 'a', token: 'tok-a' },
      ]);
      checkInstancePool.nextIndex.mockReturnValue(0);
      uazapiClient.checkNumbers.mockResolvedValue([]);

      await expect(service.checkWhatsappNumber('5511999999999')).resolves.toBe(false);
    });
  });

  describe('validateAndPersistCustomerWhatsapp', () => {
    it('checks the number, persists the result and returns it', async () => {
      jest.spyOn(service, 'checkWhatsappNumber').mockResolvedValue(false);
      prisma.customer.update.mockResolvedValue({});

      const result = await service.validateAndPersistCustomerWhatsapp('cust-1', '5511999999999');

      expect(service.checkWhatsappNumber).toHaveBeenCalledWith('5511999999999');
      expect(prisma.customer.update).toHaveBeenCalledWith({
        where: { id: 'cust-1' },
        data: {
          whatsappVerified: false,
          whatsappVerifiedAt: expect.any(Date),
        },
      });
      expect(result).toBe(false);
    });

    it('persists true when the number exists on WhatsApp', async () => {
      jest.spyOn(service, 'checkWhatsappNumber').mockResolvedValue(true);
      prisma.customer.update.mockResolvedValue({});

      const result = await service.validateAndPersistCustomerWhatsapp('cust-1', '5511999999999');

      expect(prisma.customer.update).toHaveBeenCalledWith({
        where: { id: 'cust-1' },
        data: {
          whatsappVerified: true,
          whatsappVerifiedAt: expect.any(Date),
        },
      });
      expect(result).toBe(true);
    });

    it('propagates check errors without persisting', async () => {
      jest.spyOn(service, 'checkWhatsappNumber').mockRejectedValue(new Error('down'));

      await expect(
        service.validateAndPersistCustomerWhatsapp('cust-1', '5511999999999'),
      ).rejects.toThrow('down');
      expect(prisma.customer.update).not.toHaveBeenCalled();
    });
  });
});
