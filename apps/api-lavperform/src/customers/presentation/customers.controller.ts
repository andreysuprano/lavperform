import { Controller, Get, Post, Body, Patch, Param, Delete, Query, UseGuards, Inject, StreamableFile, HttpCode } from '@nestjs/common';
import { CustomersService } from '../application/customers.service';
import { CreateCustomerDto } from '../application/dto/create-customer.dto';
import { UpdateCustomerDto } from '../application/dto/update-customer.dto';
import { BulkDeleteCustomersDto } from '../application/dto/bulk-delete-customers.dto';
import { CustomerIdsQueryDto } from '../application/dto/customer-ids-query.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CustomerPaginationDto } from '../application/dto/customer-pagination.dto';
import { TopBuyersQueryDto } from '../application/dto/top-buyers-query.dto';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiBody, ApiQuery, ApiParam } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Company } from '../../common/decorators/company.decorator';
import { Queue } from 'bull';
import { InjectQueue } from '@nestjs/bull';
import { QUEUE_NAMES } from '../../common/queue/queue.constants';
import { normalizeExportFormat } from '../../common/spreadsheet/rows-to-xlsx';

@ApiTags('Customers')
@Controller('companies/:companyId/customers')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
export class CustomersController {
  constructor(
    private readonly customersService: CustomersService,
    @InjectQueue(QUEUE_NAMES.CUSTOMERS_IMPORT) private readonly customersQueue: Queue,
  ) { }

