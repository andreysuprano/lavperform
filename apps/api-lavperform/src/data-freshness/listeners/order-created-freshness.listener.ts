import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { DataFreshnessService } from '../data-freshness.service';

/** Toda venda nova passa por OrderService.create, que emite order.created. */
@Injectable()
export class OrderCreatedFreshnessListener {
  private readonly logger = new Logger(OrderCreatedFreshnessListener.name);

  constructor(private readonly dataFreshness: DataFreshnessService) {}

  @OnEvent('order.created')
  async handle(payload: {
    companyId: string;
    partnerId?: string | null;
    salesChannel?: string | null;
  }): Promise<void> {
    try {
      // A maioria das integrações não põe partnerId na venda; o canal diz de onde veio.
      const partnerId =
        payload.partnerId ??
        (await this.dataFreshness.resolvePartnerIdForChannel(
          payload.companyId,
          payload.salesChannel ?? null,
        ));
      await this.dataFreshness.markReceived(payload.companyId, partnerId);
    } catch (error) {
      this.logger.error(
        `Erro ao registrar chegada de dados da empresa ${payload.companyId}:`,
        error,
      );
    }
  }
}
