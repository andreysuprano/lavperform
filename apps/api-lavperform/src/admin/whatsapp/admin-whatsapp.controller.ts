import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AdminJwtGuard } from '../auth/guards/admin-jwt.guard';
import { AdminWhatsappService } from './admin-whatsapp.service';
import { AdminWhatsappConnectionLinkService } from './admin-whatsapp-connection-link.service';
import { WhatsappConnectionReconcileTasks } from '../../whatsapp/crons/whatsapp-connection-reconcile-tasks';
import { CreateConnectionLinkDto } from './dto/create-connection-link.dto';
import { SetGlobalWebhookDto } from './dto/set-global-webhook.dto';
import { UpdateInstanceAdminFieldsDto } from './dto/update-instance-admin-fields.dto';
import { CreateWhatsappShareDto } from './dto/create-whatsapp-share.dto';

@ApiTags('Admin WhatsApp (UAZAPI)')
@ApiBearerAuth()
@UseGuards(AdminJwtGuard)
@Controller('admin/whatsapp')
export class AdminWhatsappController {
  constructor(
    private readonly adminWhatsappService: AdminWhatsappService,
    private readonly connectionLinkService: AdminWhatsappConnectionLinkService,
    private readonly reconcileTasks: WhatsappConnectionReconcileTasks,
  ) {}

  // ─── Instâncias ─────────────────────────────────────────────────────────

  @Get('instances')
  @ApiOperation({
    summary: 'Listar todas as instâncias UAZAPI',
    description:
      'Retorna todas as instâncias registradas na UAZAPI enriquecidas com os dados ' +
      'da empresa correspondente do nosso banco (via adminField02 = companyId ou token).',
  })
  listAllInstances() {
    return this.adminWhatsappService.listAllInstances();
  }

  @Get('connections/disconnected')
  @ApiOperation({
    summary: 'Listar empresas sem WhatsApp conectado',
    description:
      'Retorna o snapshot nosso de conexões (sobrevive à limpeza de 1 dia na UAZAPI), ' +
      'com empresa, status e data da última desconexão.',
  })
  listDisconnectedConnections() {
    return this.adminWhatsappService.listDisconnectedConnections();
  }

  @Post('connections/reconcile')
  @ApiOperation({
    summary: 'Reconciliar snapshot de conexões com a UAZAPI agora',
    description:
      'Executa na hora a mesma reconciliação do cron de 30 minutos: alinha status no banco e marca ausentes as instâncias que não existem mais na UAZAPI.',
  })
  @ApiResponse({ status: 201, description: 'Reconciliação concluída' })
  reconcileConnections() {
    return this.reconcileTasks.reconcileConnections();
  }

  @Get('instances/company/:companyId')
  @ApiOperation({
    summary: 'Buscar instância UAZAPI de uma empresa específica',
    description: 'Retorna os dados da instância vinculada à empresa, incluindo status atual na UAZAPI.',
  })
  @ApiParam({ name: 'companyId', description: 'ID da empresa' })
  getInstanceByCompany(@Param('companyId') companyId: string) {
    return this.adminWhatsappService.getInstanceByCompany(companyId);
  }

  @Get('instances/company/:companyId/shares/preview')
  @ApiOperation({ summary: 'Pré-visualizar compartilhamento de WhatsApp com outra loja' })
  previewShare(
    @Param('companyId') companyId: string,
    @Query('targetCompanyId') targetCompanyId: string,
  ) {
    return this.adminWhatsappService.previewShare(companyId, targetCompanyId);
  }

  @Post('instances/company/:companyId/shares')
  @ApiOperation({ summary: 'Compartilhar a instância WhatsApp da loja dona com outra loja' })
  createShare(
    @Param('companyId') companyId: string,
    @Body() dto: CreateWhatsappShareDto,
  ) {
    return this.adminWhatsappService.createShare(
      companyId,
      dto.targetCompanyId,
      dto.confirmReplace,
    );
  }

  @Delete('instances/company/:companyId/shares/:shareCompanyId')
  @ApiOperation({ summary: 'Desvincular uma loja do WhatsApp compartilhado' })
  deleteShare(
    @Param('companyId') companyId: string,
    @Param('shareCompanyId') shareCompanyId: string,
  ) {
    return this.adminWhatsappService.deleteShare(companyId, shareCompanyId);
  }

