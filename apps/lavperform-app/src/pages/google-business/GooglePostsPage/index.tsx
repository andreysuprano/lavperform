import {
  Box,
  Button,
  Field,
  Input,
  NativeSelect,
  Stack,
  Text,
  Textarea,
} from '@chakra-ui/react'
import { useEffect, useState, type FormEvent } from 'react'
import { LuMegaphone } from 'react-icons/lu'

import { AppContentLayout } from '@/components'
import { useAuth } from '@/context/AuthContext'
import {
  useCreateGooglePost,
  useDeleteGooglePost,
  useGoogleMeuNegocioStatus,
  useGooglePosts,
} from '@/hooks/queries/useGoogleMeuNegocio'
import type { GoogleCreatePostBody } from '@/services/googleMeuNegocio.service'

import { GoogleAreaGate, googleErrorMessage } from '../googleArea'
import { GooglePageShell } from '../GooglePageShell'

function dateParts(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return { year, month, day }
}

export function GooglePostsPage() {
  const { selectedCompany } = useAuth()
  const companyId = selectedCompany?.id ?? ''
  const status = useGoogleMeuNegocioStatus(companyId)
  const ready = Boolean(
    status.data?.connected && status.data.selection.locationId
  )
  const posts = useGooglePosts(companyId, ready)
  const createPost = useCreateGooglePost(companyId)
  const removePost = useDeleteGooglePost(companyId)
  const [topicType, setTopicType] =
    useState<GoogleCreatePostBody['topicType']>('STANDARD')
  const [summary, setSummary] = useState('')
  const [scheduledTime, setScheduledTime] = useState('')
  const [eventTitle, setEventTitle] = useState('')
  const [eventStart, setEventStart] = useState('')
  const [eventEnd, setEventEnd] = useState('')
  const [couponCode, setCouponCode] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    setTopicType('STANDARD')
    setSummary('')
    setScheduledTime('')
    setEventTitle('')
    setEventStart('')
    setEventEnd('')
    setCouponCode('')
    setError('')
  }, [companyId])

  const gate = GoogleAreaGate({
    isError: status.isError,
    isLoading: status.isLoading,
    needLocation: true,
    status: status.data,
  })

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    const body: GoogleCreatePostBody = {
      topicType,
      summary,
      languageCode: 'pt-BR',
    }
    if (scheduledTime) {
      body.scheduledTime = new Date(scheduledTime).toISOString()
    }
    if (topicType === 'EVENT') {
      body.event = {
        title: eventTitle,
        schedule: {
          startDate: dateParts(eventStart),
          endDate: dateParts(eventEnd),
        },
      }
    }
    if (topicType === 'OFFER' && couponCode) {
      body.offer = { couponCode }
    }
    try {
      await createPost.mutateAsync(body)
      setSummary('')
      setScheduledTime('')
    } catch (err) {
      setError(googleErrorMessage(err, 'Falha ao criar post'))
    }
  }

  return (
    <AppContentLayout
      icon={<LuMegaphone />}
      title="Posts"
    >
      <GooglePageShell>
      {gate ?? (
        <Stack gap={4}>
          {error ? <Text color="red.600">{error}</Text> : null}
          <Stack
            as="form"
            bg="bg.panel"
            borderColor="border"
            borderRadius="xl"
            borderWidth="1px"
            gap={3}
            onSubmit={onSubmit}
            p={4}
          >
            <Field.Root>
              <Field.Label htmlFor="google-post-type">Tipo</Field.Label>
              <NativeSelect.Root>
                <NativeSelect.Field
                  id="google-post-type"
                  onChange={(event) =>
                    setTopicType(
                      event.target.value as GoogleCreatePostBody['topicType']
                    )
                  }
                  value={topicType}
                >
                  <option value="STANDARD">Padrão</option>
                  <option value="EVENT">Evento</option>
                  <option value="OFFER">Oferta</option>
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Field.Root>
            <Field.Root>
              <Field.Label htmlFor="google-post-text">Texto</Field.Label>
              <Textarea
                id="google-post-text"
                onChange={(event) => setSummary(event.target.value)}
                required
                value={summary}
              />
            </Field.Root>
            {topicType === 'EVENT' ? (
              <>
                <Field.Root>
                  <Field.Label htmlFor="google-post-event-title">
                    Título do evento
                  </Field.Label>
                  <Input
                    id="google-post-event-title"
                    onChange={(event) => setEventTitle(event.target.value)}
                    value={eventTitle}
                  />
                </Field.Root>
                <Field.Root>
                  <Field.Label htmlFor="google-post-event-start">
                    Início do evento
                  </Field.Label>
                  <Input
                    id="google-post-event-start"
                    onChange={(event) => setEventStart(event.target.value)}
                    type="date"
                    value={eventStart}
                  />
                </Field.Root>
                <Field.Root>
                  <Field.Label htmlFor="google-post-event-end">
                    Fim do evento
                  </Field.Label>
                  <Input
                    id="google-post-event-end"
                    onChange={(event) => setEventEnd(event.target.value)}
                    type="date"
                    value={eventEnd}
                  />
                </Field.Root>
              </>
            ) : null}
            {topicType === 'OFFER' ? (
              <Field.Root>
                <Field.Label htmlFor="google-post-coupon">
                  Código do cupom
                </Field.Label>
                <Input
                  id="google-post-coupon"
                  onChange={(event) => setCouponCode(event.target.value)}
                  value={couponCode}
                />
              </Field.Root>
            ) : null}
            <Field.Root>
              <Field.Label htmlFor="google-post-schedule">Agendar</Field.Label>
              <Input
                id="google-post-schedule"
                onChange={(event) => setScheduledTime(event.target.value)}
                type="datetime-local"
                value={scheduledTime}
              />
            </Field.Root>
            <Button
              alignSelf="flex-start"
              bg="#093A58"
              color="white"
              loading={createPost.isPending}
              type="submit"
            >
              Publicar ou agendar
            </Button>
          </Stack>
          {(posts.data ?? []).map((post) => (
            <Box
              bg="bg.panel"
              borderColor="border"
              borderRadius="xl"
              borderWidth="1px"
              key={post.id}
              p={4}
            >
              <Text fontWeight="semibold">
                {post.topicType} · {post.state}
              </Text>
              <Text mt={2}>{post.summary}</Text>
              {post.scheduledTime ? (
                <Text
                  color="fg.muted"
                  mt={2}
                >
                  Agendado para{' '}
                  {new Date(post.scheduledTime).toLocaleString('pt-BR')}
                </Text>
              ) : null}
              <Button
                mt={3}
                onClick={() => {
                  void removePost.mutateAsync(post.googlePostId || post.id)
                }}
                variant="outline"
              >
                Excluir
              </Button>
            </Box>
          ))}
        </Stack>
      )}
      </GooglePageShell>
    </AppContentLayout>
  )
}
