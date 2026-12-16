import { Badge, Card, HStack, Icon, SimpleGrid, Text } from '@chakra-ui/react'
import { memo } from 'react'
import type { IconType } from 'react-icons'

import { useHomeCardProps } from './homeCard'

export type KpiItem = {
  id: string
  label: string
  value: string
  caption: string
  icon: IconType
  highlight?: boolean
  muted?: boolean
  badge?: string
}

function HomeKpiRowBase({ items }: { items: KpiItem[] }) {
  const cardProps = useHomeCardProps()
  // Duas colunas até o lg; com número ímpar de cartões, o primeiro ocupa a linha toda.
  const oddCount = items.length % 2 === 1

  return (
    <SimpleGrid
      columns={{ base: 2, lg: Math.min(items.length, 4) }}
      gap={3}
    >
      {items.map(({ badge, caption, highlight, icon: ItemIcon, id, label, muted, value }, index) => (
        <Card.Root
          gridColumn={oddCount && index === 0 ? { base: 'span 2', lg: 'auto' } : undefined}
          key={id}
          minW={0}
          size="sm"
          {...(highlight
            ? { bg: 'bg.inverted', borderColor: 'bg.inverted', color: 'fg.inverted' }
            : cardProps)}
        >
          <Card.Body
            gap={1}
            p={4}
          >
            <HStack
              align="flex-start"
              color={highlight ? 'inherit' : 'fg.muted'}
              gap={2}
              opacity={highlight ? 0.8 : 1}
            >
              <Icon
                boxSize={4}
                flexShrink={0}
                mt="2px"
              >
                <ItemIcon />
              </Icon>
              <Text
                fontSize="sm"
                fontWeight="medium"
              >
                {label}
              </Text>
            </HStack>
            <HStack
              align="baseline"
              gap={2}
            >
              <Text
                color={highlight ? 'inherit' : muted ? 'fg.muted' : 'fg'}
                fontSize={muted ? 'xl' : '2xl'}
                fontWeight="bold"
                letterSpacing="-0.01em"
                lineHeight="1.2"
              >
                {value}
              </Text>
              {badge ? (
                <Badge
                  colorPalette="orange"
                  size="sm"
                  variant="subtle"
                >
                  {badge}
                </Badge>
              ) : null}
            </HStack>
            <Text
              color={highlight ? 'inherit' : 'fg.muted'}
              fontSize="xs"
              opacity={highlight ? 0.8 : 1}
            >
              {caption}
            </Text>
          </Card.Body>
        </Card.Root>
      ))}
    </SimpleGrid>
  )
}

export const HomeKpiRow = memo(HomeKpiRowBase)
