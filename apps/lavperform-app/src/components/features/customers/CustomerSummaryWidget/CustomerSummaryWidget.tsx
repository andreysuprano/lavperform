import { Badge, Grid, type GridProps, Text } from '@chakra-ui/react'
import { memo } from 'react'

import { shellDark } from '@/components/layout/AppLayout/shellPalette'
import { useShellMode } from '@/components/layout/AppLayout/useShellMode'
import { useColorModeValue } from '@/components/ui/color-mode'
import { useWhiteLabel } from '@/config'
import { useCustomerSummary } from '@/context/CustomerSummaryContext'

interface Props {
  selectedSegmentations?: string[]
  onSegmentationToggle?: (segmentation: string) => void
  /** Colunas da grade; o padrão segue a largura da tela. */
  templateColumns?: GridProps['templateColumns']
}

const DEFAULT_COLUMNS: GridProps['templateColumns'] = {
  base: 'repeat(2, 1fr)',
  sm: 'repeat(2, 1fr)',
  md: 'repeat(3, 1fr)',
  lg: 'repeat(4, 1fr)',
  xl: 'repeat(6, 1fr)',
  '2xl': 'repeat(8, 1fr)',
}

const CustomerSummaryWidgetComponent = ({
  selectedSegmentations,
  onSegmentationToggle,
  templateColumns = DEFAULT_COLUMNS,
}: Props) => {
  const { colors } = useWhiteLabel()
  const { customersSummary } = useCustomerSummary()
  const phone = useShellMode() === 'phone'
  const phoneCard = useColorModeValue('white', shellDark.card)

  if (customersSummary.length === 0) {
    return null
  }

  return (
    <Grid
      gap={2}
      templateColumns={templateColumns}
    >
      {customersSummary.map((card, idx) => {
        const isSelected =
          selectedSegmentations?.includes(card.segmentation) ?? false
        // Um segmento selecionado continua clicável mesmo zerado, para poder sair do filtro.
        const canToggle = Boolean(
          onSegmentationToggle && (card.count || isSelected)
        )
        return (
          <Badge
            _hover={
              canToggle
                ? {
                    borderColor: colors.primary,
                    bg: 'bg.subtle',
                  }
                : undefined
            }
            as="div"
            bg={phone ? phoneCard : card.count ? 'bg.panel' : 'bg.muted'}
            borderColor={isSelected ? colors.primary : 'border'}
            borderWidth="1px"
            colorPalette="gray"
            cursor={onSegmentationToggle ? 'pointer' : 'default'}
            gap={2}
            justifyContent="space-between"
            key={idx}
            minW={0}
            onClick={
              canToggle
                ? () => onSegmentationToggle?.(card.segmentation)
                : undefined
            }
            opacity={card.count ? 1 : 0.55}
            px={3}
            py={2}
            transition="border-color 0.15s ease, background 0.15s ease"
            userSelect="none"
            variant="outline"
            whiteSpace="normal"
          >
            <Text
              as="span"
              color="fg"
              fontSize="xs"
              fontWeight="medium"
              lineHeight="1.3"
              minW={0}
            >
              {card.icon} {card.label}
            </Text>
            <Text
              as="span"
              color="fg"
              flexShrink={0}
              fontSize="sm"
              fontVariantNumeric="tabular-nums"
              fontWeight="bold"
            >
              {card.count}
            </Text>
          </Badge>
        )
      })}
    </Grid>
  )
}

export const CustomerSummaryWidget = memo(CustomerSummaryWidgetComponent)
