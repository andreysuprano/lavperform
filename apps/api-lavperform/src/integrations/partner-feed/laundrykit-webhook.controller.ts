import { Body, Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { LaundryKitWebhookService } from './laundrykit-webhook.service';

@ApiTags('Laundry Kit Integration')
@Controller('webhooks/laundrykit')
export class LaundryKitWebhookController {
  constructor(private readonly laundryKitWebhookService: LaundryKitWebhookService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Recebe vendas do webhook da Laundry Kit',
    description:
      'Aceita o corpo com body.opList. A loja (STORE_ID) precisa estar cadastrada como merchantId da integração Laundry Kit.',
  })
  @ApiBody({
    schema: {
      example: {
        body: {
          opList: [
            {
              OP_ID: 'T1797303795152_TOTEM_419367_0',
              PAYMENT_ID: 'T1797303795218_TOTEM_419367_PAY',
              STORE_ID: 'STORE_ID_728',
              PAYMENT: { ACQUIRER_STATUS: true, TYPE: 'CREDIT', VALUE: { FINAL: 35 } },
            },
          ],
        },
      },
    },
  })
  @ApiResponse({ status: 200, schema: { example: { status: 'ok', queued: 1 } } })
  receive(@Body() body: Record<string, unknown>) {
    return this.laundryKitWebhookService.receive(body);
  }

  @Post(':companyId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Recebe vendas do webhook da Laundry Kit de uma empresa',
  })
  @ApiParam({ name: 'companyId', description: 'ID da empresa na LavPerform' })
  @ApiResponse({ status: 200, schema: { example: { status: 'ok', queued: 1 } } })
  receiveForCompany(
    @Param('companyId') companyId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.laundryKitWebhookService.receive(body, companyId);
  }
}
