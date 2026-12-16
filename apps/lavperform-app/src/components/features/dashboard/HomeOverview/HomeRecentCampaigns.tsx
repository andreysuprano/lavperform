import { Badge, Box, Card, Flex, Skeleton, Stack, Text } from '@chakra-ui/react'
import { memo } from 'react'

import { resolveCampaignStatus } from '@/components/features/campaigns/recurring-campaign/RecurringCampaignList/recurringCampaignList.utils'
import { useWhiteLabel } from '@/config'
import type { RecurringCampaign } from '@/types'
import {
  CAMPAIGN_STATUS_LABEL,
  campaignMessagesSent,
  formatCampaignPeriod,
  formatReach,
  getRecentCampaigns,
  reachRatio,
} from '@/utils/dashboard/homeCampaigns'
import { formatCount } from '@/utils/dashboard/homeOverview'

import { HomeSectionTitle, useHomeCardProps } from './homeCard'

export type CampaignsLoadState = 'loading' | 'error' | 'ready'

type HomeRecentCampaignsProps = {
  campaigns: RecurringCampaign[]
  contacts: number
  now?: Date
  /** Enquanto carrega ou se a busca falha, não dá para dizer que não há campanhas. */
  status?: CampaignsLoadState
}

function HomeRecentCampaignsBase({
  campaigns,
  contacts,
  now,
  status = 'ready',
}: HomeRecentCampaignsProps) {
  const { colorPalette } = useWhiteLabel()
  const cardProps = useHomeCardProps()
  const currentYear = (now ?? new Date()).getFullYear()
  const recent = getRecentCampaigns(campaigns)

  return (
    <Card.Root
      size="sm"
      {...cardProps}
    >
      <Card.Body
        gap={4}
        p={{ base: 4, md: 5 }}
      >
        <HomeSectionTitle
          subtitle="Quantas pessoas cada campanha alcançou na sua base."
          title="Campanhas recentes"
        />

        {status === 'loading' ? (
          <Stack gap={3}>
            {Array.from({ length: 3 }).map((_, idx) => (
              <Skeleton
                height="40px"
                key={idx}
              />
            ))}
          </Stack>
        ) : status === 'error' ? (
          <Text
            color="fg.muted"
            fontSize="sm"
          >
            Não foi possível carregar as campanhas agora.
          </Text>
        ) : recent.length === 0 ? (
          <Text
            color="fg.muted"
            fontSize="sm"
          >
            Nenhuma campanha ainda.
          </Text>
        ) : (
          <Stack
            gap={0}
            separator={<Box borderColor="border.muted" borderTopWidth="1px" />}
          >
            {recent.map((campaign) => {
              const status = resolveCampaignStatus(campaign)
              const statusLabel = status ? CAMPAIGN_STATUS_LABEL[status] : null
              const sent = campaignMessagesSent(campaign)
              const ratio = reachRatio(sent, contacts)

              return (
                <Stack
                  gap={2}
                  key={campaign.id}
                  py={3}
                >
                  <Flex
                    align={{ base: 'flex-start', sm: 'center' }}
                    direction={{ base: 'column', sm: 'row' }}
                    gap={{ base: 1, sm: 4 }}
                    justify="space-between"
                  >
                    <Stack
                      gap={0.5}
                      minW={0}
                    >
                      <Flex
                        align="center"
                        gap={2}
                        wrap="wrap"
                      >
                        <Text
                          color="fg"
                          fontSize="sm"
                          fontWeight="semibold"
                          truncate
                        >
                          {campaign.name}
                        </Text>
                        {statusLabel ? (
                          <Badge
                            colorPalette={statusLabel.palette}
                            size="sm"
                            variant="subtle"
                          >
                            {statusLabel.label}
                          </Badge>
                        ) : null}
                      </Flex>
                      <Text
                        color="fg.muted"
                        fontSize="xs"
                      >
                        {formatCampaignPeriod(campaign.startDate, campaign.endDate, currentYear)}
                      </Text>
                    </Stack>
                    <Stack
                      align={{ base: 'flex-start', sm: 'flex-end' }}
                      flexShrink={0}
                      gap={0}
                    >
                      <Text
                        color="fg"
                        fontSize="sm"
                        fontVariantNumeric="tabular-nums"
                        fontWeight="semibold"
                      >
                        {`${formatCount(sent)} enviadas`}
                      </Text>
                      <Text
                        color="fg.muted"
                        fontSize="xs"
                      >
                        {`${formatReach(ratio)} da base`}
                      </Text>
                    </Stack>
                  </Flex>
                  <Box
                    bg="bg.muted"
                    borderRadius="full"
                    colorPalette={colorPalette}
                    h="4px"
                    overflow="hidden"
                  >
                    <Box
                      bg="colorPalette.solid"
                      h="full"
                      w={`${Math.min(ratio, 1) * 100}%`}
                    />
                  </Box>
                </Stack>
              )
            })}
          </Stack>
        )}
      </Card.Body>
    </Card.Root>
  )
}

export const HomeRecentCampaigns = memo(HomeRecentCampaignsBase)
