import { Box, Flex, Heading, Stack, Text } from '@chakra-ui/react'
import { memo, useMemo } from 'react'

import { useWhiteLabel } from '@/config'

export type HomeHeroAside = { label: string; value: string; caption: string }

type HomeHeroProps = {
  eyebrow: string
  title: string
  subtitle: string
  aside?: HomeHeroAside | null
}

function HomeHeroBase({ eyebrow, title, subtitle, aside }: HomeHeroProps) {
  const { colorPalette, colors } = useWhiteLabel()

  const gridStyle = useMemo(
    () => ({
      backgroundImage: `
        linear-gradient(to right, color-mix(in srgb, ${colors.primary} 12%, transparent) 1px, transparent 1px),
        linear-gradient(to bottom, color-mix(in srgb, ${colors.primary} 12%, transparent) 1px, transparent 1px)
      `,
      backgroundSize: '28px 28px',
      maskImage: 'linear-gradient(to right, black 0%, black 55%, transparent 100%)',
    }),
    [colors.primary],
  )

  return (
    <Box
      bg={{ base: 'bg.inverted', _dark: 'bg.emphasized' }}
      borderColor={{ base: 'whiteAlpha.100', _dark: 'whiteAlpha.50' }}
      borderRadius="xl"
      borderWidth="1px"
      colorPalette={colorPalette}
      overflow="hidden"
      position="relative"
      w="full"
    >
      <Box
        aria-hidden
        bg="colorPalette.solid"
        h="3px"
        left={0}
        pointerEvents="none"
        position="absolute"
        right={0}
        top={0}
        zIndex={2}
      />
      <Box
        aria-hidden
        css={gridStyle}
        inset={0}
        opacity={0.75}
        pointerEvents="none"
        position="absolute"
        zIndex={0}
      />
      <Box
        aria-hidden
        bg={`linear-gradient(135deg, color-mix(in srgb, ${colors.primary} 35%, transparent) 0%, transparent 55%)`}
        inset={0}
        pointerEvents="none"
        position="absolute"
        zIndex={0}
      />

      <Flex
        align={{ base: 'stretch', md: 'center' }}
        direction={{ base: 'column', md: 'row' }}
        gap={{ base: 5, md: 8 }}
        justify="space-between"
        minH={{ md: '200px' }}
        position="relative"
        px={{ base: 5, md: 8 }}
        py={{ base: 6, md: 7 }}
        zIndex={1}
      >
        <Stack
          flex={1}
          gap={2}
          minW={0}
        >
          <Text
            color={{ base: 'whiteAlpha.700', _dark: 'fg.muted' }}
            fontSize="xs"
            fontWeight="semibold"
            letterSpacing="0.08em"
          >
            {eyebrow}
          </Text>
          <Heading
            as="h2"
            color={{ base: 'fg.inverted', _dark: 'fg' }}
            fontSize={{ base: '2xl', md: '3xl' }}
            fontWeight="bold"
            letterSpacing="-0.02em"
            lineHeight="1.15"
            maxW="22ch"
          >
            {title}
          </Heading>
          <Text
            color={{ base: 'whiteAlpha.800', _dark: 'fg.muted' }}
            fontSize={{ base: 'sm', md: 'md' }}
            lineHeight="1.45"
            maxW="52ch"
          >
            {subtitle}
          </Text>
        </Stack>

        {aside ? (
          <Stack
            bg="whiteAlpha.100"
            borderColor="whiteAlpha.200"
            borderRadius="lg"
            borderWidth="1px"
            flexShrink={0}
            gap={1}
            maxW={{ md: '260px' }}
            px={5}
            py={4}
          >
            <Text
              color={{ base: 'whiteAlpha.700', _dark: 'fg.muted' }}
              fontSize="xs"
              fontWeight="semibold"
              letterSpacing="0.06em"
              textTransform="uppercase"
            >
              {aside.label}
            </Text>
            <Text
              color={{ base: 'fg.inverted', _dark: 'fg' }}
              fontSize={{ base: 'xl', md: '2xl' }}
              fontWeight="bold"
              lineClamp={2}
              lineHeight="1.2"
            >
              {aside.value}
            </Text>
            <Text
              color={{ base: 'whiteAlpha.800', _dark: 'fg.muted' }}
              fontSize="sm"
            >
              {aside.caption}
            </Text>
          </Stack>
        ) : null}
      </Flex>
    </Box>
  )
}

export const HomeHero = memo(HomeHeroBase)
