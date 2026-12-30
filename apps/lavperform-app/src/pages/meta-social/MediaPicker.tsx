import {
  Box,
  Button,
  chakra,
  CloseButton,
  Dialog,
  Flex,
  Icon,
  IconButton,
  Portal,
  SimpleGrid,
  Stack,
  Text,
} from '@chakra-ui/react'
import { type DragEvent, useRef, useState } from 'react'
import { LuCheck, LuChevronLeft, LuImages, LuUpload, LuX } from 'react-icons/lu'

import { LoadingState } from '@/components'
import { useMetaMedia, useUploadMetaMedia } from '@/hooks/queries/useMetaSocial'
import type { MetaMedia } from '@/services/metaSocial.service'

import { ErrorState, MediaThumb, Notice, PrimaryButton } from './components'
import { ACCEPTED_FILES, fileError } from './composer'
import { metaErrorMessage } from './metaArea'
import { isVideo } from './postModel'
import { prepareMedia } from './prepareMedia'

type Props = {
  companyId: string
  value: MetaMedia[]
  onChange: (update: (current: MetaMedia[]) => MetaMedia[]) => void
  max: number
  videoOnly: boolean
  onUploading: (uploading: boolean) => void
}

function addMedia(current: MetaMedia[], item: MetaMedia, max: number) {
  if (current.some((media) => media.id === item.id)) return current
  if (max === 1) return [item]
  return current.length >= max ? current : [...current, item]
}

