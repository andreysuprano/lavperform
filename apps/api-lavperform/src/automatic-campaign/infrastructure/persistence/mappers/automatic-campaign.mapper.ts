import {
    AutomaticCampaign as PrismaAutomaticCampaign,
    Gift as PrismaGift,
    AutomaticCampaignCreative as PrismaCreative,
    Coupon as PrismaCoupon,
} from '@prisma/client';
import {
    AutomaticCampaign,
    AutomaticCampaignCreative,
} from '../../../domain/automatic-campaign.entity';

type PrismaAutomaticCampaignWithRelations = PrismaAutomaticCampaign & {
    gifts?: PrismaGift[];
    creatives?: PrismaCreative[];
    coupon?: PrismaCoupon | null;
    campaignMetric?: any[];
};

export class AutomaticCampaignMapper {
    static toDomain(prismaCampaign: PrismaAutomaticCampaignWithRelations): AutomaticCampaign {
        const entity = new AutomaticCampaign({
            id: prismaCampaign.id,
            name: prismaCampaign.name,
            type: prismaCampaign.type,
            channel: prismaCampaign.channel,
            status: prismaCampaign.status,
            maxDailySends: (prismaCampaign as any).maxDailySends ?? 50,
            active: prismaCampaign.active,
            sendMode: prismaCampaign.sendMode,
            batchSnapshottedAt: prismaCampaign.batchSnapshottedAt ?? null,
            showSalesOnCard: prismaCampaign.showSalesOnCard ?? true,
            daysOfWeek: prismaCampaign.daysOfWeek,
            images: prismaCampaign.images || '',
            segmentation: prismaCampaign.segmentation,
            targetingMode: prismaCampaign.targetingMode,
            audienceId: prismaCampaign.audienceId ?? null,
            customSendListId: prismaCampaign.customSendListId ?? null,
            messageText: prismaCampaign.messageText,
            startDate: prismaCampaign.startDate,
            endDate: prismaCampaign.endDate,
            companyId: prismaCampaign.companyId,
            couponId: prismaCampaign.couponId,
            createdAt: prismaCampaign.createdAt,
            updatedAt: prismaCampaign.updatedAt,
            deletedAt: prismaCampaign.deletedAt,
            lastProcessedAt: prismaCampaign.lastProcessedAt,
            sendTimeStart: prismaCampaign.sendTimeStart ?? null,
            sendTimeEnd: prismaCampaign.sendTimeEnd ?? null,
            metaMessageTemplateId: (prismaCampaign as any).metaMessageTemplateId ?? null,
            metaTemplateVariableMappings: (prismaCampaign as any).metaTemplateVariableMappings ?? null,
            metaCategoryHoldAt: (prismaCampaign as any).metaCategoryHoldAt ?? null,
        });

        if (prismaCampaign.gifts) {
            entity.gifts = prismaCampaign.gifts;
        }

        if (prismaCampaign.creatives) {
            entity.creatives = prismaCampaign.creatives.map(
                (c) =>
                    new AutomaticCampaignCreative({
                        id: c.id,
                        automaticCampaignId: c.automaticCampaignId,
                        imageUrls: c.imageUrls,
                        title: c.title,
                        message: c.message,
                        link: c.link,
                        createdAt: c.createdAt,
                        updatedAt: c.updatedAt,
                    }),
            );
        }

        if (prismaCampaign.coupon) {
            entity.coupon = prismaCampaign.coupon;
        }

        if (prismaCampaign.campaignMetric) {
            entity.campaignMetric = prismaCampaign.campaignMetric;
        }

        return entity;
    }
}
