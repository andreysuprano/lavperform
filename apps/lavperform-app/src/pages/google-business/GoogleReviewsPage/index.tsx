import {
  Avatar,
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  Stack,
  Text,
  Textarea,
} from '@chakra-ui/react'
import { useEffect, useState } from 'react'
import { LuStar } from 'react-icons/lu'

import { AppContentLayout } from '@/components'
import { useAuth } from '@/context/AuthContext'
import {
  useDeleteGoogleReply,
  useGoogleMeuNegocioStatus,
  useGoogleReviews,
  useReplyGoogleReview,
} from '@/hooks/queries/useGoogleMeuNegocio'

import { GoogleAreaGate, googleErrorMessage } from '../googleArea'
import { GooglePageShell } from '../GooglePageShell'
import { starCount } from '../parseGoogleProfileReport'

function ReviewStars({ rating }: { rating: string | null }) {
  const count = starCount(rating)
  return (
    <HStack
      aria-label={`${count} estrelas`}
      gap={0.5}
    >
      {Array.from({ length: 5 }).map((_, index) => (
        <Icon
          color={index < count ? '#F5B400' : 'fg.muted'}
          key={index}
        >
          <LuStar fill={index < count ? '#F5B400' : 'none'} />
        </Icon>
      ))}
    </HStack>
  )
}

export function GoogleReviewsPage() {
  const { selectedCompany } = useAuth()
  const companyId = selectedCompany?.id ?? ''
  const status = useGoogleMeuNegocioStatus(companyId)
  const ready = Boolean(
    status.data?.connected && status.data.selection.locationId
  )
  const reviews = useGoogleReviews(companyId, ready)
  const reply = useReplyGoogleReview(companyId)
  const removeReply = useDeleteGoogleReply(companyId)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [error, setError] = useState('')

  useEffect(() => {
    setDrafts({})
    setError('')
  }, [companyId])

  const gate = GoogleAreaGate({
    isError: status.isError,
    isLoading: status.isLoading,
    needLocation: true,
    status: status.data,
  })

  async function sendReply(reviewId: string) {
    setError('')
    try {
      await reply.mutateAsync({
        reviewId,
        comment: drafts[reviewId] ?? '',
      })
    } catch (err) {
      setError(googleErrorMessage(err, 'Google recusou a resposta'))
    }
  }

  return (
    <AppContentLayout
      icon={<LuStar />}
      title="Avaliações"
    >
      <GooglePageShell>
        {gate ?? (
          <Stack gap={4}>
            {error ? <Text color="red.600">{error}</Text> : null}
            {(reviews.data?.reviews ?? []).map((review) => {
              const name = review.reviewerName || 'Cliente'
              return (
                <Box
                  bg="bg.panel"
                  borderColor="border"
                  borderRadius="xl"
                  borderWidth="1px"
                  key={review.reviewId}
                  p={4}
                >
                  <Flex
                    align="center"
                    gap={3}
                  >
                    <Avatar.Root size="md">
                      <Avatar.Fallback name={name} />
                      {review.reviewerPhotoUrl ? (
                        <Avatar.Image src={review.reviewerPhotoUrl} />
                      ) : null}
                    </Avatar.Root>
                    <Box flex={1}>
                      <Text fontWeight="semibold">{name}</Text>
                      <ReviewStars rating={review.starRating} />
                    </Box>
                  </Flex>
                  <Text mt={3}>{review.comment || 'Sem comentário'}</Text>
                  {review.replyComment ? (
                    <Text
                      color="fg.muted"
                      mt={2}
                    >
                      Resposta: {review.replyComment}
                    </Text>
                  ) : null}
                  <Textarea
                    mt={3}
                    onChange={(event) =>
                      setDrafts((current) => ({
                        ...current,
                        [review.reviewId]: event.target.value,
                      }))
                    }
                    placeholder="Escreva uma resposta"
                    value={
                      drafts[review.reviewId] ?? review.replyComment ?? ''
                    }
                  />
                  <Flex
                    gap={2}
                    mt={3}
                  >
                    <Button
                      bg="#093A58"
                      color="white"
                      loading={reply.isPending}
                      onClick={() => {
                        void sendReply(review.reviewId)
                      }}
                    >
                      Responder
                    </Button>
                    {review.replyComment ? (
                      <Button
                        onClick={() => {
                          void removeReply.mutateAsync(review.reviewId)
                        }}
                        variant="outline"
                      >
                        Apagar resposta
                      </Button>
                    ) : null}
                  </Flex>
                </Box>
              )
            })}
          </Stack>
        )}
      </GooglePageShell>
    </AppContentLayout>
  )
}
