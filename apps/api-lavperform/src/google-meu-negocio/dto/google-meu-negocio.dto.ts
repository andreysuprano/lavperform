import { IsBoolean, IsOptional, IsString, MinLength } from 'class-validator';

export class SaveGoogleSelectionDto {
  @IsString()
  @MinLength(1)
  connectionId: string;

  @IsString()
  @MinLength(1)
  locationId: string;

  @IsOptional()
  @IsString()
  adsCustomerId?: string | null;
}

export class ReplyGoogleReviewDto {
  @IsString()
  @MinLength(1)
  comment: string;
}

export class SaveGoogleReviewAgentDto {
  @IsBoolean()
  enabled: boolean;

  @IsOptional()
  @IsString()
  tone?: string;
}