  @Post('instances')
  @ApiOperation({
    summary: 'Criar instância UAZAPI (endpoint administrativo)',
    description:
      'Cria uma nova instância diretamente na UAZAPI sem passar pelo fluxo de empresa. ' +
      'Para vincular ao fluxo completo da plataforma use POST /admin/companies/:id/whatsapp.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['name', 'companyId'],
      properties: {
        name: { type: 'string', example: 'lavanderia-exemplo' },
        companyId: { type: 'string', example: 'company-uuid' },
      },
    },
  })
  createInstance(@Body('name') name: string, @Body('companyId') companyId: string) {
    return this.adminWhatsappService.createInstance(name, companyId);
  }

  @Post('instances/:instanceToken/admin-fields')
  @ApiOperation({
    summary: 'Atualizar campos administrativos de uma instância',
    description:
      'Atualiza os campos administrativos (adminField01, adminField02, systemName) ' +
      'de uma instância existente na UAZAPI.',
  })
  @ApiParam({ name: 'instanceToken', description: 'Token da instância UAZAPI' })
  @ApiBody({ type: UpdateInstanceAdminFieldsDto })
  updateInstanceAdminFields(
    @Param('instanceToken') instanceToken: string,
    @Body() dto: UpdateInstanceAdminFieldsDto,
  ) {
    return this.adminWhatsappService.updateInstanceAdminFields(instanceToken, dto);
  }

  // ─── Links públicos de conexão ───────────────────────────────────────────

  @Post('connection-links')
  @ApiOperation({
    summary: 'Gerar link público de conexão WhatsApp',
    description:
      'Cria um link público para a empresa conectar o WhatsApp. Vincula empresa e instância UAZAPI, ' +
      'garantindo registro no banco quando necessário.',
  })
  @ApiBody({ type: CreateConnectionLinkDto })
  createConnectionLink(@Body() dto: CreateConnectionLinkDto) {
    return this.connectionLinkService.createConnectionLink(dto);
  }

  @Get('connection-links')
  @ApiOperation({ summary: 'Listar links de conexão de uma empresa' })
  @ApiQuery({ name: 'companyId', required: true, description: 'ID da empresa' })
  listConnectionLinks(@Query('companyId') companyId: string) {
    return this.connectionLinkService.listConnectionLinks(companyId);
  }

  @Post('connection-links/:linkId/revoke')
  @ApiOperation({ summary: 'Revogar um link público de conexão' })
  @ApiParam({ name: 'linkId', description: 'ID do link de conexão' })
  revokeConnectionLink(@Param('linkId') linkId: string) {
    return this.connectionLinkService.revokeConnectionLink(linkId);
  }

  // ─── Webhook Global ──────────────────────────────────────────────────────

  @Get('webhook/global')
  @ApiOperation({ summary: 'Ver configuração do webhook global da UAZAPI' })
  getGlobalWebhook() {
    return this.adminWhatsappService.getGlobalWebhook();
  }

  @Post('webhook/global')
  @ApiOperation({ summary: 'Configurar webhook global da UAZAPI' })
  @ApiBody({ type: SetGlobalWebhookDto })
  setGlobalWebhook(@Body() dto: SetGlobalWebhookDto) {
    return this.adminWhatsappService.setGlobalWebhook(dto);
  }

  @Get('webhook/global/errors')
  @ApiOperation({ summary: 'Ver últimos erros do webhook global da UAZAPI' })
  @ApiResponse({ status: 200, description: 'Lista dos últimos erros registrados no webhook global' })
  getGlobalWebhookErrors() {
    return this.adminWhatsappService.getGlobalWebhookErrors();
  }

  // ─── Operações de sistema ────────────────────────────────────────────────

  @Post('restart')
  @ApiOperation({
    summary: 'Reiniciar a aplicação UAZAPI',
    description: 'Envia comando de restart para o servidor UAZAPI. Todas as instâncias serão reconectadas.',
  })
  @ApiResponse({ status: 201, description: 'Comando de restart enviado com sucesso' })
  restartApplication() {
    return this.adminWhatsappService.restartApplication();
  }

  @Post('token/rotate')
  @ApiOperation({
    summary: 'Rotacionar o admin token da UAZAPI',
    description:
      'Gera um novo admin token. Após rotacionar, atualize a variável de ambiente ' +
      'UAZAPI_ADMIN_API_KEY com o novo valor retornado.',
  })
  @ApiResponse({ status: 201, description: 'Novo admin token gerado' })
  rotateAdminToken() {
    return this.adminWhatsappService.rotateAdminToken();
  }
}
