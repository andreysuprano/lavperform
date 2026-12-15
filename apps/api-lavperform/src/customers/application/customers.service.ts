import { Injectable, BadRequestException, NotFoundException, Inject, Logger } from '@nestjs/common';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CustomerPaginationDto } from './dto/customer-pagination.dto';
import { Queue } from 'bull';
import { InjectQueue } from '@nestjs/bull';
import { QUEUE_NAMES } from '../../common/queue/queue.constants';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { formatPhoneNumber } from '../../common/utils/formatters';
import {
  buildWhatsappValidationJobId,
  getWhatsappVerificationCutoff,
} from '../../whatsapp/application/whatsapp-verification.policy';
import { normalizeCpfDigits } from './customer-identifier';
import { DuplicateCustomerIdentityError } from './customer-create-lock';
import {
  ALL_RFV_CLASSIFICATIONS,
  getIconBySegmentation,
  LEAD_ICON,
  LEAD_LABEL,
  LEAD_SEGMENTATION,
} from '../../common/utils/rfvClassification';
import { ICustomerRepository } from '../domain/customer.repository.interface';
import { IDigitalMenuIntegrationRepository } from 'src/partners/domain/digital-menu-integration.repository.interface';
import {
  parseCampaignEndDate,
  parseCampaignStartDate,
} from '../../common/utils/date.utils';
import { customersToImportCsv, customersToImportTable } from './customer-import-csv';
import { buildXlsx, type CustomerExportFormat } from '../../common/spreadsheet/rows-to-xlsx';

@Injectable()
export class CustomersService {
  private readonly logger = new Logger(CustomersService.name);

  constructor(
    @Inject('ICustomerRepository')
    private readonly customerRepository: ICustomerRepository,
    @Inject('IDigitalMenuIntegrationRepository')
    private readonly digitalMenuIntegrationRepository: IDigitalMenuIntegrationRepository,
    @InjectQueue(QUEUE_NAMES.CUSTOMERS_IMPORT) private readonly customersQueue: Queue,
    @InjectQueue(QUEUE_NAMES.WHATSAPP_VALIDATION) private readonly whatsappValidationQueue: Queue,
  ) { }

