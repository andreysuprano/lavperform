import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { TokenCipher } from '../social-publishing/token-cipher';
import { CompanyAccessGuard } from './company-access.guard';
import { GmbApiClient } from './gmb-api.client';
import { GoogleMeuNegocioController } from './google-meu-negocio.controller';
import { GoogleMeuNegocioService } from './google-meu-negocio.service';

@Module({
  imports: [PrismaModule],
  controllers: [GoogleMeuNegocioController],
  providers: [
    GmbApiClient,
    GoogleMeuNegocioService,
    CompanyAccessGuard,
    TokenCipher,
  ],
})
export class GoogleMeuNegocioModule {}
