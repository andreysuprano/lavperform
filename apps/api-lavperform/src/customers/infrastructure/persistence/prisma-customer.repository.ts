import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { CustomerListFilters, ICustomerRepository } from '../../domain/customer.repository.interface';
import { Customer } from '../../domain/customer.entity';
import { CustomerMapper, type CustomerOrderStats } from './mappers/customer.mapper';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { OrderMapper } from 'src/orders/infrastructure/persistence/mappers/order.mapper';
import { Order } from 'src/orders/domain/order.entity';
import { Message, MessageStatus, Prisma } from '@prisma/client';
import {
    DuplicateCustomerIdentityError,
    lockCustomerCreateIdentities,
} from '../../application/customer-create-lock';

@Injectable()
export class CustomerPrismaRepository implements ICustomerRepository {
    constructor(private readonly prisma: PrismaService) { }

    async create(data: Partial<Customer>): Promise<Customer> {
        const { address, ...customerData } = data as any;

        const created = await this.prisma.customer.create({
            data: customerData,
            include: { address: true }
        });
        return CustomerMapper.toDomain(created);
    }

    async createWithAddress(data: Partial<Customer>, addressData: any): Promise<Customer> {
        const { address, ...customerData } = data as any;

        const created = await this.prisma.$transaction(async (tx) => {
            // Primeiro cria o Address
            const newAddress = await tx.address.create({
                data: {
                    street: addressData.street,
                    number: addressData.number,
                    complement: addressData.complement,
                    neighborhood: addressData.neighborhood,
                    city: addressData.city,
                    state: addressData.state,
                    zipCode: addressData.zipCode,
                }
            });

            // Depois cria o Customer com o addressId
            return tx.customer.create({
                data: {
                    ...customerData,
                    addressId: newAddress.id,
                },
                include: { address: true }
            });
        });

        return CustomerMapper.toDomain(created);
    }

    async createExclusive(
        data: Partial<Customer> & {
            companyId: string;
            name: string;
            phone: string | null;
            cpf: string | null;
        },
        addressData?: unknown,
    ): Promise<Customer> {
        const { address: _ignoredAddress, ...customerData } = data as any;

        const created = await this.prisma.$transaction(async (tx) => {
            await lockCustomerCreateIdentities(
                tx,
                data.companyId,
                data.phone,
                data.cpf,
            );

            if (data.phone) {
                const existingByPhone = await tx.customer.findFirst({
                    where: { companyId: data.companyId, phone: data.phone },
                    select: { id: true },
                });
                if (existingByPhone) {
                    throw new DuplicateCustomerIdentityError('phone', existingByPhone.id);
                }
            }

            if (data.cpf) {
                const existingByCpf = await tx.customer.findFirst({
                    where: { companyId: data.companyId, cpf: data.cpf },
                    select: { id: true },
                });
                if (existingByCpf) {
                    throw new DuplicateCustomerIdentityError('cpf', existingByCpf.id);
                }
            }

            if (addressData) {
                const address = addressData as Record<string, unknown>;
                const newAddress = await tx.address.create({
                    data: {
                        street: address.street as string | undefined,
                        number: address.number as string | undefined,
                        complement: address.complement as string | undefined,
                        neighborhood: address.neighborhood as string | undefined,
                        city: address.city as string | undefined,
                        state: address.state as string | undefined,
                        zipCode: address.zipCode as string | undefined,
                    },
                });

                return tx.customer.create({
                    data: {
                        ...customerData,
                        addressId: newAddress.id,
                    },
                    include: { address: true },
                });
            }

            return tx.customer.create({
                data: customerData,
                include: { address: true },
            });
        });

        return CustomerMapper.toDomain(created);
    }

    async update(id: string, data: Partial<Customer>): Promise<Customer> {
        const { address, ...customerData } = data as any;

        const updated = await this.prisma.customer.update({
            where: { id },
            data: customerData,
            include: { address: true }
        });
        return CustomerMapper.toDomain(updated);
    }

