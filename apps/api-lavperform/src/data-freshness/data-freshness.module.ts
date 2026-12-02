import { Module } from '@nestjs/common';
import { DataFreshnessService } from './data-freshness.service';
import { OrderCreatedFreshnessListener } from './listeners/order-created-freshness.listener';

@Module({
  providers: [DataFreshnessService, OrderCreatedFreshnessListener],
  exports: [DataFreshnessService],
})
export class DataFreshnessModule {}