  @Post()
  @ApiOperation({ summary: 'Criar um novo cliente' })
  @ApiResponse({ status: 201, description: 'Cliente criado com sucesso' })
  @ApiResponse({ status: 400, description: 'Dados inválidos' })
  @ApiBody({ type: CreateCustomerDto })
  create(@Param('companyId') companyId: string, @Body() createCustomerDto: CreateCustomerDto) {
    return this.customersService.create(companyId, createCustomerDto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar todos os clientes' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Número da página' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Quantidade de itens por página' })
  @ApiQuery({ name: 'orderBy', required: false, type: String, description: 'Campo para ordenação' })
  @ApiQuery({ name: 'orderDirection', required: false, type: String, description: 'Direção da ordenação (asc/desc)' })
  @ApiQuery({ name: 'id', required: false, type: String, description: 'Filtrar por ID' })
  @ApiQuery({ name: 'startDate', required: false, type: String, description: 'Data inicial para filtro' })
  @ApiQuery({ name: 'endDate', required: false, type: String, description: 'Data final para filtro' })
  @ApiQuery({ name: 'rfvClassification', required: false, isArray: true, type: String, description: 'Filtrar por categoria(s) RFV ou lead (ex: campeao, fiel, lead)' })
  @ApiQuery({ name: 'hasEmail', required: false, type: Boolean, description: 'Filtrar clientes com ou sem e-mail' })
  @ApiQuery({ name: 'hasBirthDate', required: false, type: Boolean, description: 'Filtrar clientes com ou sem data de nascimento' })
  @ApiQuery({
    name: 'birthMonth',
    required: false,
    type: Number,
    description: 'Mês de nascimento (1-12)',
  })
  @ApiQuery({ name: 'whatsappOptin', required: false, type: Boolean, description: 'Filtrar por opt-in de WhatsApp' })
  @ApiQuery({ name: 'whatsappVerified', required: false, type: Boolean, description: 'Filtrar por WhatsApp verificado' })
  @ApiQuery({ name: 'hasOrders', required: false, type: Boolean, description: 'Filtrar leads (sem pedidos) ou clientes com pedidos' })
  @ApiResponse({ status: 200, description: 'Lista de clientes' })
  findAll(@Param('companyId') companyId: string, @Query() paginationDto: CustomerPaginationDto) {
    return this.customersService.findAll(companyId, paginationDto);
  }

  @Get('ids')
  @ApiOperation({ summary: 'Listar os IDs de todos os clientes que atendem à busca' })
  @ApiResponse({ status: 200, description: 'IDs dos clientes, sem paginação' })
  findIds(@Param('companyId') companyId: string, @Query() query: CustomerIdsQueryDto) {
    return this.customersService.findIds(companyId, query.name);
  }

  @Get('summary')
  @ApiOperation({ summary: 'Obter resumo de segmentação de clientes' })
  @ApiParam({ name: 'companyId', description: 'ID da empresa' })
  @ApiResponse({ status: 200, description: 'Resumo de segmentação de clientes' })
  summary(@Param('companyId') companyId: string) {
    return this.customersService.totalCustomersBySegmentation(companyId);
  }

  @Get('top')
  @ApiOperation({
    summary: 'Ranking de clientes que mais compram',
    description:
      'Retorna o top de clientes da empresa ordenados por valor gasto (totalSpent) ou por ciclos (sortBy=orderCount, legado). ' +
      'cycleCount soma quantity dos OrderItem principais (parentItemId nulo); orderCount continua sendo o número de pedidos. ' +
      'Com startDate+endDate (ambos obrigatórios juntos) filtra pedidos pelo Order.createdAt no intervalo, ' +
      'usando início/fim do dia em America/Sao_Paulo. Sem datas retorna o histórico all-time. ' +
      'A resposta inclui meta.period (custom|history) com as datas efetivamente aplicadas. ' +
      'Todos os status de pedido entram na agregação.',
  })
  @ApiParam({ name: 'companyId', description: 'ID da empresa' })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Quantidade máxima de clientes (1-50, default 10)',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['totalSpent', 'orderCount'],
    description: 'Critério de ordenação: totalSpent (valor) ou orderCount (ciclos; o parâmetro permanece legado)',
  })
  @ApiQuery({
    name: 'startDate',
    required: false,
    type: String,
    description:
      'Início do período (YYYY-MM-DD ou ISO). Enviar junto com endDate. Omitir ambos para histórico.',
    example: '2026-08-01',
  })
  @ApiQuery({
    name: 'endDate',
    required: false,
    type: String,
    description:
      'Fim do período (YYYY-MM-DD ou ISO). Enviar junto com startDate. Omitir ambos para histórico.',
    example: '2026-08-31',
  })
  @ApiResponse({
    status: 200,
    description: 'Ranking de top clientes com meta do período aplicado',
    schema: {
      example: {
        items: [
          {
            customerId: 'clx123',
            name: 'Cliente A',
            phone: '11999999999',
            email: 'cliente@email.com',
            rfvClassification: 'campeao',
            averageTicket: 120.5,
            lastOrderDate: '2026-08-10T12:00:00.000Z',
            totalSpent: 8500,
            orderCount: 15,
            cycleCount: 22,
            companyId: 'company123',
            whatsappOptin: true,
            createdAt: '2025-01-01T00:00:00.000Z',
            updatedAt: '2026-08-10T12:00:00.000Z',
            birthDate: null,
          },
        ],
        meta: {
          sortBy: 'orderCount',
          limit: 10,
          period: 'custom',
          startDate: '2026-08-01T03:00:00.000Z',
          endDate: '2026-09-01T02:59:59.999Z',
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description:
      'Query inválida (limit, sortBy, datas inválidas, ou apenas um de startDate/endDate)',
  })
  @ApiResponse({ status: 401, description: 'Não autenticado' })
  getTopBuyers(
    @Param('companyId') companyId: string,
    @Query() query: TopBuyersQueryDto,
  ) {
    return this.customersService.getTopBuyers(companyId, query);
  }

  @Get('export')
  @ApiQuery({ name: 'format', required: false, enum: ['csv', 'xls', 'xlsx'] })
  @ApiOperation({ summary: 'Exportar a base de clientes em CSV ou Excel' })
  @ApiResponse({ status: 200, description: 'Arquivo da base de clientes' })
  async exportCustomers(
    @Param('companyId') companyId: string,
    @Query('format') format?: string,
  ) {
    const file = await this.customersService.exportCustomersFile(
      companyId,
      normalizeExportFormat(format),
    );
    return new StreamableFile(file.body, {
      type: file.type,
      disposition: `attachment; filename="${file.filename}"`,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Buscar um cliente por ID' })
  @ApiParam({ name: 'id', description: 'ID do cliente' })
  @ApiResponse({ status: 200, description: 'Cliente encontrado' })
  @ApiResponse({ status: 404, description: 'Cliente não encontrado' })
  findOne(@Param('companyId') companyId: string, @Param('id') id: string) {
    return this.customersService.findOne(companyId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualizar um cliente' })
  @ApiParam({ name: 'id', description: 'ID do cliente' })
  @ApiBody({ type: CreateCustomerDto })
  @ApiResponse({ status: 200, description: 'Cliente atualizado com sucesso' })
  @ApiResponse({ status: 404, description: 'Cliente não encontrado' })
  update(@Param('companyId') companyId: string, @Param('id') id: string, @Body() updateCustomerDto: UpdateCustomerDto) {
    return this.customersService.update(companyId, id, updateCustomerDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remover um cliente' })
  @ApiParam({ name: 'id', description: 'ID do cliente' })
  @ApiResponse({ status: 200, description: 'Cliente removido com sucesso' })
  @ApiResponse({ status: 404, description: 'Cliente não encontrado' })
  remove(@Param('companyId') companyId: string, @Param('id') id: string) {
    return this.customersService.remove(companyId, id);
  }

  @Get('phone/:phone')
  @ApiOperation({ summary: 'Buscar um cliente por telefone' })
  @ApiParam({ name: 'phone', description: 'Telefone do cliente' })
  @ApiResponse({ status: 200, description: 'Cliente encontrado ou null' })
  findByPhone(@Param('companyId') companyId: string, @Param('phone') phone: string) {
    return this.customersService.findByPhone(companyId, phone);
  }

  @Post('bulk-delete')
  @HttpCode(200)
  @ApiOperation({ summary: 'Remover vários clientes de uma vez' })
  @ApiBody({ type: BulkDeleteCustomersDto })
  @ApiResponse({
    status: 200,
    description: 'Quantidade excluída e quantidade mantida por ter histórico de mensagens',
  })
  removeMany(@Param('companyId') companyId: string, @Body() dto: BulkDeleteCustomersDto) {
    return this.customersService.removeMany(companyId, dto.customerIds);
  }

  @Post('import')
  @ApiOperation({ summary: 'Importar clientes em massa' })
  @ApiResponse({ status: 200, description: 'Importação iniciada com sucesso' })
  async importCustomers(
    @Param('companyId') companyId: string,
    @Body() customers: CreateCustomerDto[],
  ) {
    return this.customersService.importCustomers(companyId, customers);
  }

  @Post('validate-whatsapp')
  @ApiOperation({ summary: 'Enfileirar validação de WhatsApp para todos os clientes da empresa' })
  @ApiResponse({ status: 200, description: 'Validação de WhatsApp enfileirada com sucesso' })
  async validateWhatsappForCompany(
    @Param('companyId') companyId: string,
  ) {
    return this.customersService.enqueueWhatsappValidationForCompany(companyId);
  }

  @Get('behavior/:customerId')
  @ApiOperation({ summary: 'Obter comportamento de um cliente' })
  @ApiParam({ name: 'customerId', description: 'ID do cliente' })
  @ApiResponse({ status: 200, description: 'Comportamento do cliente' })
  getCustomerBehavior(@Param('companyId') companyId: string,@Param('customerId') customerId: string) {
    return this.customersService.getCustomerBehavior(customerId);
  }

  @Get('messages/:customerId')
  @ApiOperation({ summary: 'Buscar últimas mensagens enviadas para um cliente' })
  @ApiParam({ name: 'customerId', description: 'ID do cliente' })
  @ApiResponse({ status: 200, description: 'Últimas mensagens enviadas para o cliente' })
  getLastMessagesSentToCustomer(@Param('companyId') companyId: string, @Param('customerId') customerId: string, @Query() paginationDto: PaginationDto) {
    return this.customersService.getLastMessagesSentToCustomer(customerId, paginationDto);
  }
} 