    async updateWithAddress(id: string, data: Partial<Customer>, addressData: any): Promise<Customer> {
        const { address, ...customerData } = data as any;

        const updated = await this.prisma.$transaction(async (tx) => {
            // Busca o customer atual para verificar se já tem endereço
            const currentCustomer = await tx.customer.findUnique({
                where: { id },
                select: { addressId: true }
            });

            let addressId = currentCustomer?.addressId;

            if (addressId) {
                // Atualiza o endereço existente
                await tx.address.update({
                    where: { id: addressId },
                    data: addressData
                });
            } else {
                // Cria um novo endereço
                const newAddress = await tx.address.create({
                    data: addressData
                });
                addressId = newAddress.id;
            }

            // Atualiza o customer com o addressId
            return tx.customer.update({
                where: { id },
                data: {
                    ...customerData,
                    addressId,
                },
                include: { address: true }
            });
        });

        return CustomerMapper.toDomain(updated);
    }

    async delete(id: string): Promise<void> {
        await this.prisma.customer.delete({ where: { id } });
    }

    async deleteWithAddress(id: string, addressId: string): Promise<Customer> {
        const result = await this.prisma.$transaction(async (prisma) => {
            const deletedCustomer = await prisma.customer.delete({
                where: { id },
            });

            if (addressId) {
                await prisma.address.delete({
                    where: { id: addressId },
                });
            }
            return deletedCustomer;
        });

        return CustomerMapper.toDomain(result as any);
    }

    async deleteMany(
        companyId: string,
        ids: string[],
    ): Promise<{ deleted: number; skippedWithMessages: number }> {
        return this.prisma.$transaction(
            async (tx) => {
                const customers = await tx.customer.findMany({
                    where: { companyId, id: { in: ids } },
                    select: {
                        id: true,
                        addressId: true,
                        _count: { select: { messages: true } },
                    },
                });
                // Message referencia o cliente sem cascade: o banco recusa a exclusão.
                const deletable = customers.filter((customer) => customer._count.messages === 0);
                const addressIds = deletable.flatMap((customer) =>
                    customer.addressId ? [customer.addressId] : [],
                );

                const { count } = await tx.customer.deleteMany({
                    where: { companyId, id: { in: deletable.map((customer) => customer.id) } },
                });

                if (addressIds.length > 0) {
                    await tx.address.deleteMany({
                        where: {
                            id: { in: addressIds },
                            company: { is: null },
                            customer: { is: null },
                        },
                    });
                }

                return {
                    deleted: count,
                    skippedWithMessages: customers.length - deletable.length,
                };
            },
            { timeout: 60_000 },
        );
    }

    async findById(id: string): Promise<Customer | null> {
        const result = await this.prisma.customer.findUnique({
            where: { id },
            include: { address: true }
        });
        if (!result) return null;
        const [customer] = await this.mapCustomersWithOrderStats([result]);
        return customer ?? null;
    }

    async findByPhone(companyId: string, phone: string): Promise<Customer | null> {
        const result = await this.prisma.customer.findFirst({
            where: { companyId, phone },
            include: { address: true }
        });
        if (!result) return null;
        const [customer] = await this.mapCustomersWithOrderStats([result]);
        return customer ?? null;
    }

    async findByCpf(companyId: string, cpf: string): Promise<Customer | null> {
        const result = await this.prisma.customer.findFirst({
            where: { companyId, cpf },
            include: { address: true }
        });
        if (!result) return null;
        const [customer] = await this.mapCustomersWithOrderStats([result]);
        return customer ?? null;
    }

    async findAll(
        options: PaginationDto & CustomerListFilters,
    ): Promise<{ items: Customer[], total: number }> {
        const {
            page = 1,
            limit = 10,
            orderBy = 'createdAt',
            orderDirection = 'desc',
        } = options;

        const where = await this.buildListWhere(options);

        const allowedOrderBy = new Set([
            'createdAt',
            'name',
            'lastOrderDate',
            'averageTicket',
            'updatedAt',
            'birthDate',
        ]);
        const safeOrderBy = allowedOrderBy.has(orderBy) ? orderBy : 'createdAt';
        const orderByClause =
            safeOrderBy === 'birthDate'
                ? { birthDate: { sort: orderDirection, nulls: 'last' as const } }
                : { [safeOrderBy]: orderDirection };

        const [items, total] = await Promise.all([
            this.prisma.customer.findMany({
                where,
                orderBy: orderByClause,
                skip: (page - 1) * limit,
                take: limit,
                include: { address: true },
            }),
            this.prisma.customer.count({ where }),
        ]);

        return {
            items: await this.mapCustomersWithOrderStats(items),
            total
        };
    }

