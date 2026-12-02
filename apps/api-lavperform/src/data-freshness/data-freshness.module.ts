import { Module } from '@nestjs/common';
import { DataFreshnessService } from './data-freshness.service';

@Module({
  providers: [DataFreshnessService],
  exports: [DataFreshnessService],
})
export class DataFreshnessModule {}