  async create(companyId: string, createCustomerDto: CreateCustomerDto) {
    try {
      const incomingPhone = createCustomerDto.phone;
      let formattedPhone: string | null = null;

      if (incomingPhone !== undefined && incomingPhone !== null && String(incomingPhone).trim() !== '') {
        formattedPhone =
          typeof incomingPhone === 'string' && incomingPhone.startsWith('cpf:')
            ? incomingPhone
            : formatPhoneNumber(incomingPhone);
      }

      const { address, ...customerData } = createCustomerDto;
      const cpf = normalizeCpfDigits(customerData.cpf);

      const data: any = {
        ...customerData,
        phone: formattedPhone,
        cpf,
        companyId,
        name: createCustomerDto.name,
      };

      if (customerData.birthDate) {
        data.birthDate = new Date(customerData.birthDate);
      }

      if (customerData.firstOrderDate) {
        data.firstOrderDate = new Date(customerData.firstOrderDate);
      }

      const customer =
        formattedPhone || cpf
          ? await this.customerRepository.createExclusive(data, address)
          : address
            ? await this.customerRepository.createWithAddress(data, address)
            : await this.customerRepository.create(data);

      const isPlaceholderPhone =
        typeof customer.phone === 'string' && customer.phone.startsWith('cpf:');

      if (customer.phone && !isPlaceholderPhone) {
        try {
          await this.whatsappValidationQueue.add('validate', {
            customerId: customer.id,
            companyId,
            phone: customer.phone,
          });
        } catch (queueError: any) {
          this.logger.error(
            `Erro ao enfileirar validação de WhatsApp para customerId=${customer.id}: ${
              queueError?.message || queueError
            }`,
          );
        }
      }

      return customer;
    } catch (error: any) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      if (error instanceof DuplicateCustomerIdentityError) {
        throw new BadRequestException(
          error.matchedBy === 'cpf'
            ? 'Já existe um cliente cadastrado com este CPF nesta empresa'
            : 'Já existe um cliente cadastrado com este telefone nesta empresa',
        );
      }
      if (error.code === 'P2002' || error.message?.includes('Unique constraint')) {
        throw new BadRequestException('Já existe um cliente cadastrado com este telefone nesta empresa');
      }
      throw new BadRequestException('Erro ao criar cliente: ' + error.message);
    }
  }

  async findAll(companyId: string, paginationDto: CustomerPaginationDto) {
    const result = await this.customerRepository.findAll({
      ...paginationDto,
      companyId,
    } as any);

    const items = 'items' in result ? result.items : result;
    const total = 'total' in result ? result.total : (items as any[]).length;

    const { page = 1, limit = 10 } = paginationDto;

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async exportCustomersCsv(companyId: string): Promise<string> {
    const file = await this.exportCustomersFile(companyId, 'csv');
    return file.body.toString('utf-8');
  }

  async exportCustomersFile(companyId: string, format: CustomerExportFormat) {
    const customers = await this.customerRepository.findAllByCompany(companyId);

    if (format === 'xlsx') {
      return {
        body: await buildXlsx(customersToImportTable(customers)),
        filename: 'clientes.xlsx',
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      };
    }

    return {
      body: Buffer.from(customersToImportCsv(customers), 'utf-8'),
      filename: 'clientes.csv',
      type: 'text/csv; charset=utf-8',
    };
  }

  async findTopBuyers(
    companyId: string,
    limit = 10,
    sortBy: 'totalSpent' | 'orderCount' = 'totalSpent',
  ) {
    const items = await this.customerRepository.findTopBuyers(
      companyId,
      limit,
      sortBy,
    );
    return { items };
  }

  async findOne(companyId: string, id: string) {
    const customer = await this.customerRepository.findById(id);

    if (!customer || customer.companyId !== companyId) {
      throw new NotFoundException('Cliente não encontrado');
    }

    return customer;
  }

  async findByPhone(companyId: string, phone: string) {
    return await this.customerRepository.findByPhone(companyId, phone);
  }

  async findByCpf(companyId: string, cpf: string) {
    return await this.customerRepository.findByCpf(companyId, cpf);
  }

  async update(companyId: string, id: string, updateCustomerDto: UpdateCustomerDto) {
    if (updateCustomerDto.phone) {
      updateCustomerDto.phone = formatPhoneNumber(updateCustomerDto.phone);
    }
    if (updateCustomerDto.cpf !== undefined) {
      updateCustomerDto.cpf = normalizeCpfDigits(updateCustomerDto.cpf) ?? undefined;
    }

    const customer = await this.customerRepository.findById(id);

    if (!customer || customer.companyId !== companyId) {
      throw new NotFoundException('Cliente não encontrado');
    }

    if (updateCustomerDto.phone && updateCustomerDto.phone !== customer.phone) {
      const existingCustomer = await this.customerRepository.findByPhone(companyId, updateCustomerDto.phone);

      if (existingCustomer && existingCustomer.id !== id) {
        throw new BadRequestException('Já existe outro cliente cadastrado com este telefone nesta empresa');
      }
    }

    const phoneChanged =
      updateCustomerDto.phone !== undefined &&
      updateCustomerDto.phone !== customer.phone;

    const { address, ...customerData } = updateCustomerDto;
    const data: any = { ...customerData };

    if (phoneChanged) {
      data.whatsappVerified = false;
      data.whatsappVerifiedAt = null;
    }

    if (customerData.birthDate) {
      data.birthDate = new Date(customerData.birthDate);
    }
    if (customerData.firstOrderDate) {
      data.firstOrderDate = new Date(customerData.firstOrderDate);
    }

    if (address) {
      const updatedCustomer = await this.customerRepository.updateWithAddress(id, data, address);
      await this.enqueueWhatsappValidationAfterPhoneChange(updatedCustomer.id, companyId, updatedCustomer.phone, phoneChanged);
      return updatedCustomer;
    }

    const updatedCustomer = await this.customerRepository.update(id, data);
    await this.enqueueWhatsappValidationAfterPhoneChange(updatedCustomer.id, companyId, updatedCustomer.phone, phoneChanged);
    return updatedCustomer;
  }

  private async enqueueWhatsappValidationAfterPhoneChange(
    customerId: string,
    companyId: string,
    phone: string | null | undefined,
    phoneChanged: boolean,
  ): Promise<void> {
    if (!phoneChanged || !phone || phone.startsWith('cpf:')) {
      return;
    }

    try {
      await this.whatsappValidationQueue.add(
        'validate',
        {
          customerId,
          companyId,
          phone,
        },
        {
          jobId: buildWhatsappValidationJobId(customerId, phone),
          removeOnComplete: true,
        },
      );
    } catch (queueError: any) {
      this.logger.error(
        `Erro ao enfileirar validação de WhatsApp após troca de telefone customerId=${customerId}: ${
          queueError?.message || queueError
        }`,
      );
    }
  }

  async remove(companyId: string, id: string) {
    const customer = await this.customerRepository.findById(id);

    if (!customer || customer.companyId !== companyId) {
      throw new NotFoundException('Cliente não encontrado');
    }

    if (customer.addressId) {
      return await this.customerRepository.deleteWithAddress(id, customer.addressId);
    } else {
      await this.customerRepository.delete(id);
      return customer;
    }
  }

  async findIds(companyId: string, filters: CustomerPaginationDto) {
    return { customerIds: await this.customerRepository.findIds({ ...filters, companyId }) };
  }

  async removeMany(companyId: string, customerIds: string[]) {
    return this.customerRepository.deleteMany(companyId, [...new Set(customerIds)]);
  }

  async importCustomers(companyId: string, customersData: CreateCustomerDto[] | { customers: CreateCustomerDto[] }) {
    if (!customersData) {
      throw new BadRequestException('Nenhum dado de cliente fornecido para importação.');
    }

    const customers = Array.isArray(customersData)
      ? customersData
      : (customersData as any)?.customers || [];

    const jobs = customers.map((customer) => ({
      companyId,
      customer,
    }));

    await this.customersQueue.addBulk(
      jobs.map((job) => ({
        name: 'import',
        data: job,
      })),
    );

    return {
      message: 'Importação iniciada com sucesso',
      totalCustomers: customers.length,
    };
  }

  async getTopBuyers(
    companyId: string,
    options: {
      limit?: number;
      sortBy?: 'totalSpent' | 'orderCount';
      startDate?: string;
      endDate?: string;
    } = {},
  ) {
    const limit = options.limit ?? 10;
    const sortBy = options.sortBy ?? 'totalSpent';
    const range = this.resolveTopBuyersDateRange(
      options.startDate,
      options.endDate,
    );

    const items = await this.customerRepository.getTopBuyers(companyId, {
      limit,
      sortBy,
      startDate: range?.startDate,
      endDate: range?.endDate,
    });

    return {
      items,
      meta: {
        sortBy,
        limit,
        period: range ? ('custom' as const) : ('history' as const),
        startDate: range?.startDate.toISOString() ?? null,
        endDate: range?.endDate.toISOString() ?? null,
      },
    };
  }

  /**
   * Ambos startDate+endDate → período custom (início/fim do dia em America/Sao_Paulo).
   * Nenhum → histórico all-time. Apenas um → 400.
   */
  private resolveTopBuyersDateRange(
    startDateRaw?: string,
    endDateRaw?: string,
  ): { startDate: Date; endDate: Date } | undefined {
    const hasStart =
      startDateRaw !== undefined &&
      startDateRaw !== null &&
      String(startDateRaw).trim() !== '';
    const hasEnd =
      endDateRaw !== undefined &&
      endDateRaw !== null &&
      String(endDateRaw).trim() !== '';

    if (hasStart !== hasEnd) {
      throw new BadRequestException(
        'startDate e endDate devem ser enviados juntos',
      );
    }

    if (!hasStart || !hasEnd) {
      return undefined;
    }

    let startDate: Date;
    let endDate: Date;

    try {
      startDate = parseCampaignStartDate(String(startDateRaw).trim());
      endDate = parseCampaignEndDate(String(endDateRaw).trim());
    } catch {
      throw new BadRequestException('startDate ou endDate inválido');
    }

    if (isNaN(startDate.getTime())) {
      throw new BadRequestException('startDate inválido');
    }
    if (isNaN(endDate.getTime())) {
      throw new BadRequestException('endDate inválido');
    }
    if (endDate.getTime() < startDate.getTime()) {
      throw new BadRequestException(
        'endDate deve ser maior ou igual a startDate',
      );
    }

    return { startDate, endDate };
  }

  async totalCustomersBySegmentation(companyId: string) {
    const [rawCounts, leadCount] = await Promise.all([
      this.customerRepository.totalCustomersBySegmentation(companyId),
      this.customerRepository.countLeadsByCompany(companyId),
    ]);

    const rfvSegments = ALL_RFV_CLASSIFICATIONS.map((segmentation) => {
      const found = rawCounts.find((c: any) => c.rfvClassification === segmentation);
      const count = found ? found._count._all : 0;
      const icon = getIconBySegmentation(segmentation) || '';
      return {
        segmentation,
        count,
        icon,
        label: segmentation.replaceAll('_', ' ').replace(/\b\w/g, char => char.toUpperCase()),
      };
    });

    return [
      ...rfvSegments,
      {
        segmentation: LEAD_SEGMENTATION,
        count: leadCount,
        icon: LEAD_ICON,
        label: LEAD_LABEL,
      },
    ];
  }

  async getCustomerBehavior(customerId: string) {
    const lifeTimeValue = await this.customerRepository.getLifeTimeValueByCustomer(customerId);
    const totalOrders = await this.customerRepository.getTotalOrdersByCustomer(customerId);
    const averageTicket = lifeTimeValue / totalOrders;  
    const lastOrders = await this.customerRepository.getLastOrdersByCustomer(customerId);

    const lastOrdersWithDescriptions = await Promise.all(
      lastOrders.map(async order => {
        if (order.digitalMenuIntegrationId && order.digitalMenuIntegrationId !== '') {
          const digitalMenuIntegration = await this.digitalMenuIntegrationRepository.findById(order.digitalMenuIntegrationId);
          console.log("digitalMenuIntegration", digitalMenuIntegration);
          return {
            ...order,
            description: order.items.map(item => `${item.quantity}x ${item.name}`).join(', '),
            orderOrigin: {
              name: digitalMenuIntegration?.partner?.name,
              logoUrl: digitalMenuIntegration?.partner?.logoUrl,
            }
          };
        }
        return {
          ...order,
          description: order.items.map(item => `${item.quantity}x ${item.name}`).join(', '),
        };
      })
    );

    return {
      lifeTimeValue,
      totalOrders,
      averageTicket,
      lastOrders: lastOrdersWithDescriptions,
    };
  }

  async getLastMessagesSentToCustomer(customerId: string, paginationDto: PaginationDto) {
    const result = await this.customerRepository.getLastMessagesSentToCustomer(customerId, paginationDto);
    return result;
  }

  async enqueueWhatsappValidationForCompany(companyId: string) {
    const batchSize = 500;
    let skip = 0;
    let totalEnqueued = 0;

    while (true) {
      const customers = await this.customerRepository.findWhatsappValidationCandidates(
        companyId,
        skip,
        batchSize,
      );

      if (!customers.length) {
        break;
      }

      await this.whatsappValidationQueue.addBulk(
        customers.map((customer) => ({
          name: 'validate',
          data: {
            customerId: customer.id,
            companyId: customer.companyId,
            phone: customer.phone,
          },
          opts: {
            jobId: buildWhatsappValidationJobId(customer.id, customer.phone),
            removeOnComplete: true,
          },
        })),
      );

      totalEnqueued += customers.length;
      skip += batchSize;
    }

    return {
      message: 'Validação de WhatsApp enfileirada com sucesso',
      companyId,
      totalEnqueued,
    };
  }

  async enqueueStaleWhatsappValidationForCompany(
    companyId: string,
    options: { limit?: number } = {},
  ) {
    const batchSize = 500;
    const maxToEnqueue = options.limit ?? batchSize;
    const cutoff = getWhatsappVerificationCutoff();
    let skip = 0;
    let totalEnqueued = 0;

    while (totalEnqueued < maxToEnqueue) {
      const take = Math.min(batchSize, maxToEnqueue - totalEnqueued);
      const customers = await this.customerRepository.findStaleWhatsappValidationCandidates(
        companyId,
        cutoff,
        skip,
        take,
      );

      if (!customers.length) {
        break;
      }

      await this.whatsappValidationQueue.addBulk(
        customers.map((customer) => ({
          name: 'validate',
          data: {
            customerId: customer.id,
            companyId: customer.companyId,
            phone: customer.phone,
          },
          opts: {
            jobId: buildWhatsappValidationJobId(customer.id, customer.phone),
            removeOnComplete: true,
          },
        })),
      );

      totalEnqueued += customers.length;
      skip += customers.length;

      if (customers.length < take) {
        break;
      }
    }

    if (totalEnqueued > 0) {
      this.logger.log(
        `Revalidação WhatsApp enfileirada para empresa ${companyId}: ${totalEnqueued} cliente(s) com validação expirada`,
      );
    }

    return {
      companyId,
      totalEnqueued,
    };
  }
}