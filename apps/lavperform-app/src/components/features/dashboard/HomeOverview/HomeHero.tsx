import {
  Avatar,
  Box,
  Button,
  Flex,
  Heading,
  Stack,
  Text,
} from '@chakra-ui/react'
import { memo, useMemo } from 'react'
import { Link as RouterLink } from 'react-router-dom'

import { useWhiteLabel } from '@/config'

export type HomeHeroAside = { label: string; value: string; caption: string }

type HomeHeroProps = {
  /** Logo da loja; sem imagem, mostra as iniciais do nome. */
  logo: { name: string; src?: string }
  title: string
  subtitle: string
  aside?: HomeHeroAside | null
  action?: { label: string; href: string }
}

function HomeHeroBase({ logo, title, subtitle, aside, action }: HomeHeroProps) {
  const { colorPalette, colors } = useWhiteLabel()

  const gridStyle = useMemo(
    () => ({
      backgroundImage: `
        linear-gradient(to right, color-mix(in srgb, ${colors.primary} 12%, transparent) 1px, transparent 1px),
        linear-gradient(to bottom, color-mix(in srgb, ${colors.primary} 12%, transparent) 1px, transparent 1px)
      `,
      backgroundSize: '28px 28px',
      maskImage:
        'linear-gradient(to right, black 0%, black 55%, transparent 100%)',
    }),
    [colors.primary]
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
        <Flex
          align={{ base: 'flex-start', md: 'center' }}
          direction={{ base: 'column', sm: 'row' }}
          flex={1}
          gap={{ base: 4, md: 6 }}
          minW={0}
        >
          <Avatar.Root
            borderColor="colorPalette.solid"
            borderWidth="3px"
            boxSize={{ base: '72px', md: '120px' }}
            flexShrink={0}
            fontSize={{ base: 'xl', md: '3xl' }}
          >
            {logo.src ? (
              <Avatar.Image
                alt={logo.name}
                src={logo.src}
              />
            ) : null}
            <Avatar.Fallback name={logo.name} />
          </Avatar.Root>

          <Stack
            flex={1}
            gap={2}
            minW={0}
          >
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
            {action ? (
              <Button
                _hover={{ bg: 'gray.200' }}
                alignSelf="flex-start"
                asChild
                bg="white"
                color="gray.900"
                mt={2}
                size="sm"
                variant="solid"
              >
                <RouterLink to={action.href}>{action.label}</RouterLink>
              </Button>
            ) : null}
          </Stack>
        </Flex>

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
