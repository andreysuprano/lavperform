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
import { useEffect, useMemo, useState } from 'react'
import { FcGoogle } from 'react-icons/fc'
import { LuStar } from 'react-icons/lu'

import { AppContentLayout } from '@/components'
import { useAuth } from '@/context/AuthContext'
import {
  useDeleteGoogleReply,
  useGoogleMeuNegocioStatus,
  useGoogleReviewAgent,
  useGoogleReviews,
  useReplyGoogleReview,
  useSaveGoogleReviewAgent,
} from '@/hooks/queries/useGoogleMeuNegocio'
import type { GoogleReview } from '@/services/googleMeuNegocio.service'

import { GoogleAreaGate, googleErrorMessage } from '../googleArea'
import { GooglePageShell } from '../GooglePageShell'
import { starCount } from '../parseGoogleProfileReport'
import {
  DEFAULT_REVIEW_FILTERS,
  filterReviews,
  formatReviewDate,
  isDefaultView,
  reviewDate,
} from './reviewFilters'
import { ReviewFiltersBar } from './ReviewFiltersBar'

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

function ReviewCard({
  drafts,
  onDelete,
  onDraft,
  onReply,
  pending,
  review,
}: {
  drafts: Record<string, string>
  onDelete: (reviewId: string) => void
  onDraft: (reviewId: string, value: string) => void
  onReply: (reviewId: string) => void
  pending: boolean
  review: GoogleReview
}) {
  const name = review.reviewerName || 'Cliente'
  const writtenAt = reviewDate(review)
  const when = formatReviewDate(writtenAt)
  return (
    <Box
      bg="bg.panel"
      borderColor="border"
      borderRadius="xl"
      borderWidth="1px"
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
          <Flex
            align="center"
            columnGap={2}
            wrap="wrap"
          >
            <ReviewStars rating={review.starRating} />
            {when ? (
              <Text
                asChild
                color="fg.muted"
                fontSize="xs"
              >
                <time dateTime={writtenAt ?? undefined}>
                  {`${when.relative} · ${when.date}`}
                </time>
              </Text>
            ) : null}
          </Flex>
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
        onChange={(event) => onDraft(review.reviewId, event.target.value)}
        placeholder="Escreva uma resposta"
        value={drafts[review.reviewId] ?? review.replyComment ?? ''}
      />
      <Flex
        gap={2}
        mt={3}
      >
        <Button
          bg="#093A58"
          color="white"
          loading={pending}
          onClick={() => onReply(review.reviewId)}
        >
          Responder
        </Button>
        {review.replyComment ? (
          <Button
            onClick={() => onDelete(review.reviewId)}
            variant="outline"
          >
            Apagar resposta
          </Button>
        ) : null}
      </Flex>
    </Box>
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
  const agent = useGoogleReviewAgent(companyId, ready)
  const saveAgent = useSaveGoogleReviewAgent(companyId)
  const reply = useReplyGoogleReview(companyId)
  const removeReply = useDeleteGoogleReply(companyId)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [tone, setTone] = useState('')
  const [error, setError] = useState('')
  const [filters, setFilters] = useState(DEFAULT_REVIEW_FILTERS)

  useEffect(() => {
    setDrafts({})
    setError('')
    setFilters(DEFAULT_REVIEW_FILTERS)
  }, [companyId])

  useEffect(() => {
    setTone(agent.data?.tone ?? '')
  }, [agent.data?.tone])

  const gate = GoogleAreaGate({
    isError: status.isError,
    isLoading: status.isLoading,
    needLocation: true,
    status: status.data,
  })

  const total = reviews.data?.reviews.length ?? 0
  const list = useMemo(
    () => filterReviews(reviews.data?.reviews ?? [], filters),
    [reviews.data?.reviews, filters]
  )
  // Com filtro ou outra ordem, a lista fica única para respeitar a escolha.
  const grouped = isDefaultView(filters)
  const pending = grouped ? list.filter((review) => review.needsHuman) : []
  const others = grouped ? list.filter((review) => !review.needsHuman) : list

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

  async function toggleAgent() {
    setError('')
    try {
      await saveAgent.mutateAsync({
        enabled: !agent.data?.enabled,
        tone,
      })
    } catch (err) {
      setError(googleErrorMessage(err, 'Não foi possível salvar o agente'))
    }
  }

  async function saveTone() {
    setError('')
    try {
      await saveAgent.mutateAsync({
        enabled: Boolean(agent.data?.enabled),
        tone,
      })
    } catch (err) {
      setError(googleErrorMessage(err, 'Não foi possível salvar o tom'))
    }
  }

  return (
    <AppContentLayout
      icon={<FcGoogle />}
      title="Avaliações"
    >
      <GooglePageShell>
        {gate ?? (
          <Stack gap={4}>
            {error ? <Text color="red.600">{error}</Text> : null}
            <Box
              bg="bg.panel"
              borderColor="border"
              borderRadius="xl"
              borderWidth="1px"
              p={4}
            >
              <Flex
                align="center"
                gap={3}
                mb={3}
              >
                <Icon boxSize={6}>
                  <FcGoogle />
                </Icon>
                <Box>
                  <Text fontWeight="semibold">
                    Responder avaliações automaticamente
                  </Text>
                  <Text
                    color="fg.muted"
                    fontSize="sm"
                  >
                    A IA responde 4 ou 5 estrelas quando o texto é positivo ou
                    quando não há comentário. O restante fica para você.
                  </Text>
                </Box>
              </Flex>
              <Textarea
                mb={3}
                onChange={(event) => setTone(event.target.value)}
                placeholder="Tom da resposta, por exemplo o nome da loja e o jeito de falar"
                value={tone}
              />
              <Flex
                gap={2}
                wrap="wrap"
              >
                <Button
                  bg="#093A58"
                  color="white"
                  loading={saveAgent.isPending}
                  onClick={() => {
                    void toggleAgent()
                  }}
                >
                  {agent.data?.enabled
                    ? 'Desligar respostas automáticas'
                    : 'Ligar respostas automáticas'}
                </Button>
                <Button
                  loading={saveAgent.isPending}
                  onClick={() => {
                    void saveTone()
                  }}
                  variant="outline"
                >
                  Salvar tom
                </Button>
              </Flex>
            </Box>
            {total > 0 ? (
              <ReviewFiltersBar
                filters={filters}
                onChange={setFilters}
                shown={list.length}
                total={total}
              />
            ) : null}
            {total > 0 && list.length === 0 ? (
              <Text color="fg.muted">
                Nenhuma avaliação encontrada com esses filtros.
              </Text>
            ) : null}
            {pending.length > 0 ? (
              <Stack gap={3}>
                <Text fontWeight="semibold">Precisam da sua resposta</Text>
                {pending.map((review) => (
                  <ReviewCard
                    drafts={drafts}
                    key={review.reviewId}
                    onDelete={(reviewId) => {
                      void removeReply.mutateAsync(reviewId)
                    }}
                    onDraft={(reviewId, value) =>
                      setDrafts((current) => ({
                        ...current,
                        [reviewId]: value,
                      }))
                    }
                    onReply={(reviewId) => {
                      void sendReply(reviewId)
                    }}
                    pending={reply.isPending}
                    review={review}
                  />
                ))}
              </Stack>
            ) : null}
            <Stack gap={3}>
              {others.map((review) => (
                <ReviewCard
                  drafts={drafts}
                  key={review.reviewId}
                  onDelete={(reviewId) => {
                    void removeReply.mutateAsync(reviewId)
                  }}
                  onDraft={(reviewId, value) =>
                    setDrafts((current) => ({
                      ...current,
                      [reviewId]: value,
                    }))
                  }
                  onReply={(reviewId) => {
                    void sendReply(reviewId)
                  }}
                  pending={reply.isPending}
                  review={review}
                />
              ))}
            </Stack>
          </Stack>
        )}
      </GooglePageShell>
    </AppContentLayout>
  )
}