    /** Ids de todos os clientes que a listagem mostraria com os mesmos filtros. */
    async findIds(filters: CustomerListFilters): Promise<string[]> {
        const rows = await this.prisma.customer.findMany({
            where: await this.buildListWhere(filters),
            select: { id: true },
        });
        return rows.map((row) => row.id);
    }

    /** Filtro da listagem de clientes, também usado para selecionar todos os filtrados. */
    private async buildListWhere(filters: CustomerListFilters): Promise<Prisma.CustomerWhereInput> {
        const {
            id,
            startDate,
            endDate,
            name,
            companyId,
            rfvClassification,
            hasEmail,
            hasBirthDate,
            birthMonth,
            whatsappOptin,
            whatsappVerified,
            hasOrders,
        } = filters;

        const where: any = { companyId };
        const andFilters: any[] = [];

        if (id) where.id = id;

        if (startDate || endDate) {
            where.createdAt = {};
            if (startDate) where.createdAt.gte = new Date(startDate);
            if (endDate) where.createdAt.lte = new Date(endDate);
        }

        if (name) {
            andFilters.push(this.buildSearchFilter(name));
        }

        if (rfvClassification && rfvClassification.length > 0) {
            const includesLead = rfvClassification.includes('lead');
            const rfvSegments = rfvClassification.filter((c) => c !== 'lead');

            if (includesLead && rfvSegments.length === 0) {
                andFilters.push({ orders: { none: {} } });
            } else if (includesLead && rfvSegments.length > 0) {
                andFilters.push({
                    OR: [
                        { orders: { none: {} } },
                        {
                            orders: { some: {} },
                            rfvClassification: { in: rfvSegments },
                        },
                    ],
                });
            } else {
                andFilters.push({
                    rfvClassification: { in: rfvSegments },
                    orders: { some: {} },
                });
            }
        }

        if (hasEmail === true) {
            andFilters.push({
                email: { not: null },
                NOT: { email: '' },
            });
        } else if (hasEmail === false) {
            andFilters.push({
                OR: [{ email: null }, { email: '' }],
            });
        }

        if (hasBirthDate === true) {
            andFilters.push({ birthDate: { not: null } });
        } else if (hasBirthDate === false) {
            andFilters.push({ birthDate: null });
        }

        if (birthMonth !== undefined) {
            const rows = await this.prisma.$queryRaw<Array<{ id: string }>>`
                SELECT id
                FROM "Customer"
                WHERE "companyId" = ${companyId}
                  AND "birthDate" IS NOT NULL
                  AND EXTRACT(MONTH FROM "birthDate") = ${birthMonth}
            `;
            andFilters.push({ id: { in: rows.map((row) => row.id) } });
        }

        if (typeof whatsappOptin === 'boolean') {
            andFilters.push({ whatsappOptin });
        }

        if (typeof whatsappVerified === 'boolean') {
            andFilters.push({ whatsappVerified });
        }

        if (hasOrders === true) {
            andFilters.push({ orders: { some: {} } });
        } else if (hasOrders === false) {
            andFilters.push({ orders: { none: {} } });
        }

        if (andFilters.length > 0) {
            where.AND = andFilters;
        }

        return where;
    }

    private buildSearchFilter(search: string): Prisma.CustomerWhereInput {
        return {
            OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { phone: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
            ],
        };
    }

    async findAllByCompany(companyId: string): Promise<Customer[]> {
        const batchSize = 500;
        const customers: Customer[] = [];
        let cursorId: string | undefined;

        for (;;) {
            const rows = await this.prisma.customer.findMany({
                where: { companyId },
                include: { address: true },
                orderBy: { id: 'asc' },
                take: batchSize,
                ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
            });

            if (rows.length === 0) {
                break;
            }

            customers.push(...(await this.mapCustomersWithOrderStats(rows)));
            cursorId = rows[rows.length - 1].id;

            if (rows.length < batchSize) {
                break;
            }
        }

        return customers;
    }

