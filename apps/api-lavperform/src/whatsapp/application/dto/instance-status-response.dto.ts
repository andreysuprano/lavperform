import { ApiProperty } from '@nestjs/swagger';

export class InstanceStatusResponseDto {
  @ApiProperty({
    description: 'Status atual da instância',
    example: 'CONNECTED',
    enum: ['PENDING', 'CONNECTED', 'DISCONNECTED', 'UNKNOWN']
  })
  status: string;

  @ApiProperty({
    description: 'Mensagem informativa sobre o status',
    example: 'Instância conectada com sucesso',
    required: false
  })
  message?: string;

  @ApiProperty({
    description:
      'Número do WhatsApp conectado (somente dígitos). Mantém o último número conhecido quando a instância está desconectada.',
    example: '5511999990000',
    nullable: true
  })
  phoneNumber: string | null;

  @ApiProperty({
    description: 'Papel da empresa em relação à instância: owner, shared ou none',
    example: 'owner',
    required: false,
  })
  role?: 'owner' | 'shared' | 'none';

  @ApiProperty({
    description: 'Nome da loja dona quando o WhatsApp é compartilhado',
    required: false,
    nullable: true,
  })
  ownerCompanyName?: string | null;

  @ApiProperty({
    description: 'Nome da unidade cujo agente atende o número compartilhado',
    required: false,
    nullable: true,
  })
  agentOwnerName?: string | null;
} 