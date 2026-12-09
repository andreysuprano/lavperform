import {
  Box,
  Button,
  ButtonGroup,
  HStack,
  IconButton,
  Input,
  Stack,
  Text,
} from '@chakra-ui/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiCloseLine,
  RiSearchLine,
  RiUpload2Line,
} from 'react-icons/ri'

import { BLOCKED_PHONES_ACCEPT, readPhoneCells } from '../blocked-phones-file'
import {
  BLOCKED_PHONES_PAGE_SIZE,
  formatPhone,
  isSamePhone,
  maskBrPhone,
  MAX_BLOCKED_PHONES,
  mergeBlockedPhones,
  normalizePhoneList,
  searchBlockedPhones,
} from '../phone-list'

type Feedback = { tone: 'success' | 'error'; text: string }

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`

function importSummary(added: number, duplicates: number, invalid: string[]): string {
  const parts = [plural(added, 'número adicionado', 'números adicionados')]
  if (duplicates > 0) {
    parts.push(plural(duplicates, 'já estava na lista', 'já estavam na lista'))
  }
  if (invalid.length > 0) {
    const sample = invalid.slice(0, 3).join(', ')
    const more = invalid.length > 3 ? '…' : ''
    parts.push(
      `${plural(invalid.length, 'inválido ignorado', 'inválidos ignorados')} (${sample}${more})`,
    )
  }
  return `${parts.join(' · ')}. Clique em Salvar filtros para aplicar.`
}

interface BlockedPhonesInputProps {
  values: string[]
  onChange: (values: string[]) => void
  /** id do rótulo visível que nomeia o campo de telefone. */
  labelledBy?: string
}

/**
 * Lista de telefones bloqueados: campo com máscara (Enter adiciona), importação de
 * .csv/.xlsx, busca e páginas de 50, do mais recente ao mais antigo.
 */
export function BlockedPhonesInput({ values, onChange, labelledBy }: BlockedPhonesInputProps) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const fileRef = useRef<HTMLInputElement>(null)
  const emitted = useRef<string[] | null>(null)

  /** Toda mudança feita aqui passa por emit, para distinguir de uma lista recarregada de fora. */
  const emit = (next: string[]) => {
    emitted.current = next
    onChange(next)
  }

  // Lista trocada de fora (salvou, trocou de agente): o resumo e o erro anteriores não valem mais.
  useEffect(() => {
    if (values === emitted.current) return
    setFeedback(null)
    setError(null)
  }, [values])

  const matches = useMemo(() => searchBlockedPhones(values, query), [values, query])
  const totalPages = Math.max(1, Math.ceil(matches.length / BLOCKED_PHONES_PAGE_SIZE))
  // Remover o único número da última página não deixa a lista numa página vazia.
  const currentPage = Math.min(page, totalPages)
  const visible = matches.slice(
    (currentPage - 1) * BLOCKED_PHONES_PAGE_SIZE,
    currentPage * BLOCKED_PHONES_PAGE_SIZE,
  )

  /** Depois de adicionar, volta ao topo sem busca para o número novo aparecer primeiro. */
  const showNewest = () => {
    setQuery('')
    setPage(1)
  }

  const add = () => {
    if (!text.trim()) return
    const phone = normalizePhoneList([text]).phones[0]
    if (!phone) {
      setError('Informe DDD + número, ex.: (11) 99999-9999.')
      return
    }
    const existing = values.find((value) => isSamePhone(value, phone))
    if (existing) {
      setError(`${formatPhone(existing)} já está na lista.`)
      return
    }
    if (values.length >= MAX_BLOCKED_PHONES) {
      setError(`A lista aceita até ${MAX_BLOCKED_PHONES} números.`)
      return
    }
    emit([...values, phone])
    showNewest()
    setText('')
    setError(null)
    setFeedback(null)
  }

  const importFile = async (file: File) => {
    setError(null)
    let cells: string[]
    try {
      cells = await readPhoneCells(file)
    } catch (err) {
      const message = err instanceof Error && err.message ? err.message : 'Não foi possível ler o arquivo.'
      setFeedback({ tone: 'error', text: message })
      return
    }
    const result = mergeBlockedPhones(values, cells)
    if (result.added.length === 0 && result.duplicates === 0 && result.invalid.length === 0) {
      setFeedback({ tone: 'error', text: 'Nenhum telefone encontrado no arquivo.' })
      return
    }
    const room = Math.max(MAX_BLOCKED_PHONES - values.length, 0)
    if (result.added.length > room) {
      setFeedback({
        tone: 'error',
        text: `O arquivo traria ${result.added.length} números novos, mas a lista aceita até ${MAX_BLOCKED_PHONES} (cabem mais ${room}). Nada foi importado.`,
      })
      return
    }
    if (result.added.length > 0) {
      emit([...values, ...result.added])
      showNewest()
    }
    setFeedback({
      tone: result.added.length > 0 ? 'success' : 'error',
      text: importSummary(result.added.length, result.duplicates, result.invalid),
    })
  }

  return (
    <Stack gap={2} w="full">
      <HStack gap={2}>
        <Input
          aria-labelledby={labelledBy}
          autoComplete="off"
          flex="1"
          inputMode="tel"
          onChange={(event) => {
            setText(maskBrPhone(event.target.value))
            setError(null)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              add()
            }
          }}
          placeholder="(11) 99999-9999"
          type="tel"
          value={text}
        />
        <input
          accept={BLOCKED_PHONES_ACCEPT}
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void importFile(file)
            event.target.value = ''
          }}
          ref={fileRef}
          type="file"
        />
        <Button onClick={() => fileRef.current?.click()} variant="outline">
          <RiUpload2Line />
          Importar arquivo
        </Button>
      </HStack>

      {error && (
        <Text color="fg.error" fontSize="xs" role="alert">
          {error}
        </Text>
      )}
      {feedback && (
        <Text
          color={feedback.tone === 'error' ? 'fg.error' : 'fg.success'}
          fontSize="xs"
          role="status"
        >
          {feedback.text}
        </Text>
      )}

      {values.length > 0 && (
        <Stack gap={2} pt={1}>
          <HStack gap={3}>
            <Box flex="1" position="relative">
              <Box
                color="fg.subtle"
                left={2.5}
                pointerEvents="none"
                position="absolute"
                top="50%"
                transform="translateY(-50%)"
              >
                <RiSearchLine />
              </Box>
              <Input
                aria-label="Buscar telefone na lista de bloqueados"
                autoComplete="off"
                inputMode="tel"
                onChange={(event) => {
                  setQuery(event.target.value)
                  setPage(1)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.preventDefault()
                }}
                pl={8}
                placeholder="Buscar na lista, ex.: 99999-0000"
                type="search"
                value={query}
              />
            </Box>
            <Text aria-live="polite" color="fg.muted" flexShrink={0} fontSize="xs">
              {query.trim()
                ? `${plural(matches.length, 'encontrado', 'encontrados')} de ${values.length}`
                : plural(values.length, 'número', 'números')}
            </Text>
          </HStack>

          {matches.length === 0 ? (
            <Text color="fg.muted" fontSize="xs">
              Nenhum número da lista corresponde a “{query.trim()}”.
            </Text>
          ) : (
            <>
              <Text color="fg.muted" fontSize="xs">
                Mais recentes primeiro.
              </Text>
              <Box
                aria-label="Telefones bloqueados"
                as="ul"
                display="flex"
                flexWrap="wrap"
                gap={1.5}
                listStyleType="none"
              >
                {visible.map((phone) => {
                  const label = formatPhone(phone)
                  return (
                    <HStack
                      as="li"
                      bg="bg.muted"
                      borderRadius="full"
                      borderWidth="1px"
                      fontSize="xs"
                      gap={1}
                      key={phone}
                      pl={2.5}
                      pr={1}
                      py={0.5}
                    >
                      <Text fontFamily="mono">{label}</Text>
                      <IconButton
                        aria-label={`Remover ${label}`}
                        borderRadius="full"
                        onClick={() => {
                          emit(values.filter((value) => value !== phone))
                          setFeedback(null)
                        }}
                        size="2xs"
                        variant="ghost"
                      >
                        <RiCloseLine />
                      </IconButton>
                    </HStack>
                  )
                })}
              </Box>
              <HStack justify="space-between">
                <Text color="fg.muted" fontSize="xs">
                  Página {currentPage} de {totalPages}
                </Text>
                <ButtonGroup attached size="xs" variant="outline">
                  <IconButton
                    aria-label="Página anterior"
                    disabled={currentPage <= 1}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    <RiArrowLeftSLine />
                  </IconButton>
                  <IconButton
                    aria-label="Próxima página"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    <RiArrowRightSLine />
                  </IconButton>
                </ButtonGroup>
              </HStack>
            </>
          )}
        </Stack>
      )}
    </Stack>
  )
}
