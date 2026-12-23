import { Injectable } from '@nestjs/common';
import { Customer } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { phoneLookupVariants } from '../../customers/application/customer-identifier';
import { WhatsappInstanceResolver } from './whatsapp-instance-resolver.service';

@Injectable()
export class SharedCustomerResolver {
  constructor(
    private readonly prisma: PrismaService,
    private readonly instanceResolver: WhatsappInstanceResolver,
  ) {}

  async resolveByPhone(
    companyId: string,
    phone: string,
  ): Promise<Customer | null> {
    const resolved = await this.instanceResolver.resolveForCompany(companyId);
    const groupCompanyIds = resolved.instance
      ? await this.instanceResolver.listGroupCompanyIds(resolved.instance.id)
      : [companyId];
    const ownerCompanyId = resolved.ownerCompany?.id ?? companyId;
    const variants = phoneLookupVariants(phone);

    if (variants.length === 0) {
      return null;
    }

    const customers = await this.prisma.customer.findMany({
      where: {
        companyId: { in: groupCompanyIds },
        phone: { in: variants },
      },
    });

    return this.pickCustomer(customers, ownerCompanyId);
  }

  pickCustomer(customers: Customer[], ownerCompanyId: string): Customer | null {
    if (customers.length === 0) {
      return null;
    }

    if (customers.length === 1) {
      return customers[0];
    }

    const withPurchase = customers.filter((customer) => customer.lastOrderDate);
    if (withPurchase.length > 0) {
      return [...withPurchase].sort((a, b) => {
        const orderDiff =
          (b.lastOrderDate?.getTime() ?? 0) - (a.lastOrderDate?.getTime() ?? 0);
        if (orderDiff !== 0) {
          return orderDiff;
        }
        return b.createdAt.getTime() - a.createdAt.getTime();
      })[0];
    }

    const ownerCustomer = customers.find(
      (customer) => customer.companyId === ownerCompanyId,
    );
    if (ownerCustomer) {
      return ownerCustomer;
    }

    return [...customers].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
    )[0];
  }
}
