import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { CompanyAccessGuard } from './company-access.guard';
import {
  ReplyGoogleReviewDto,
  SaveGoogleReviewAgentDto,
  SaveGoogleSelectionDto,
} from './dto/google-meu-negocio.dto';
import { GmbApiErrorFilter } from './gmb-errors';
import { GoogleMeuNegocioService } from './google-meu-negocio.service';
import { needsHumanByStars } from './review-agent.rules';
import { ReviewAgentService } from './review-agent.service';

type AuthRequest = { user: { userId: string } };

@ApiTags('Google Meu Negócio')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), CompanyAccessGuard)
@UseFilters(GmbApiErrorFilter)
@Controller('google-meu-negocio/companies/:companyId')
export class GoogleMeuNegocioController {
  constructor(
    private readonly google: GoogleMeuNegocioService,
    private readonly agent: ReviewAgentService,
  ) {}

  @Get('status')
  status(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
  ) {
    return this.google.status(req.user.userId, companyId);
  }

  @Post('oauth/start')
  startOauth(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
  ) {
    return this.google.startOauth(req.user.userId, companyId);
  }

  @Get('connections')
  connections(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
  ) {
    return this.google.listConnections(req.user.userId, companyId);
  }

  @Delete('connections/:id')
  disconnect(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('id') id: string,
  ) {
    return this.google.disconnect(req.user.userId, companyId, id);
  }

  @Get('connections/:id/locations')
  locations(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('id') id: string,
  ) {
    return this.google.listLocations(req.user.userId, companyId, id);
  }

  @Get('connections/:id/ads-customers')
  adsCustomers(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('id') id: string,
  ) {
    return this.google.listAdsCustomers(req.user.userId, companyId, id);
  }

  @Put('selection')
  saveSelection(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() body: SaveGoogleSelectionDto,
  ) {
    return this.google.saveSelection(req.user.userId, companyId, body);
  }

  @Get('reports/business-profile')
  reportsBusinessProfile(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.google.reportsBusinessProfile(
      req.user.userId,
      companyId,
      startDate,
      endDate,
    );
  }

  @Get('reports/search-keywords')
  reportsSearchKeywords(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query('startMonth') startMonth: string,
    @Query('endMonth') endMonth: string,
  ) {
    return this.google.searchKeywords(
      req.user.userId,
      companyId,
      startMonth,
      endMonth,
    );
  }

  @Get('review-agent')
  reviewAgent(
    @Param('companyId', ParseUUIDPipe) companyId: string,
  ) {
    return this.agent.getConfig(companyId);
  }

  @Put('review-agent')
  saveReviewAgent(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() body: SaveGoogleReviewAgentDto,
  ) {
    return this.agent.saveConfig(companyId, body);
  }

  @Get('reports/google-ads')
  reportsGoogleAds(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.google.reportsGoogleAds(
      req.user.userId,
      companyId,
      startDate,
      endDate,
    );
  }

  @Get('reviews')
  async reviews(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
  ) {
    const listed = await this.google.listReviews(req.user.userId, companyId);
    const decisions = await this.agent.decisions(companyId);
    const needsHumanIds = new Set(
      decisions
        .filter((item) => item.action === 'needs_human')
        .map((item) => item.reviewId),
    );
    return {
      reviews: listed.reviews.map((item) => {
        const review = item as {
          reviewId: string;
          starRating: string | null;
          replyComment: string | null;
        };
        return {
          ...review,
          needsHuman:
            !review.replyComment &&
            (needsHumanByStars(review.starRating) ||
              needsHumanIds.has(review.reviewId)),
        };
      }),
    };
  }

  @Put('reviews/:reviewId/reply')
  replyReview(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('reviewId') reviewId: string,
    @Body() body: ReplyGoogleReviewDto,
  ) {
    return this.google.replyReview(
      req.user.userId,
      companyId,
      reviewId,
      body.comment,
    );
  }

  @Delete('reviews/:reviewId/reply')
  deleteReply(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('reviewId') reviewId: string,
  ) {
    return this.google.deleteReply(req.user.userId, companyId, reviewId);
  }

  @Get('posts')
  posts(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
  ) {
    return this.google.listPosts(req.user.userId, companyId);
  }

  @Post('posts')
  createPost(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.google.createPost(req.user.userId, companyId, body);
  }

  @Patch('posts/:postId')
  updatePost(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('postId') postId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.google.updatePost(req.user.userId, companyId, postId, body);
  }

  @Delete('posts/:postId')
  deletePost(
    @Req() req: AuthRequest,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('postId') postId: string,
  ) {
    return this.google.deletePost(req.user.userId, companyId, postId);
  }
}
