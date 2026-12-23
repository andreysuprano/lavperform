import {
  Injectable,
  NotFoundException,
  Logger,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import type { Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { LavaiAgentApiService } from '../../integrations/over-agent-api/over-agent-api.service';
import { UazapiClient } from '../../whatsapp/uazapi/uazapi.client';
import { CreateAgentDto } from './dto/create-agent.dto';
import { UpdateAgentBaseDto } from './dto/update-agent-base.dto';
import { UpdatePersonaDto } from './dto/update-persona.dto';
import { UpdateModelConfigDto } from './dto/update-model-config.dto';
import { UpdateMemoryConfigDto } from './dto/update-memory-config.dto';
import { UpdateMediaConfigDto } from './dto/update-media-config.dto';
import { UpdateFilterConfigDto } from './dto/update-filter-config.dto';
import { UpdateJourneyConfigDto } from './dto/update-journey-config.dto';
import { UpdateNotificationConfigDto } from './dto/update-notification-config.dto';
import { CreateMcpServerDto } from './dto/create-mcp-server.dto';
import { UpdateMcpServerDto } from './dto/update-mcp-server.dto';
import { CreateKnowledgeFileDto, UpdateKnowledgeFileDto } from './dto/knowledge-file.dto';
import { PromptSheetService } from './prompt-sheet.service';
import { BLOCKED_PHONES_KEY, blockedPhonesFrom } from './blocked-phones-answer';

type OverAgentAgent = {
  id: string;
  companyId: string;
  active?: boolean;
  instanceName?: string;
};

@Injectable()
export class AiAgentService {
  private readonly logger = new Logger(AiAgentService.name);
  private readonly aiAgentWebhookBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly lavaiAgentApi: LavaiAgentApiService,
    private readonly uazapiClient: UazapiClient,
    private readonly configService: ConfigService,
    private readonly promptSheetService: PromptSheetService,
  ) {
    // URL pública alcançável pela UAZAPI (não use host interno tipo lavai-agent:3000).
    this.aiAgentWebhookBaseUrl =
      this.configService.get<string>('LAVAI_AGENT_WEBHOOK_BASE_URL') ??
      this.configService.get<string>('BASE_URL_AGENTES') ??
      this.configService.get<string>('AI_AGENT_WEBHOOK_BASE_URL') ??
      this.configService.get<string>('LAVAI_AGENT_BASE_URL') ??
      this.configService.get<string>('OVER_AGENT_BASE_URL') ??
      'http://localhost:3000';
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  private async getOverAgentCompanyId(companyId: string): Promise<string> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { overAgentCompanyId: true },
    });

    if (!company) {
      throw new NotFoundException('Empresa não encontrada');
    }

    if (!company.overAgentCompanyId) {
      throw new NotFoundException(
        'Empresa ainda não provisionada no LavAI Agent. Aguarde ou contate o suporte.',
      );
    }

    return company.overAgentCompanyId;
  }

  private buildAgentWebhookUrl(overAgentCompanyId: string, agentId: string): string {
    const base = this.aiAgentWebhookBaseUrl.replace(/\/$/, '');
    return `${base}/webhooks/${overAgentCompanyId}/${agentId}`;
  }

  private async setupAgentWebhook(
    internalCompanyId: string,
    agent: OverAgentAgent,
  ): Promise<void> {
    const { id: agentId, companyId: overAgentCompanyId } = agent;

    const whatsappInstance = await this.prisma.whatsappInstance.findUnique({
      where: { companyId: internalCompanyId },
    });

    if (!whatsappInstance) {
      const share = await this.prisma.whatsappInstanceShare.findUnique({
        where: { companyId: internalCompanyId },
      });

      if (share) {
        this.logger.log(
          `Empresa ${internalCompanyId} compartilha WhatsApp; webhook do agente permanece na loja dona`,
        );
        return;
      }

      throw new NotFoundException(
        'Instância WhatsApp não encontrada para esta empresa. Conecte o WhatsApp antes de criar ou ativar o agente.',
      );
    }

    const webhookUrl = this.buildAgentWebhookUrl(overAgentCompanyId, agentId);
    const webhookPathSuffix = `/webhooks/${overAgentCompanyId}/${agentId}`;
    const events = ['messages', 'presence'];

    const existingWebhooks = await this.uazapiClient.getWebhooks(whatsappInstance.token);

    const matchingWebhook = existingWebhooks.find((webhook) => webhook.url === webhookUrl);
    if (matchingWebhook) {
      if (matchingWebhook.id) {
        await this.uazapiClient.setWebhook(whatsappInstance.token, webhookUrl, events, {
          action: 'update',
          id: matchingWebhook.id,
          excludeMessages: ['wasSentByApi', 'isGroupYes'],
        });
        this.logger.log(
          `Webhook do agente ${agentId} atualizado na instância ${whatsappInstance.name}: ${webhookUrl}`,
        );
      } else {
        this.logger.error(
          `Webhook do agente ${agentId} já existe sem id na instância ${whatsappInstance.name}: ${webhookUrl}`,
        );
      }
      return;
    }

    // Webhooks que apontam para este agente mas com URL base incorreta
    // (ex.: localhost gravado antes de configurar a URL pública). Precisam ser
    // removidos antes de recriar com a URL correta.
    const staleWebhooks = existingWebhooks.filter(
      (webhook) =>
        typeof webhook.url === 'string' &&
        webhook.url.endsWith(webhookPathSuffix) &&
        webhook.url !== webhookUrl,
    );

    for (const stale of staleWebhooks) {
      if (!stale.id) {
        continue;
      }
      try {
        await this.uazapiClient.setWebhook(
          whatsappInstance.token,
          stale.url ?? webhookUrl,
          events,
          { action: 'delete', id: stale.id },
        );
        this.logger.log(
          `Webhook desatualizado do agente ${agentId} removido da instância ${whatsappInstance.name}: ${stale.url}`,
        );
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(
          `Falha ao remover webhook desatualizado do agente ${agentId} (${stale.url}): ${message}`,
        );
      }
    }

    await this.uazapiClient.setWebhook(
      whatsappInstance.token,
      webhookUrl,
      events,
      {
        action: 'add',
        excludeMessages: ['wasSentByApi', 'isGroupYes'],
      },
    );

    this.logger.log(
      `Webhook do agente ${agentId} criado na instância ${whatsappInstance.name}: ${webhookUrl}`,
    );
  }

  /**
   * Reaplica setupAgentWebhook quando a instância fica CONNECTED e já existe agente ativo.
   * Erros são logados e não propagados para não interromper o fluxo de conexão.
   */
  async ensureActiveAgentWebhook(companyId: string): Promise<void> {
    try {
      const agents = (await this.listAgents(companyId)) as OverAgentAgent[];
      const activeAgent = agents.find((agent) => agent.active === true);

      if (!activeAgent) {
        this.logger.log(
          `Nenhum agente ativo para company ${companyId}; webhook da IA não reconfigurado`,
        );
        return;
      }

      await this.setupAgentWebhook(companyId, activeAgent);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Falha ao garantir webhook da IA para company ${companyId}: ${message}`,
      );
    }
  }

  private async getInternalCompanyIdByOverAgentCompanyId(
    overAgentCompanyId: string,
  ): Promise<string> {
    const company = await this.prisma.company.findFirst({
      where: { overAgentCompanyId },
      select: { id: true },
    });

    if (!company) {
      throw new NotFoundException(
        'Empresa não encontrada para o overAgentCompanyId informado.',
      );
    }

    return company.id;
  }

  // ─── Provisionamento ────────────────────────────────────────────────────────

  /**
   * Cria a company correspondente no over-agent-api e armazena o ID retornado.
   * Chamado automaticamente quando uma empresa é criada no sistema.
   */
  async provisionCompany(companyId: string): Promise<void> {
    const company = await this.findCompanyForProvisioning(companyId);

    if (company.overAgentCompanyId) {
      this.logger.log(`Empresa ${companyId} já provisionada no over-agent: ${company.overAgentCompanyId}`);
      return;
    }

    await this.linkAgentCompany(company);
  }

  private async findCompanyForProvisioning(companyId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, name: true, slug: true, email: true, phone: true, overAgentCompanyId: true },
    });

    if (!company) {
      throw new NotFoundException('Empresa não encontrada');
    }

    return company;
  }

  /**
   * Liga a empresa à company do LavAI Agent e grava o ID. Reaproveita a de mesmo
   * slug, porque o slug é único lá e uma segunda criação falharia.
   */
  private async linkAgentCompany(
    company: Awaited<ReturnType<AiAgentService['findCompanyForProvisioning']>>,
  ): Promise<string> {
    const slug = company.slug ?? company.id;
    const existing = (await this.lavaiAgentApi.listCompanies()).find((item) => item.slug === slug);

    const overAgentCompanyId =
      existing?.id ??
      ((
        await this.lavaiAgentApi.createCompany({
          name: company.name,
          slug,
          email: company.email ?? undefined,
          phone: company.phone ?? undefined,
        })
      )['id'] as string);

    await this.prisma.company.update({
      where: { id: company.id },
      data: { overAgentCompanyId },
    });

    this.logger.log(`Empresa ${company.id} provisionada no over-agent com ID: ${overAgentCompanyId}`);
    return overAgentCompanyId;
  }

  /**
   * Garante que o ID gravado ainda existe no LavAI Agent antes de criar algo nele.
   * Um ID órfão faz a criação do agente falhar com erro 500.
   */
  private async ensureAgentCompany(companyId: string): Promise<string> {
    const company = await this.findCompanyForProvisioning(companyId);

    if (company.overAgentCompanyId) {
      try {
        await this.lavaiAgentApi.getCompany(company.overAgentCompanyId);
        return company.overAgentCompanyId;
      } catch (error) {
        if (!(error instanceof NotFoundException)) {
          throw error;
        }
        this.logger.warn(
          `Empresa ${companyId}: ID ${company.overAgentCompanyId} não existe no LavAI Agent. Provisionando novamente.`,
        );
      }
    }

    return this.linkAgentCompany(company);
  }

  // ─── Agents ─────────────────────────────────────────────────────────────────

  async createAgent(companyId: string, dto: CreateAgentDto) {
    const overAgentCompanyId = await this.ensureAgentCompany(companyId);
    const agent = (await this.lavaiAgentApi.createAgent(
      overAgentCompanyId,
      dto as unknown as Record<string, unknown>,
    )) as OverAgentAgent;

    await this.setupAgentWebhook(companyId, agent);

    return agent;
  }

  async listAgents(companyId: string) {
    const overAgentCompanyId = await this.getOverAgentCompanyId(companyId);
    return this.lavaiAgentApi.listAgents(overAgentCompanyId);
  }

  async getAgent(agentId: string) {
    return this.lavaiAgentApi.getAgent(agentId);
  }

  /**
   * Garante que o agente é da empresa selecionada. Impede que uma tela aberta
   * com o agente de uma empresa grave nele com a empresa de outra selecionada.
   */
  async assertAgentBelongsToCompany(companyId: string, agentId: string): Promise<void> {
    const [overAgentCompanyId, agent] = await Promise.all([
      this.getOverAgentCompanyId(companyId),
      this.lavaiAgentApi.getAgent(agentId) as Promise<OverAgentAgent | null>,
    ]);
    if (!agent || agent.companyId !== overAgentCompanyId) {
      throw new NotFoundException('Agente não pertence a esta empresa');
    }
  }

  async updateAgent(agentId: string, dto: UpdateAgentBaseDto) {
    return this.lavaiAgentApi.updateAgent(agentId, dto as unknown as Record<string, unknown>);
  }

  async toggleAgent(agentId: string) {
    const agent = (await this.lavaiAgentApi.toggleAgent(agentId)) as OverAgentAgent;

    if (agent.active) {
      const internalCompanyId = await this.getInternalCompanyIdByOverAgentCompanyId(
        agent.companyId,
      );
      await this.setupAgentWebhook(internalCompanyId, agent);
    }

    return agent;
  }

  async deleteAgent(agentId: string) {
    return this.lavaiAgentApi.deleteAgent(agentId);
  }

  // ─── Agent Configs ───────────────────────────────────────────────────────────

  async updatePersona(agentId: string, dto: UpdatePersonaDto) {
    return this.lavaiAgentApi.updatePersona(agentId, dto as unknown as Record<string, unknown>);
  }

  async updateModelConfig(agentId: string, dto: UpdateModelConfigDto) {
    return this.lavaiAgentApi.updateModelConfig(agentId, dto as unknown as Record<string, unknown>);
  }

  async updateMemoryConfig(agentId: string, dto: UpdateMemoryConfigDto) {
    return this.lavaiAgentApi.updateMemoryConfig(agentId, dto as unknown as Record<string, unknown>);
  }

  async updateMediaConfig(agentId: string, dto: UpdateMediaConfigDto) {
    return this.lavaiAgentApi.updateMediaConfig(agentId, dto as unknown as Record<string, unknown>);
  }

  async updateFilterConfig(agentId: string, dto: UpdateFilterConfigDto) {
    return this.lavaiAgentApi.updateFilterConfig(agentId, dto as unknown as Record<string, unknown>);
  }

  async updateNotificationConfig(agentId: string, dto: UpdateNotificationConfigDto) {
    return this.lavaiAgentApi.updateNotificationConfig(
      agentId,
      dto as unknown as Record<string, unknown>,
    );
  }

  async updateJourneyConfig(agentId: string, dto: UpdateJourneyConfigDto) {
    return this.lavaiAgentApi.updateJourneyConfig(
      agentId,
      dto as unknown as Record<string, unknown>,
    );
  }

  // ─── Webhook ──────────────────────────────────────────────────────────────

  async updateAgentWebhook(companyId: string, agentId: string) {
    const agent = (await this.getAgent(agentId)) as unknown as OverAgentAgent;

    if (!agent) {
      throw new NotFoundException('Agente não encontrado');
    }

    const overAgentCompanyId = await this.getOverAgentCompanyId(companyId);
    if (agent.companyId !== overAgentCompanyId) {
      throw new NotFoundException('Agente não pertence a esta empresa');
    }

    await this.setupAgentWebhook(companyId, agent);

    return { success: true, message: 'Webhook do agente atualizado com sucesso.' };
  }

  // ─── MCP Servers ─────────────────────────────────────────────────────────────

  async createMcpServer(agentId: string, dto: CreateMcpServerDto) {
    return this.lavaiAgentApi.createMcpServer(agentId, dto as unknown as Record<string, unknown>);
  }

  async listMcpServers(agentId: string) {
    return this.lavaiAgentApi.listMcpServers(agentId);
  }

  async getMcpServer(mcpServerId: string) {
    return this.lavaiAgentApi.getMcpServer(mcpServerId);
  }

  async updateMcpServer(mcpServerId: string, dto: UpdateMcpServerDto) {
    return this.lavaiAgentApi.updateMcpServer(mcpServerId, dto as unknown as Record<string, unknown>);
  }

  async toggleMcpServer(mcpServerId: string) {
    return this.lavaiAgentApi.toggleMcpServer(mcpServerId);
  }

  async deleteMcpServer(mcpServerId: string) {
    return this.lavaiAgentApi.deleteMcpServer(mcpServerId);
  }

  // ─── LLM Models ─────────────────────────────────────────────────────────────

  async listLlmModels() {
    return this.lavaiAgentApi.listLlmModels();
  }

  // ─── Conversas ──────────────────────────────────────────────────────────────

  async listConversations(
    agentId: string,
    query: { page?: number; limit?: number; search?: string } = {},
  ) {
    return this.lavaiAgentApi.listConversations(agentId, query);
  }

  async listConversationMessages(agentId: string, conversationId: string) {
    return this.lavaiAgentApi.listConversationMessages(agentId, conversationId);
  }

  // ─── Knowledge files (adapter → LavAI knowledge-bases) ─────────────────────

  private parseKnowledgeDescription(description: string | null): {
    fileUrl: string;
    status: 'PENDING' | 'PROCESSING' | 'READY' | 'ERROR';
  } {
    if (!description) {
      return { fileUrl: '', status: 'READY' };
    }
    try {
      const parsed = JSON.parse(description) as {
        fileUrl?: string;
        status?: 'PENDING' | 'PROCESSING' | 'READY' | 'ERROR';
      };
      return {
        fileUrl: parsed.fileUrl ?? '',
        status: parsed.status ?? 'READY',
      };
    } catch {
      return { fileUrl: description, status: 'READY' };
    }
  }

  private mapKnowledgeBaseToFile(
    kb: {
      id: string;
      agentId: string | null;
      name: string;
      description: string | null;
      active: boolean;
      createdAt: string;
      updatedAt: string;
    },
    agentId: string,
  ) {
    const meta = this.parseKnowledgeDescription(kb.description);
    return {
      id: kb.id,
      agentId,
      fileName: kb.name,
      fileUrl: meta.fileUrl,
      active: kb.active,
      status: meta.status,
      createdAt: kb.createdAt,
      updatedAt: kb.updatedAt,
    };
  }

  async listKnowledgeFiles(companyId: string, agentId: string) {
    const overAgentCompanyId = await this.getOverAgentCompanyId(companyId);
    const bases = await this.lavaiAgentApi.listKnowledgeBases(overAgentCompanyId);
    return bases
      .filter((kb) => kb.agentId === agentId)
      .map((kb) => this.mapKnowledgeBaseToFile(kb, agentId));
  }

  private async fetchFileContent(fileUrl: string): Promise<string> {
    const response = await fetch(fileUrl);
    if (!response.ok) {
      throw new NotFoundException('Não foi possível baixar o arquivo para indexação.');
    }
    return response.text();
  }

  async createKnowledgeFile(
    companyId: string,
    agentId: string,
    dto: CreateKnowledgeFileDto,
  ) {
    const overAgentCompanyId = await this.getOverAgentCompanyId(companyId);
    const description = JSON.stringify({
      fileUrl: dto.fileUrl,
      status: 'PROCESSING',
    });

    const kb = await this.lavaiAgentApi.createKnowledgeBase(overAgentCompanyId, {
      name: dto.fileName,
      description,
      agentId,
    });

    const content = await this.fetchFileContent(dto.fileUrl);
    await this.lavaiAgentApi.ingestKnowledgeBase(overAgentCompanyId, kb.id, {
      content,
      metadata: { fileUrl: dto.fileUrl, fileName: dto.fileName },
    });

    return this.mapKnowledgeBaseToFile(
      {
        ...kb,
        description: JSON.stringify({
          fileUrl: dto.fileUrl,
          status: 'READY',
        }),
      },
      agentId,
    );
  }

  async updateKnowledgeFile(
    companyId: string,
    agentId: string,
    fileId: string,
    dto: UpdateKnowledgeFileDto,
  ) {
    const files = await this.listKnowledgeFiles(companyId, agentId);
    const existing = files.find((f) => f.id === fileId);
    if (!existing) {
      throw new NotFoundException('Arquivo de conhecimento não encontrado');
    }

    return {
      ...existing,
      fileName: dto.fileName ?? existing.fileName,
      fileUrl: dto.fileUrl ?? existing.fileUrl,
      active: dto.active ?? existing.active,
    };
  }

  async deleteKnowledgeFile(companyId: string, agentId: string, fileId: string) {
    const files = await this.listKnowledgeFiles(companyId, agentId);
    if (!files.some((f) => f.id === fileId)) {
      throw new NotFoundException('Arquivo de conhecimento não encontrado');
    }
    this.logger.warn(
      `deleteKnowledgeFile: remoção de KB ${fileId} pendente de endpoint no LavAI Agent`,
    );
  }

  // ─── Prompt studio ──────────────────────────────────────────────────────────

  generatePrompt(dto: Record<string, unknown>, agentId?: string) {
    return this.lavaiAgentApi.generatePrompt(dto, agentId);
  }

  testPrompt(
    dto: {
      document: unknown;
      question: string;
      modelName?: string;
      ragChunks?: Array<{ content: string; score: number; id: string }>;
    },
    agentId?: string,
  ) {
    return this.lavaiAgentApi.testPrompt(dto, agentId);
  }

  async proposePromptEdit(
    companyId: string,
    dto: Record<string, unknown>,
    agentId?: string,
  ) {
    const draftKey = agentId ?? 'draft';
    const sheet = await this.promptSheetService.get(companyId, draftKey);
    const currentSheetUpdatedAt = sheet.updatedAt
      ? new Date(sheet.updatedAt).toISOString()
      : null;

    const payload: Record<string, unknown> = {
      ...dto,
      // Server-built sheet facts; ignore client facts.
      facts: undefined,
      model: sheet.serviceModel,
      answers: sheet.answers,
      currentSheetUpdatedAt,
    };

    return this.lavaiAgentApi.proposePromptEdit(payload, agentId);
  }

  discardPromptStudioProposal(agentId: string) {
    return this.lavaiAgentApi.discardPromptStudioProposal(agentId);
  }

  async finishWizard(companyId: string) {
    const sheet = await this.promptSheetService.get(companyId, 'draft');
    const missing: string[] = [];
    if (!sheet.agentName?.trim()) missing.push('agentName');
    if (!sheet.agentObjective?.trim()) missing.push('agentObjective');
    if (missing.length > 0) {
      throw new BadRequestException({ missing });
    }

    let agentId = sheet.pendingAgentId;
    if (!agentId) {
      const document = await this.lavaiAgentApi.fillWhatsappPrompt({
        model: sheet.serviceModel,
        answers: sheet.answers,
      });
      const created = (await this.createAgent(companyId, {
        name: sheet.agentName!,
        description: sheet.agentObjective!,
        persona: {
          personaName: sheet.agentName!,
          systemPrompt: document.systemPrompt,
          behaviorGuidelines: document.behaviorGuidelines,
          guardrails: document.guardrails,
          contextPrompt: document.contextPrompt,
        },
      } as CreateAgentDto)) as OverAgentAgent;
      agentId = created.id;
      await this.promptSheetService.markPending(companyId, agentId);
    }

    await this.syncBlockedPhones(agentId, sheet.answers);
    await this.promptSheetService.adoptAndClear(companyId, agentId);
    return { id: agentId };
  }

  /** Telefones bloqueados respondidos no assistente viram filtro do agente. */
  async syncBlockedPhones(agentId: string, answers: Record<string, string>) {
    const blockedPhones = blockedPhonesFrom(answers[BLOCKED_PHONES_KEY]);
    if (blockedPhones.length === 0) return;
    await this.lavaiAgentApi.updateFilterConfig(agentId, { blockedPhones });
  }

  async listConfiguratorTurns(userId: string, companyId: string, agentId: string) {
    await this.ensureCompanyAccess(userId, companyId);
    return this.lavaiAgentApi.listConfiguratorTurns({
      contextCompanyId: companyId,
      platformUserId: userId,
      targetAgentId: agentId,
      limit: 50,
    });
  }

  async configuratorTurn(userId: string, companyId: string, agentId: string, text: string) {
    const context = await this.configuratorContext(userId, companyId, agentId);
    return this.lavaiAgentApi.runConfiguratorTurn({ ...context, text });
  }

  async streamConfiguratorTurn(
    userId: string,
    companyId: string,
    agentId: string,
    text: string,
    res: Response,
    forcePersist?: boolean,
  ) {
    const context = await this.configuratorContext(userId, companyId, agentId);
    await this.lavaiAgentApi.streamConfiguratorTurn({ ...context, text, forcePersist }, res);
  }

  async persistConfiguratorContext(
    userId: string,
    companyId: string,
    agentId: string,
    text: string,
    recordInChat = true,
  ) {
    await this.ensureCompanyAccess(userId, companyId);
    return this.lavaiAgentApi.persistConfiguratorContext({
      contextCompanyId: companyId,
      platformUserId: userId,
      targetAgentId: agentId,
      text,
      recordInChat,
    });
  }

  private async configuratorContext(userId: string, companyId: string, agentId: string) {
    await this.ensureCompanyAccess(userId, companyId);
    const [user, company, sheet] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
      this.prisma.company.findUnique({
        where: { id: companyId },
        select: { name: true, serviceModel: true },
      }),
      this.promptSheetService.get(companyId, agentId),
    ]);
    if (!user || !company) {
      throw new NotFoundException('Agente não encontrado.');
    }
    return {
      contextCompanyId: companyId,
      platformUserId: userId,
      userName: user.name,
      companyName: company.name,
      targetAgentId: agentId,
      serviceModel: sheet.serviceModel,
      answers: sheet.answers,
    };
  }

  async decideConfiguratorProposal(
    userId: string,
    companyId: string,
    agentId: string,
    messageId: string,
    action: 'accept' | 'reject',
  ) {
    await this.ensureCompanyAccess(userId, companyId);
    return this.lavaiAgentApi.decideConfiguratorProposal(messageId, action, {
      contextCompanyId: companyId,
      platformUserId: userId,
      targetAgentId: agentId,
    });
  }

  async reconcileConfiguratorContext(userId: string, companyId: string, agentId: string) {
    await this.ensureCompanyAccess(userId, companyId);
    return this.lavaiAgentApi.reconcileConfiguratorContext({
      contextCompanyId: companyId,
      targetAgentId: agentId,
    });
  }

  async playgroundTurn(
    userId: string,
    companyId: string,
    agentId: string,
    body: {
      sessionId: string;
      content: string;
      history: Array<{ role?: string; content?: string }>;
    },
  ) {
    await this.ensureCompanyAccess(userId, companyId);
    const [user, overAgentCompanyId, agent] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { name: true },
      }),
      this.getOverAgentCompanyId(companyId),
      this.getAgent(agentId) as Promise<OverAgentAgent | null>,
    ]);
    if (!user || !agent || agent.companyId !== overAgentCompanyId) {
      throw new NotFoundException('O teste não está disponível.');
    }
    const sheet = await this.promptSheetService.get(companyId, agentId);
    return this.lavaiAgentApi.runPlaygroundTurn({
      contextCompanyId: overAgentCompanyId,
      platformUserId: userId,
      userName: user.name,
      targetAgentId: agentId,
      sessionId: body.sessionId,
      content: body.content,
      history: body.history,
      sheet: { serviceModel: sheet.serviceModel, answers: sheet.answers },
    });
  }

  /** Copia para o agente o fato da ficha que ainda não está no contexto. */
  async syncSheetFacts(
    agentId: string,
    serviceModel: 'CONVENTIONAL' | 'SELF_SERVICE',
    answers: Record<string, string>,
  ): Promise<void> {
    try {
      await this.lavaiAgentApi.applySheetFacts(agentId, { serviceModel, answers });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Falha ao gravar a ficha no agente ${agentId}: ${message}`);
    }
  }

  private async ensureCompanyAccess(userId: string, companyId: string): Promise<void> {
    const link = await this.prisma.userCompany.findUnique({
      where: { userId_companyId: { userId, companyId } },
    });
    if (!link) {
      throw new ForbiddenException('Usuário sem acesso a esta empresa');
    }
  }
}
