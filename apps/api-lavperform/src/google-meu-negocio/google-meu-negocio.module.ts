import { Module } from '@nestjs/common';

import { OpenRouterModule } from '../integrations/openrouter/openrouter.module';
import { PrismaModule } from '../prisma/prisma.module';
import { TokenCipher } from '../social-publishing/token-cipher';
import { CompanyAccessGuard } from './company-access.guard';
import { GmbApiClient } from './gmb-api.client';
import { GoogleMeuNegocioController } from './google-meu-negocio.controller';
import { GoogleMeuNegocioService } from './google-meu-negocio.service';
import { ReviewAgentService } from './review-agent.service';
import { ReviewAgentTasks } from './review-agent.tasks';

@Module({
  imports: [PrismaModule, OpenRouterModule],
  controllers: [GoogleMeuNegocioController],
  providers: [
    GmbApiClient,
    GoogleMeuNegocioService,
    ReviewAgentService,
    ReviewAgentTasks,
    CompanyAccessGuard,
    TokenCipher,
  ],
})
export class GoogleMeuNegocioModule {}