    private async mapCustomersWithOrderStats(
        items: Array<Parameters<typeof CustomerMapper.toDomain>[0]>,
    ): Promise<Customer[]> {
        if (items.length === 0) return [];

        const orderStats = await this.prisma.order.groupBy({
            by: ['customerId'],
            where: { customerId: { in: items.map((item) => item.id) } },
            _min: { createdAt: true },
            _max: { createdAt: true },
            _count: { _all: true },
        });

        const statsByCustomerId = new Map<string, CustomerOrderStats>(
            orderStats.flatMap((row) =>
                row.customerId
                    ? [[
                        row.customerId,
                        {
                            _min: row._min,
                            _max: row._max,
                            _count: row._count,
                        },
                    ]]
                    : [],
            ),
        );

        return items.map((item) =>
            CustomerMapper.toDomain(item, statsByCustomerId.get(item.id) ?? null),
        );
    }

    async count(options?: any): Promise<number> {
        return this.prisma.customer.count({ where: options });
    }

    async countByCompany(companyId: string): Promise<number> {
        return this.prisma.customer.count({
            where: { companyId },
        });
    }

    async countByCompanyAndRfv(companyId: string, rfv: string[]): Promise<number> {
        return this.prisma.customer.count({
            where: {
                companyId,
                rfvClassification: {
                    in: rfv,
                },
            },
        });
    }

    async countByCompanyAndWhatsappVerified(companyId: string, verified: boolean): Promise<number> {
        return this.prisma.customer.count({
            where: {
                companyId,
                whatsappVerified: verified,
            },
        });
    }

    async countLeadsByCompany(companyId: string): Promise<number> {
        return this.prisma.customer.count({
            where: {
                companyId,
                orders: { none: {} },
            },
        });
    }

    async totalCustomersBySegmentation(companyId: string): Promise<any[]> {
        const counts = await this.prisma.customer.groupBy({
            by: ['rfvClassification'],
            where: {
                companyId,
                orders: { some: {} },
            },
            _count: { _all: true }
        });

        return counts;
    }

    async getLifeTimeValueByCustomer(customerId: string): Promise<number> {
        const result = await this.prisma.order.aggregate({
            where: { customerId  },
            _sum: { total: true }
        })
        return Number(result._sum.total || 0);
    }

    async getTotalOrdersByCustomer(customerId: string): Promise<number> {
        const result = await this.prisma.order.count({
            where: { customerId }
        });
        return Number(result);
    }

    async getLastOrdersByCustomer(customerId: string): Promise<Order[]> {
        const result = await this.prisma.order.findMany({
            where: { customerId },
            orderBy: { createdAt: 'desc' },
            take: 10,
            include: {
                items: true,
                discounts: true,
                payments: true,
            }
        });
        return result.map(OrderMapper.toDomain);
    }

    async getLastMessagesSentToCustomer(
        customerId: string,
        pagination?: PaginationDto
    ): Promise<{ data: Message[]; total: number; page: number; limit: number }> {
        const page = pagination?.page ?? 1;
        const limit = pagination?.limit ?? 10;
        const skip = (page - 1) * limit;
        const [data, total] = await Promise.all([
            this.prisma.message.findMany({
                where: { customerId },
                orderBy: { scheduledDate: 'desc' },
                skip,
                take: limit,
            }),
            this.prisma.message.count({
                where: { customerId }
            })
        ]);
        return {
            data,
            total,
            page,
            limit,
        };
    }