function Library({
  companyId,
  value,
  onChange,
  max,
  videoOnly,
}: Omit<Props, 'onUploading'>) {
  const [open, setOpen] = useState(false)
  const library = useMetaMedia(companyId, open)
  const items = (library.data ?? []).filter(
    (item) => !videoOnly || isVideo(item)
  )

  return (
    <Dialog.Root
      onOpenChange={(details) => setOpen(details.open)}
      open={open}
      placement="center"
      scrollBehavior="inside"
      size="lg"
    >
      <Dialog.Trigger asChild>
        <Button
          size="sm"
          variant="outline"
        >
          <LuImages />
          Escolher da biblioteca
        </Button>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content mx={3}>
            <Dialog.Header>
              <Dialog.Title>Mídias já enviadas</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              {!library.data ? (
                library.isError ? (
                  <ErrorState
                    error={library.error}
                    onRetry={() => void library.refetch()}
                    title="Não foi possível carregar as mídias"
                  />
                ) : (
                  <LoadingState title="Carregando mídias..." />
                )
              ) : items.length === 0 ? (
                <Text
                  color="fg.muted"
                  py={6}
                  textAlign="center"
                >
                  {videoOnly
                    ? 'Nenhum vídeo enviado ainda.'
                    : 'Nenhuma mídia enviada ainda.'}
                </Text>
              ) : (
                <SimpleGrid
                  columns={{ base: 3, md: 4 }}
                  gap={2}
                >
                  {items.map((item) => {
                    const index = value.findIndex(
                      (media) => media.id === item.id
                    )
                    const selected = index >= 0
                    return (
                      <chakra.button
                        aria-label={item.originalName}
                        aria-pressed={selected}
                        aspectRatio={1}
                        borderRadius="lg"
                        cursor="pointer"
                        key={item.id}
                        onClick={() =>
                          onChange((current) =>
                            selected
                              ? current.filter((media) => media.id !== item.id)
                              : addMedia(current, item, max)
                          )
                        }
                        overflow="hidden"
                        position="relative"
                        title={item.originalName}
                        type="button"
                      >
                        <MediaThumb
                          media={item}
                          size="100%"
                        />
                        {selected ? (
                          <Box
                            borderColor="blue.500"
                            borderRadius="lg"
                            borderWidth="3px"
                            inset={0}
                            position="absolute"
                          />
                        ) : null}
                        {selected ? (
                          <Flex
                            align="center"
                            bg="blue.500"
                            borderRadius="full"
                            boxSize={6}
                            color="white"
                            fontSize="xs"
                            fontWeight="bold"
                            justify="center"
                            position="absolute"
                            right={1.5}
                            top={1.5}
                          >
                            {max === 1 ? <LuCheck /> : index + 1}
                          </Flex>
                        ) : null}
                      </chakra.button>
                    )
                  })}
                </SimpleGrid>
              )}
            </Dialog.Body>
            <Dialog.Footer>
              <Text
                color="fg.muted"
                fontSize="sm"
                mr="auto"
              >
                {value.length} de {max}
              </Text>
              <Dialog.ActionTrigger asChild>
                <PrimaryButton>Concluir</PrimaryButton>
              </Dialog.ActionTrigger>
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}

export function MediaPicker({
  companyId,
  value,
  onChange,
  max,
  videoOnly,
  onUploading,
}: Props) {
  const input = useRef<HTMLInputElement>(null)
  const upload = useUploadMetaMedia(companyId)
  const [progress, setProgress] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [dragging, setDragging] = useState(false)

  async function send(list: FileList | null) {
    const files = Array.from(list ?? [])
    if (files.length === 0 || progress) return
    const room = max === 1 ? 1 : max - value.length
    const problems: string[] = []
    if (files.length > room) {
      problems.push(
        max === 1
          ? 'Este formato aceita um arquivo só.'
          : `Escolha até ${max} mídias por post.`
      )
    }
    const batch = files.slice(0, Math.max(room, 0))
    setErrors([])
    onUploading(true)
    for (const [index, file] of batch.entries()) {
      const invalid =
        fileError(file) ??
        (videoOnly && !isVideo({ mimeType: file.type })
          ? 'Este formato aceita só vídeo.'
          : null)
      if (invalid) {
        problems.push(`${file.name}: ${invalid}`)
        continue
      }
      setProgress(
        batch.length > 1
          ? `Enviando ${index + 1} de ${batch.length}...`
          : 'Enviando...'
      )
      try {
        const media = await upload.mutateAsync(await prepareMedia(file))
        onChange((current) => addMedia(current, media, max))
      } catch (err) {
        problems.push(
          `${file.name}: ${metaErrorMessage(err, 'Não foi possível enviar.')}`
        )
      }
    }
    setProgress('')
    setErrors(problems)
    onUploading(false)
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    void send(event.dataTransfer.files)
  }

  const moveLeft = (index: number) =>
    onChange((current) => {
      const next = [...current]
      ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
      return next
    })

  return (
    <Stack gap={3}>
      {value.length > 0 ? (
        <Flex
          gap={3}
          wrap="wrap"
        >
          {value.map((item, index) => (
            <Box
              key={item.id}
              position="relative"
            >
              <MediaThumb
                media={item}
                size="96px"
              />
              <IconButton
                aria-label={`Remover ${item.originalName}`}
                bg="blackAlpha.800"
                borderRadius="full"
                color="white"
                onClick={() =>
                  onChange((current) =>
                    current.filter((media) => media.id !== item.id)
                  )
                }
                position="absolute"
                right={1}
                size="2xs"
                top={1}
              >
                <LuX />
              </IconButton>
              {index > 0 ? (
                <IconButton
                  aria-label={`Mover ${item.originalName} para a esquerda`}
                  bg="blackAlpha.800"
                  borderRadius="full"
                  bottom={1}
                  color="white"
                  left={1}
                  onClick={() => moveLeft(index)}
                  position="absolute"
                  size="2xs"
                >
                  <LuChevronLeft />
                </IconButton>
              ) : null}
            </Box>
          ))}
        </Flex>
      ) : null}
      <Stack
        align="center"
        bg={dragging ? 'blue.subtle' : 'bg.subtle'}
        borderColor={dragging ? 'blue.500' : 'border.emphasized'}
        borderRadius="lg"
        borderStyle="dashed"
        borderWidth="1px"
        gap={3}
        onDragLeave={() => setDragging(false)}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDrop={onDrop}
        p={5}
        textAlign="center"
      >
        <Icon
          boxSize={6}
          color="fg.muted"
        >
          <LuUpload />
        </Icon>
        <Text
          color="fg.muted"
          fontSize="sm"
        >
          {videoOnly
            ? 'Vídeo MP4 ou MOV de até 100 MB.'
            : 'Imagens JPG, PNG ou WebP e vídeos MP4 ou MOV de até 100 MB.'}
        </Text>
        <input
          accept={ACCEPTED_FILES.filter(
            (type) => !videoOnly || type.startsWith('video/')
          ).join(',')}
          aria-label="Enviar mídias"
          hidden
          multiple={max > 1}
          onChange={(event) => {
            void send(event.target.files)
            event.target.value = ''
          }}
          ref={input}
          type="file"
        />
        <Flex
          gap={2}
          justify="center"
          wrap="wrap"
        >
          <Button
            loading={Boolean(progress)}
            loadingText={progress}
            onClick={() => input.current?.click()}
            size="sm"
            variant="outline"
          >
            <LuUpload />
            {max === 1 && value.length > 0
              ? 'Trocar arquivo'
              : 'Enviar arquivo'}
          </Button>
          <Library
            companyId={companyId}
            max={max}
            onChange={onChange}
            value={value}
            videoOnly={videoOnly}
          />
        </Flex>
      </Stack>
      {errors.length > 0 ? (
        <Notice tone="error">
          {errors.map((error) => (
            <Text key={error}>{error}</Text>
          ))}
        </Notice>
      ) : null}
    </Stack>
  )
}
