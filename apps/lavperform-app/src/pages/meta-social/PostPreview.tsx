import { Box, Button, Flex, Icon, Stack, Text } from '@chakra-ui/react'
import { useState } from 'react'
import {
  LuHeart,
  LuImage,
  LuLink,
  LuMessageCircle,
  LuSend,
} from 'react-icons/lu'

import type { MetaPage, MetaPlatform } from '@/services/metaSocial.service'

import { MediaView, PageAvatar, PlatformIcon } from './components'
import { acceptsLink, type ComposerState, postTypeFor } from './composer'
import { PLATFORM_LABELS, typeLabel } from './postModel'

export function accountFor(page: MetaPage, platform: MetaPlatform) {
  const instagram = page.instagramAccount
  if (platform === 'INSTAGRAM' && instagram) {
    return {
      name: instagram.username || instagram.name || page.name,
      handle: instagram.username
        ? `@${instagram.username}`
        : instagram.name || page.name,
      picture: instagram.pictureUrl || page.pictureUrl,
    }
  }
  return { name: page.name, handle: page.name, picture: page.pictureUrl }
}

function Placeholder({ tall }: { tall: boolean }) {
  return (
    <Flex
      align="center"
      aspectRatio={tall ? 9 / 16 : 1}
      bg={tall ? 'transparent' : 'bg.muted'}
      color={tall ? 'whiteAlpha.700' : 'fg.muted'}
      direction="column"
      fontSize="sm"
      gap={2}
      justify="center"
      w="full"
    >
      <Icon boxSize={8}>
        <LuImage />
      </Icon>
      Sua mídia aparece aqui
    </Flex>
  )
}

export function PostPreview({
  state,
  page,
}: {
  state: ComposerState
  page: MetaPage
}) {
  const [chosen, setChosen] = useState<MetaPlatform>('INSTAGRAM')
  const [slide, setSlide] = useState(0)
  const platform = state.platforms.includes(chosen)
    ? chosen
    : state.platforms[0]

  if (!platform) {
    return (
      <Text
        color="fg.muted"
        fontSize="sm"
      >
        Escolha uma rede para ver a prévia.
      </Text>
    )
  }

  const account = accountFor(page, platform)
  const type = postTypeFor(platform, state.format, state.media)
  const index = Math.min(slide, Math.max(state.media.length - 1, 0))
  const media = state.media[index]
  const message = state.message.trim()
  const vertical = state.format !== 'feed'
  const link =
    acceptsLink(state) && platform === 'FACEBOOK' ? state.link.trim() : ''

  const header = (
    <Flex
      align="center"
      gap={2}
      p={3}
    >
      <PageAvatar
        name={account.name}
        size="sm"
        src={account.picture}
      />
      <Text
        flex={1}
        fontSize="sm"
        fontWeight="semibold"
        truncate
      >
        {account.name}
      </Text>
      <PlatformIcon platform={platform} />
    </Flex>
  )

  const caption = message ? (
    <Text
      fontSize="sm"
      lineClamp={6}
      overflowWrap="anywhere"
      px={3}
      py={2}
      whiteSpace="pre-wrap"
    >
      {message}
    </Text>
  ) : null

  return (
    <Stack gap={3}>
      <Flex
        align="center"
        gap={2}
        justify="space-between"
        wrap="wrap"
      >
        <Box>
          <Text fontWeight="semibold">Prévia</Text>
          <Text
            color="fg.muted"
            fontSize="xs"
          >
            {PLATFORM_LABELS[platform]} · {typeLabel(type)}
          </Text>
        </Box>
        {state.platforms.length > 1 ? (
          <Flex gap={1}>
            {state.platforms.map((option) => (
              <Button
                aria-label={`Prévia do ${PLATFORM_LABELS[option]}`}
                aria-pressed={option === platform}
                key={option}
                onClick={() => setChosen(option)}
                size="xs"
                variant={option === platform ? 'subtle' : 'ghost'}
              >
                <PlatformIcon platform={option} />
              </Button>
            ))}
          </Flex>
        ) : null}
      </Flex>

      {vertical ? (
        <Box
          bg="gray.900"
          borderRadius="2xl"
          color="white"
          maxW="280px"
          mx="auto"
          overflow="hidden"
          position="relative"
          w="full"
        >
          <Box
            bgGradient="to-b"
            gradientFrom="blackAlpha.700"
            gradientTo="transparent"
            insetX={0}
            position="absolute"
            top={0}
            zIndex={1}
          >
            {header}
          </Box>
          <Flex
            align="center"
            aspectRatio={9 / 16}
            bg="black"
          >
            {media ? (
              <MediaView
                controls={false}
                maxH="100%"
                media={media}
              />
            ) : (
              <Placeholder tall />
            )}
          </Flex>
          {state.format === 'reel' && message ? (
            <Box
              bgGradient="to-t"
              bottom={0}
              gradientFrom="blackAlpha.800"
              gradientTo="transparent"
              insetX={0}
              position="absolute"
              pt={6}
            >
              {caption}
            </Box>
          ) : null}
        </Box>
      ) : (
        <Box
          bg="bg.panel"
          borderColor="border"
          borderRadius="xl"
          borderWidth="1px"
          overflow="hidden"
        >
          {header}
          {platform === 'FACEBOOK' ? caption : null}
          {media ? (
            <Box position="relative">
              <MediaView
                controls={false}
                maxH="420px"
                media={media}
              />
              {state.media.length > 1 ? (
                <Flex
                  bg="blackAlpha.600"
                  borderRadius="full"
                  bottom={2}
                  gap={1.5}
                  left="50%"
                  p={1.5}
                  position="absolute"
                  transform="translateX(-50%)"
                >
                  {state.media.map((item, position) => (
                    <Button
                      aria-label={`Ver mídia ${position + 1}`}
                      bg={position === index ? 'white' : 'whiteAlpha.600'}
                      borderRadius="full"
                      boxSize={2.5}
                      key={item.id}
                      minW={0}
                      onClick={() => setSlide(position)}
                      p={0}
                    />
                  ))}
                </Flex>
              ) : null}
            </Box>
          ) : platform === 'INSTAGRAM' || (!message && !link) ? (
            <Placeholder tall={false} />
          ) : null}
          {link ? (
            <Flex
              align="center"
              bg="bg.muted"
              fontSize="sm"
              gap={2}
              p={3}
            >
              <Icon flexShrink={0}>
                <LuLink />
              </Icon>
              <Text truncate>{link}</Text>
            </Flex>
          ) : null}
          <Flex
            aria-hidden
            color="fg.muted"
            gap={3}
            px={3}
            py={2.5}
          >
            <LuHeart size={18} />
            <LuMessageCircle size={18} />
            <LuSend size={18} />
          </Flex>
          {platform === 'INSTAGRAM' ? caption : null}
        </Box>
      )}
      <Text
        color="fg.muted"
        fontSize="xs"
        textAlign="center"
      >
        A aparência final pode variar um pouco na rede social.
      </Text>
    </Stack>
  )
}
