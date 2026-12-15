import { Stack } from '@chakra-ui/react'
import { RiDashboardLine } from 'react-icons/ri'

import {
  AppContentLayout,
  DashboardBaseSnapshot,
  DashboardHeroBanner,
  DashboardPlatformShowcase,
} from '@/components'

/**
 * Início como vitrine: base de clientes e recursos da plataforma.
 * Os números do dia ficam em Clientes → Relatórios.
 */
export function Home() {
  return (
    <AppContentLayout
      icon={<RiDashboardLine />}
      title="Início"
    >
      <Stack gap={8}>
        <DashboardHeroBanner />
        <DashboardBaseSnapshot />
        <DashboardPlatformShowcase />
      </Stack>
    </AppContentLayout>
  )
}