    async findTopBuyers(
        companyId: string,
        limit = 10,
        sortBy: 'totalSpent' | 'orderCount' = 'totalSpent',
    ) {
        const take = Math.min(Math.max(limit, 1), 50);

        // groupBy + orderBy por _count no Prisma pode não aplicar a ordenação
        // corretamente em alguns casos; ordenamos em memória para garantir.
        const grouped = await this.prisma.order.groupBy({
            by: ['customerId'],
            where: { companyId },
            _sum: { total: true },
            _count: { _all: true },
        });

        if (grouped.length === 0) {
            return [];
        }

        const ranked = [...grouped].sort((a, b) => {
            const aSpent = Number(a._sum?.total || 0);
            const bSpent = Number(b._sum?.total || 0);
            const aOrders = Number(a._count?._all || 0);
            const bOrders = Number(b._count?._all || 0);

            if (sortBy === 'orderCount') {
                if (bOrders !== aOrders) return bOrders - aOrders;
                return bSpent - aSpent;
            }

            if (bSpent !== aSpent) return bSpent - aSpent;
            return bOrders - aOrders;
        }).slice(0, take);

        const customerIds = ranked
            .map((row) => row.customerId)
            .filter((id): id is string => id != null);

        const customers = await this.prisma.customer.findMany({
            where: {
                companyId,
                id: { in: customerIds },
            },
            select: {
                id: true,
                name: true,
                phone: true,
                email: true,
                rfvClassification: true,
                averageTicket: true,
                lastOrderDate: true,
                companyId: true,
                whatsappOptin: true,
                createdAt: true,
                updatedAt: true,
                birthDate: true,
            },
        });

        const customerMap = new Map(customers.map((customer) => [customer.id, customer]));

        return ranked
            .map((row) => {
                if (!row.customerId) return null;
                const customer = customerMap.get(row.customerId);
                if (!customer) return null;

                const totalSpent = Number(row._sum?.total || 0);
                const orderCount = Number(row._count?._all || 0);
                const averageTicket =
                    orderCount > 0
                        ? totalSpent / orderCount
                        : Number(customer.averageTicket || 0);

                return {
                    customerId: customer.id,
                    name: customer.name,
                    phone: customer.phone,
                    email: customer.email,
                    rfvClassification: customer.rfvClassification,
                    averageTicket,
                    lastOrderDate: customer.lastOrderDate,
                    totalSpent,
                    orderCount,
                    companyId: customer.companyId,
                    whatsappOptin: customer.whatsappOptin,
                    createdAt: customer.createdAt,
                    updatedAt: customer.updatedAt,
                    birthDate: customer.birthDate,
                };
            })
            .filter((item): item is NonNullable<typeof item> => item !== null);
    }

    async findWhatsappValidationCandidates(
        companyId: string,
        skip: number,
        take: number,
    ): Promise<Array<{ id: string; phone: string; companyId: string }>> {
        const rows = await this.prisma.customer.findMany({
            where: {
                companyId,
                phone: { not: null },
                NOT: {
                    phone: {
                        startsWith: 'cpf:',
                    },
                },
            },
            orderBy: { createdAt: 'asc' },
            skip,
            take,
            select: {
                id: true,
                phone: true,
                companyId: true,
            },
        });

        return rows.filter(
            (row): row is { id: string; phone: string; companyId: string } =>
                typeof row.phone === 'string' && row.phone.length > 0,
        );
    }

    async findStaleWhatsappValidationCandidates(
        companyId: string,
        cutoff: Date,
        skip: number,
        take: number,
    ): Promise<Array<{ id: string; phone: string; companyId: string }>> {
        const rows = await this.prisma.customer.findMany({
            where: {
                companyId,
                whatsappVerified: true,
                phone: { not: null },
                NOT: {
                    phone: {
                        startsWith: 'cpf:',
                    },
                },
                OR: [
                    { whatsappVerifiedAt: null },
                    { whatsappVerifiedAt: { lt: cutoff } },
                ],
            },
            orderBy: { whatsappVerifiedAt: 'asc' },
            skip,
            take,
            select: {
                id: true,
                phone: true,
                companyId: true,
            },
        });

        return rows.filter(
            (row): row is { id: string; phone: string; companyId: string } =>
                typeof row.phone === 'string' && row.phone.length > 0,
        );
    }

