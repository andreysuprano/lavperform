import { memo } from 'react'

import { HomeHero } from './HomeHero'

type HomeEmptyViewProps = { storeName: string; storeLogo?: string }

/** Início de quem ainda não trouxe nenhum dado. */
function HomeEmptyViewBase({ storeName, storeLogo }: HomeEmptyViewProps) {
  return (
    <HomeHero
      action={{ label: 'Conectar sistema', href: '/integrations' }}
      logo={{ name: storeName, src: storeLogo }}
      subtitle="Conecte o sistema da sua lavanderia para ver quem volta a lavar."
      title="Sua base ainda está vazia"
    />
  )
}

export const HomeEmptyView = memo(HomeEmptyViewBase)
