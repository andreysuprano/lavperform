import { Box, Button, Flex, NativeSelect, SimpleGrid, Text } from '@chakra-ui/react'

import { DEFAULT_REVIEW_FILTERS, isDefaultView, type ReviewFilters } from './reviewFilters'

const FIELDS: Array<{
  key: keyof ReviewFilters
  label: string
  options: Array<[string, string]>
}> = [
  {
    key: 'stars',
    label: 'Estrelas',
    options: [
      ['all', 'Todas'],
      ['5', '5 estrelas'],
      ['4', '4 estrelas'],
      ['3', '3 estrelas'],
      ['2', '2 estrelas'],
      ['1', '1 estrela'],
    ],
  },
  {
    key: 'reply',
    label: 'Resposta',
    options: [
      ['all', 'Todas'],
      ['answered', 'Respondidas'],
      ['unanswered', 'Não respondidas'],
      ['needs-human', 'Precisam de você'],
    ],
  },
  {
    key: 'sort',
    label: 'Ordenar por',
    options: [
      ['newest', 'Mais recentes'],
      ['oldest', 'Mais antigas'],
      ['stars-desc', 'Mais estrelas primeiro'],
      ['stars-asc', 'Menos estrelas primeiro'],
    ],
  },
]

export function ReviewFiltersBar({
  filters,
  onChange,
  pending = 0,
  shown,
  total,
}: {
  filters: ReviewFilters
  onChange: (filters: ReviewFilters) => void
  /** Avaliações que precisam de resposta humana. */
  pending?: number
  shown: number
  total: number
}) {
  return (
    <Box
      bg="bg.panel"
      borderColor="border"
      borderRadius="xl"
      borderWidth="1px"
      p={4}
    >
      <SimpleGrid
        columns={{ base: 2, md: 3 }}
        gap={3}
      >
        {FIELDS.map((field) => (
          <Box
            gridColumn={field.key === 'sort' ? { base: 'span 2', md: 'auto' } : undefined}
            key={field.key}
          >
            <Text
              asChild
              color="fg.muted"
              display="block"
              fontSize="sm"
              mb={1}
            >
              <label htmlFor={`review-filter-${field.key}`}>{field.label}</label>
            </Text>
            <NativeSelect.Root size="sm">
              <NativeSelect.Field
                id={`review-filter-${field.key}`}
                onChange={(event) =>
                  onChange({ ...filters, [field.key]: event.target.value })
                }
                value={filters[field.key]}
              >
                {field.options.map(([value, label]) => (
                  <option
                    key={value}
                    value={value}
                  >
                    {label}
                  </option>
                ))}
              </NativeSelect.Field>
              <NativeSelect.Indicator />
            </NativeSelect.Root>
          </Box>
        ))}
      </SimpleGrid>
      <Flex
        align="center"
        gap={2}
        justify="space-between"
        minH={8}
        mt={2}
        wrap="wrap"
      >
        <Text
          color="fg.muted"
          fontSize="sm"
        >
          {shown === total
            ? `${total} ${total === 1 ? 'avaliação' : 'avaliações'}`
            : `${shown} de ${total} avaliações`}
        </Text>
        {isDefaultView(filters) ? (
          pending > 0 ? (
            <Button
              colorPalette="orange"
              onClick={() =>
                onChange({ ...filters, reply: 'needs-human' })
              }
              size="xs"
              variant="subtle"
            >
              {pending === 1
                ? '1 precisa da sua resposta'
                : `${pending} precisam da sua resposta`}
            </Button>
          ) : null
        ) : (
          <Button
            onClick={() => onChange(DEFAULT_REVIEW_FILTERS)}
            size="xs"
            variant="ghost"
          >
            Limpar filtros
          </Button>
        )}
      </Flex>
    </Box>
  )
}
