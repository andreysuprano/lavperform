import { Badge, Box, Button, Card, HStack, Icon, SimpleGrid, Stack, Text } from '@chakra-ui/react'
import { memo } from 'react'
import type { IconType } from 'react-icons'
import { Link as RouterLink } from 'react-router-dom'

import { HomeSectionTitle, useHomeCardProps } from './homeCard'

export type DataSourceStatus = 'active' | 'soon' | 'off'

export type DataSourceItem = {
  id: string
  icon: IconType
  title: string
  status: DataSourceStatus
  description: string
  action?: { label: string; href: string }
  /** Troca o texto do selo quando o padrão da situação não se aplica. */
  badgeLabel?: string
}

const STATUS_BADGE: Record<DataSourceStatus, { label: string; palette: string }> = {
  active: { label: 'Ativo', palette: 'green' },
  soon: { label: 'Em breve', palette: 'gray' },
  off: { label: 'Não conectada', palette: 'orange' },
}

function HomeDataSourcesBase({ items }: { items: DataSourceItem[] }) {
  const cardProps = useHomeCardProps()

  return (
    <Stack gap={3}>
      <HomeSectionTitle title="De onde vêm seus números" />
      <SimpleGrid
        columns={{ base: 1, md: 2, xl: 4 }}
        gap={3}
      >
        {items.map(({ action, badgeLabel, description, icon: ItemIcon, id, status, title }) => {
          const badge = STATUS_BADGE[status]
          return (
            <Card.Root
              key={id}
              size="sm"
              {...cardProps}
            >
              <Card.Body
                gap={3}
                p={4}
              >
                <HStack
                  align="flex-start"
                  gap={3}
                  justify="space-between"
                >
                  <Box
                    bg={status === 'soon' ? 'bg.muted' : 'bg.subtle'}
                    borderRadius="md"
                    color={status === 'soon' ? 'fg.muted' : 'fg'}
                    lineHeight={0}
                    p={2}
                  >
                    <Icon boxSize={4}>
                      <ItemIcon />
                    </Icon>
                  </Box>
                  <Badge
                    colorPalette={badge.palette}
                    size="sm"
                    variant="subtle"
                  >
                    {badgeLabel ?? badge.label}
                  </Badge>
                </HStack>
                <Box>
                  <Text
                    color={status === 'soon' ? 'fg.muted' : 'fg'}
                    fontSize="sm"
                    fontWeight="semibold"
                  >
                    {title}
                  </Text>
                  <Text
                    color="fg.muted"
                    fontSize="sm"
                    mt={0.5}
                  >
                    {description}
                  </Text>
                </Box>
                {action ? (
                  <Button
                    alignSelf="flex-start"
                    asChild
                    size="xs"
                    variant="outline"
                  >
                    <RouterLink to={action.href}>{action.label}</RouterLink>
                  </Button>
                ) : null}
              </Card.Body>
            </Card.Root>
          )
        })}
      </SimpleGrid>
    </Stack>
  )
}

export const HomeDataSources = memo(HomeDataSourcesBase)
