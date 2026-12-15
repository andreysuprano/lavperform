import { RiDashboardLine } from 'react-icons/ri'

import { AppContentLayout, HomeOverview } from '@/components'

/**
 * Início com os números da loja: quem pode voltar e o que fazer agora.
 * Os números do dia ficam em Clientes → Relatórios.
 */
export function Home() {
  return (
    <AppContentLayout
      icon={<RiDashboardLine />}
      title="Início"
    >
      <HomeOverview />
    </AppContentLayout>
  )
}
