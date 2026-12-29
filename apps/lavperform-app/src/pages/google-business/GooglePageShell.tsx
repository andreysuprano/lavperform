import { Box } from '@chakra-ui/react'
import type { ReactNode } from 'react'

export function GooglePageShell({
  children,
  wide = false,
}: {
  children: ReactNode
  wide?: boolean
}) {
  return (
    <Box
      data-testid="google-page"
      maxW={wide ? '1100px' : '720px'}
      w="full"
    >
      {children}
    </Box>
  )
}
