import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class CreateWhatsappShareDto {
  @ApiProperty({ description: 'ID da loja que vai compartilhar o WhatsApp' })
  @IsUUID()
  targetCompanyId: string;

  @ApiProperty({
    description:
      'Obrigatório quando a loja destino já tem instância própria ou outro vínculo.',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  confirmReplace?: boolean;
}
