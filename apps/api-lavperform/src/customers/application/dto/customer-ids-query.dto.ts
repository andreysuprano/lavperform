import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class CustomerIdsQueryDto {
  @ApiPropertyOptional({ description: 'Busca por nome, telefone ou e-mail' })
  @IsOptional()
  @IsString()
  name?: string;
}
