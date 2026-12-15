import { Button, Card, Flex, Stack, Text } from '@chakra-ui/react'
import { memo } from 'react'
import { Link as RouterLink } from 'react-router-dom'

import type { HomeAction } from '@/utils/dashboard/homeOverview'

import { HomeSectionTitle, useHomeCardProps } from './homeCard'

type HomeNextActionsProps = { subtitle: string; actions: HomeAction[] }

function HomeNextActionsBase({ subtitle, actions }: HomeNextActionsProps) {
  const cardProps = useHomeCardProps()

  if (actions.length === 0) return null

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
          subtitle={subtitle}
          title="O que fazer agora"
        />
        <Stack
          gap={0}
          separator={<Flex borderColor="border.muted" borderTopWidth="1px" />}
        >
          {actions.map((action, index) => (
            <Flex
              align={{ base: 'stretch', sm: 'center' }}
              direction={{ base: 'column', sm: 'row' }}
              gap={3}
              justify="space-between"
              key={action.id}
              py={3}
            >
              <Text
                color="fg.muted"
                fontSize="sm"
              >
                <Text
                  as="strong"
                  color="fg"
                  fontWeight="semibold"
                >
                  {action.emphasis}
                </Text>
                {action.text}
              </Text>
              <Button
                asChild
                flexShrink={0}
                size="sm"
                variant={index === 0 ? 'solid' : 'outline'}
              >
                <RouterLink to={action.href}>{action.ctaLabel}</RouterLink>
              </Button>
            </Flex>
          ))}
        </Stack>
      </Card.Body>
    </Card.Root>
  )
}

export const HomeNextActions = memo(HomeNextActionsBase)
