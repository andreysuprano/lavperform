import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Param,
  ParseUUIDPipe,
  Patch,
  PipeTransform,
  Post,
  Put,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';

import { CompanyAccessGuard } from '../google-meu-negocio/company-access.guard';
import {
  CreateMetaPostsDto,
  SaveMetaSelectionDto,
  UpdateMetaPostDto,
} from './meta-social.dto';
import { MetaSocialErrorFilter } from './meta-social-errors';
import { MetaSocialService } from './meta-social.service';

@Injectable()
class SchedulerIdPipe implements PipeTransform<string, string> {
  transform(value: string) {
    if (!/^[\w-]{1,64}$/.test(value)) {
      throw new BadRequestException('Identificador inválido.');
    }
    return value;
  }
}

const Company = () => Param('companyId', ParseUUIDPipe);
const Id = () => Param('id', SchedulerIdPipe);

@ApiTags('Redes Sociais')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), CompanyAccessGuard)
@UseFilters(MetaSocialErrorFilter)
@Controller('meta-social/companies/:companyId')
export class MetaSocialController {
  constructor(private readonly social: MetaSocialService) {}

  @Get('availability')
  availability() {
    return this.social.availability();
  }

  @Get('status')
  status(@Company() companyId: string) {
    return this.social.status(companyId);
  }

  @Post('oauth/start')
  startOauth(@Company() companyId: string) {
    return this.social.startOauth(companyId);
  }

  @Delete('connections/:id')
  disconnect(@Company() companyId: string, @Id() id: string) {
    return this.social.disconnect(companyId, id);
  }

  @Put('selection')
  saveSelection(
    @Company() companyId: string,
    @Body() body: SaveMetaSelectionDto,
  ) {
    return this.social.saveSelection(companyId, body.facebookPageId);
  }

  @Get('media')
  listMedia(@Company() companyId: string) {
    return this.social.listMedia(companyId);
  }

  @Post('media')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 100 * 1024 * 1024 } }),
  )
  uploadMedia(
    @Company() companyId: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.social.uploadMedia(companyId, file);
  }

  @Get('posts')
  listPosts(@Company() companyId: string) {
    return this.social.listPosts(companyId);
  }

  @Post('posts')
  createPosts(@Company() companyId: string, @Body() body: CreateMetaPostsDto) {
    return this.social.createPosts(companyId, body);
  }

  @Get('posts/:id')
  getPost(@Company() companyId: string, @Id() id: string) {
    return this.social.getPost(companyId, id);
  }

  @Patch('posts/:id')
  updatePost(
    @Company() companyId: string,
    @Id() id: string,
    @Body() body: UpdateMetaPostDto,
  ) {
    return this.social.updatePost(companyId, id, body);
  }

  @Post('posts/:id/publish')
  publishPost(@Company() companyId: string, @Id() id: string) {
    return this.social.publishPost(companyId, id);
  }

  @Post('posts/:id/cancel')
  cancelPost(@Company() companyId: string, @Id() id: string) {
    return this.social.cancelPost(companyId, id);
  }

  @Delete('posts/:id')
  deletePost(@Company() companyId: string, @Id() id: string) {
    return this.social.deletePost(companyId, id);
  }
}