    async getTopBuyers(
        companyId: string,
        options: {
            limit: number;
            sortBy: 'totalSpent' | 'orderCount';
            startDate?: Date;
            endDate?: Date;
        },
    ): Promise<
        Array<{
            customerId: string;
            name: string;
            phone: string | null;
            email: string | null;
            rfvClassification: string | null;
            averageTicket: number;
            lastOrderDate: Date | null;
            totalSpent: number;
            orderCount: number;
            cycleCount: number;
            companyId: string;
            whatsappOptin: boolean;
            createdAt: Date;
            updatedAt: Date;
            birthDate: Date | null;
        }>
    > {
        const { limit, sortBy, startDate, endDate } = options;

        const createdAtFilter =
            startDate || endDate
                ? {
                      ...(startDate ? { gte: startDate } : {}),
                      ...(endDate ? { lte: endDate } : {}),
                  }
                : undefined;

        const grouped = await this.prisma.order.groupBy({
            by: ['customerId'],
            where: {
                companyId,
                ...(createdAtFilter ? { createdAt: createdAtFilter } : {}),
            },
            _count: { _all: true },
            _sum: { total: true },
            _max: { createdAt: true },
        });

        if (grouped.length === 0) {
            return [];
        }

        const dateFilterParts: Prisma.Sql[] = [];
        if (startDate) {
            dateFilterParts.push(Prisma.sql`AND o."createdAt" >= ${startDate}`);
        }
        if (endDate) {
            dateFilterParts.push(Prisma.sql`AND o."createdAt" <= ${endDate}`);
        }
        const dateFilter = dateFilterParts.reduce(
            (acc, part) => Prisma.sql`${acc} ${part}`,
            Prisma.sql``,
        );

        const [cycleRows, company] = await Promise.all([
            this.prisma.$queryRaw<
                Array<{ customerId: string; cycle_count: bigint | number }>
            >(Prisma.sql`
            SELECT o."customerId" AS "customerId",
                   COALESCE(SUM(oi."quantity"), 0) AS cycle_count
            FROM "Order" o
            INNER JOIN "OrderItem" oi
              ON oi."orderId" = o.id
             AND oi."parentItemId" IS NULL
            WHERE o."companyId" = ${companyId}
              AND o."customerId" IS NOT NULL
              ${dateFilter}
            GROUP BY o."customerId"
        `),
            this.prisma.company.findUnique({
                where: { id: companyId },
                select: { serviceModel: true },
            }),
        ]);

        const sortOrderCountByCycles = company?.serviceModel === 'SELF_SERVICE';

        const cycleByCustomer = new Map(
            cycleRows.map((row) => [row.customerId, Number(row.cycle_count || 0)]),
        );

        const take = Math.min(Math.max(limit, 1), 50);
        const ranked = [...grouped]
            .sort((a, b) => {
                const aSpent = Number(a._sum?.total || 0);
                const bSpent = Number(b._sum?.total || 0);
                const aOrders = Number(a._count?._all || 0);
                const bOrders = Number(b._count?._all || 0);
                const aCycles = cycleByCustomer.get(a.customerId ?? '') ?? 0;
                const bCycles = cycleByCustomer.get(b.customerId ?? '') ?? 0;

                if (sortBy === 'orderCount') {
                    if (sortOrderCountByCycles) {
                        if (bCycles !== aCycles) return bCycles - aCycles;
                        if (bSpent !== aSpent) return bSpent - aSpent;
                        return bOrders - aOrders;
                    }
                    if (bOrders !== aOrders) return bOrders - aOrders;
                    if (bSpent !== aSpent) return bSpent - aSpent;
                    return bCycles - aCycles;
                }

                if (bSpent !== aSpent) return bSpent - aSpent;
                if (bCycles !== aCycles) return bCycles - aCycles;
                return bOrders - aOrders;
            })
            .slice(0, take);

        const customerIds = ranked
            .map((group) => group.customerId)
            .filter((id): id is string => id != null);
        const customers = await this.prisma.customer.findMany({
            where: {
                companyId,
                id: { in: customerIds },
            },
            select: {
                id: true,
                name: true,
                phone: true,
                email: true,
                rfvClassification: true,
                companyId: true,
                whatsappOptin: true,
                createdAt: true,
                updatedAt: true,
                birthDate: true,
            },
        });

        const customersById = new Map(
            customers.map((customer) => [customer.id, customer]),
        );

        return ranked
            .map((group) => {
                if (!group.customerId) return null;
                const customer = customersById.get(group.customerId);
                if (!customer) return null;

                const orderCount = Number(group._count?._all || 0);
                const totalSpent = Number(group._sum?.total ?? 0);
                const cycleCount = cycleByCustomer.get(group.customerId) ?? 0;
                const averageTicket =
                    orderCount > 0 ? totalSpent / orderCount : 0;

                return {
                    customerId: customer.id,
                    name: customer.name,
                    phone: customer.phone,
                    email: customer.email,
                    rfvClassification: customer.rfvClassification,
                    averageTicket,
                    lastOrderDate: group._max?.createdAt ?? null,
                    totalSpent,
                    orderCount,
                    cycleCount,
                    companyId: customer.companyId,
                    whatsappOptin: customer.whatsappOptin,
                    createdAt: customer.createdAt,
                    updatedAt: customer.updatedAt,
                    birthDate: customer.birthDate,
                };
            })
            .filter((item): item is NonNullable<typeof item> => item !== null);
    }
}
