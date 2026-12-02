import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { DataFreshnessService } from '../data-freshness.service';

/** Toda venda nova passa por OrderService.create, que emite order.created. */
@Injectable()
export class OrderCreatedFreshnessListener {
  private readonly logger = new Logger(OrderCreatedFreshnessListener.name);

  constructor(private readonly dataFreshness: DataFreshnessService) {}

  @OnEvent('order.created')
  async handle(payload: { companyId: string; partnerId?: string | null }): Promise<void> {
    try {
      await this.dataFreshness.markReceived(payload.companyId, payload.partnerId ?? null);
    } catch (error) {
      this.logger.error(
        `Erro ao registrar chegada de dados da empresa ${payload.companyId}:`,
        error,
      );
    }
  }
}
