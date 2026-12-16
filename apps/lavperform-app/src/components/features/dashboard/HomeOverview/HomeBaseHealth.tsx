import { Box, Card, Flex, HStack, Stack, Text } from '@chakra-ui/react'
import { memo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

import { CustomerSummaryWidget } from '@/components/features/customers/CustomerSummaryWidget/CustomerSummaryWidget'
import { customersHrefForSegment } from '@/utils/customers/rfvSearchParam'
import { type BaseGroup, formatCount, getLostInsight } from '@/utils/dashboard/homeOverview'

import { HomeSectionTitle, useHomeCardProps } from './homeCard'

type HomeBaseHealthProps = { groups: BaseGroup[]; history: number }

/** O cartão é mais estreito que a página: as colunas seguem a largura dele, não a da tela. */
const RFV_CHIP_COLUMNS = {
  base: 'repeat(2, minmax(0, 1fr))',
  md: 'repeat(auto-fill, minmax(11rem, 1fr))',
}

function HomeBaseHealthBase({ groups, history }: HomeBaseHealthProps) {
  const navigate = useNavigate()
  const cardProps = useHomeCardProps()

  const handleSegmentClick = useCallback(
    (segmentation: string) => {
      navigate(customersHrefForSegment(segmentation))
    },
    [navigate],
  )

  const lost = groups.find((group) => group.key === 'lost')?.count ?? 0
  const lostInsight = getLostInsight(lost, history)
  const barLabel = groups.map((group) => `${group.label}: ${formatCount(group.count)}`).join(', ')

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
          subtitle={`${formatCount(history)} clientes com histórico, por momento de compra.`}
          title="Como está sua base de clientes"
        />

        <Flex
          aria-label={barLabel}
          borderRadius="full"
          gap="2px"
          h="12px"
          overflow="hidden"
          role="img"
          w="full"
        >
          {groups
            .filter((group) => group.count > 0)
            .map((group) => (
              <Box
                bg={group.color}
                flexBasis={0}
                flexGrow={group.count}
                key={group.key}
                minW="4px"
              />
            ))}
        </Flex>

        <Flex
          columnGap={5}
          rowGap={2}
          wrap="wrap"
        >
          {groups.map((group) => (
            <HStack
              gap={1.5}
              key={group.key}
            >
              <Box
                aria-hidden
                bg={group.color}
                borderRadius="full"
                boxSize="10px"
                flexShrink={0}
              />
              <Text
                color="fg.muted"
                fontSize="sm"
              >
                {group.label}
              </Text>
              <Text
                color="fg"
                fontSize="sm"
                fontVariantNumeric="tabular-nums"
                fontWeight="semibold"
              >
                {formatCount(group.count)}
              </Text>
            </HStack>
          ))}
        </Flex>

        {lostInsight ? (
          <Box
            bg="red.subtle"
            borderColor="red.muted"
            borderRadius="md"
            borderWidth="1px"
            px={4}
            py={3}
          >
            <Text
              color="fg"
              fontSize="sm"
            >
              {lostInsight.emphasis ? (
                <Text
                  as="strong"
                  fontWeight="semibold"
                >
                  {lostInsight.emphasis}{' '}
                </Text>
              ) : null}
              {lostInsight.text}
            </Text>
          </Box>
        ) : null}

        <Stack gap={2}>
          <Text
            color="fg.muted"
            fontSize="xs"
            fontWeight="medium"
            letterSpacing="0.04em"
            textTransform="uppercase"
          >
            Segmentação RFV
          </Text>
          <CustomerSummaryWidget
            onSegmentationToggle={handleSegmentClick}
            templateColumns={RFV_CHIP_COLUMNS}
          />
        </Stack>
      </Card.Body>
    </Card.Root>
  )
}

export const HomeBaseHealth = memo(HomeBaseHealthBase)
