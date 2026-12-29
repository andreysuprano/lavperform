import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

import { ReviewAgentService } from './review-agent.service';

@Injectable()
export class ReviewAgentTasks {
  private readonly logger = new Logger(ReviewAgentTasks.name);

  constructor(private readonly agent: ReviewAgentService) {}

  @Cron('0 */6 * * *')
  async handleReviews() {
    this.logger.log('Buscando avaliações novas do Google Meu Negócio');
    await this.agent.processDueCompanies();
  }
}
