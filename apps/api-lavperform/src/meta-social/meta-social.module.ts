import { Module } from '@nestjs/common';

import { CompanyAccessGuard } from '../google-meu-negocio/company-access.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { TokenCipher } from '../social-publishing/token-cipher';
import { MetaSchedulerClient } from './meta-scheduler.client';
import { MetaSocialController } from './meta-social.controller';
import { MetaSocialService } from './meta-social.service';

@Module({
  imports: [PrismaModule],
  controllers: [MetaSocialController],
  providers: [
    MetaSchedulerClient,
    MetaSocialService,
    CompanyAccessGuard,
    TokenCipher,
  ],
})
export class MetaSocialModule {}
