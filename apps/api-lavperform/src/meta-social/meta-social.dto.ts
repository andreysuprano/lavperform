import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export const META_POST_TYPES = [
  'FACEBOOK_FEED',
  'FACEBOOK_PHOTO',
  'FACEBOOK_MULTI_PHOTO',
  'FACEBOOK_VIDEO',
  'FACEBOOK_REEL',
  'FACEBOOK_STORY',
  'INSTAGRAM_IMAGE',
  'INSTAGRAM_REEL',
  'INSTAGRAM_STORY',
  'INSTAGRAM_CAROUSEL',
];

export type MetaPlatform = 'FACEBOOK' | 'INSTAGRAM';

export class SaveMetaSelectionDto {
  @IsString()
  @IsNotEmpty()
  facebookPageId: string;
}

export class CreateMetaPostItemDto {
  @IsIn(['FACEBOOK', 'INSTAGRAM'])
  platform: MetaPlatform;

  @IsIn(META_POST_TYPES)
  type: string;
}

export class CreateMetaPostsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2)
  @ValidateNested({ each: true })
  @Type(() => CreateMetaPostItemDto)
  items: CreateMetaPostItemDto[];

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  message?: string;

  @IsOptional()
  @IsUrl()
  link?: string;

  @IsOptional()
  @IsISO8601()
  scheduledAt?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  mediaIds?: string[];

  @IsOptional()
  @IsBoolean()
  publishNow?: boolean;
}

export class UpdateMetaPostDto {
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  message?: string;

  @IsOptional()
  @IsISO8601()
  scheduledAt?: string | null;
}
