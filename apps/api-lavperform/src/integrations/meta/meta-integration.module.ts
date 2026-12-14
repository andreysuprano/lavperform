import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { BullModule } from '@nestjs/bull';
import { PrismaModule } from '../../prisma/prisma.module';
import { QUEUE_NAMES } from '../../common/queue/queue.constants';
import { MetaIntegrationService } from './meta-integration.service';
import { MetaIntegrationController } from './presentation/meta-integration.controller';
import { MetaGraphClient } from './api/meta-graph.client';
import { MetaMessagingClient } from './api/meta-messaging.client';
import { MetaTemplatesClient } from './api/meta-templates.client';
import { MetaMessagingService } from './application/meta-messaging.service';
import { MetaTemplatesService } from './application/meta-templates.service';
import { MetaTemplatesController } from './presentation/meta-templates.controller';
import { MetaTemplatesSyncTasks } from './crons/meta-templates-sync.tasks';
import { MetaTemplateCategoryHoldService } from './application/meta-template-category-hold.service';
import { MetaPaymentIssueService } from './application/meta-payment-issue.service';
import { MetaMessageStatusService } from './application/meta-message-status.service';
import { MetaWebhookController } from './presentation/meta-webhook.controller';
import { MetaAccessIssueService } from './application/meta-access-issue.service';
import { MetaAccessCheckTasks } from './crons/meta-access-check.tasks';
import { workerProviders } from '../../common/queue/worker-runtime.config';

@Module({
  imports: [
    HttpModule.register({
      timeout: 120_000,
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
    }),
    PrismaModule,
    BullModule.registerQueue({
      name: QUEUE_NAMES.AUTOMATIC_CAMPAIGNS_ENGINE,
    }),
  ],
  controllers: [
    MetaIntegrationController,
    MetaTemplatesController,
    MetaWebhookController,
  ],
  providers: [
    MetaIntegrationService,
    MetaGraphClient,
    MetaMessagingClient,
    MetaTemplatesClient,
    MetaMessagingService,
    MetaTemplatesService,
    MetaTemplateCategoryHoldService,
    MetaPaymentIssueService,
    MetaAccessIssueService,
    MetaMessageStatusService,
    ...workerProviders(MetaTemplatesSyncTasks, MetaAccessCheckTasks),
  ],
  exports: [
    MetaIntegrationService,
    MetaGraphClient,
    MetaMessagingService,
    MetaTemplatesService,
  ],
})
export class MetaIntegrationModule {}
