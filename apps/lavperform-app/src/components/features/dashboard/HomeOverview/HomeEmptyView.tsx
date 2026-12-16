import { Stack } from '@chakra-ui/react'
import { memo } from 'react'
import { LuUsers } from 'react-icons/lu'

import { type DataSourceItem, HomeDataSources } from './HomeDataSources'
import { HomeHero } from './HomeHero'
import { UPCOMING_SOURCES } from './homeSources'

const EMPTY_SOURCES: DataSourceItem[] = [
  {
    id: 'customers',
    icon: LuUsers,
    title: 'Base de clientes',
    status: 'off',
    description: 'Conecte o sistema da sua lavanderia para trazer o histórico de compra.',
    action: { label: 'Conectar', href: '/integrations' },
  },
  ...UPCOMING_SOURCES,
]

/** Início de quem ainda não trouxe nenhum dado. */
function HomeEmptyViewBase({ storeName }: { storeName: string }) {
  return (
    <Stack gap={6}>
      <HomeHero
        eyebrow={storeName.toLocaleUpperCase('pt-BR')}
        subtitle="Conecte o sistema da sua lavanderia para ver quem volta a lavar."
        title="Sua base ainda está vazia"
      />
      <HomeDataSources items={EMPTY_SOURCES} />
    </Stack>
  )
}

export const HomeEmptyView = memo(HomeEmptyViewBase)
