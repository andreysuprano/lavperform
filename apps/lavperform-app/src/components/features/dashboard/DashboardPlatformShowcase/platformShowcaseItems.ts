import type { IconType } from 'react-icons'
import { LuBot, LuCalendarSync, LuMegaphone, LuRadio } from 'react-icons/lu'
import { PiMonitorPlay } from 'react-icons/pi'
import { RiPagesLine } from 'react-icons/ri'

import { ACADEMY_MENU_ITEM } from '@/utils/constants/appMenuLinks'

export type ShowcaseItem = {
  id: string
  title: string
  description: string
  cta: string
  href: string
  icon: IconType
}

type ShowcaseRequirement = 'always' | 'traffic' | 'whitelabel'

const SHOWCASE_ITEMS: Array<{
  requires: ShowcaseRequirement
  item: ShowcaseItem
}> = [
  {
    requires: 'always',
    item: {
      id: 'campaigns',
      title: 'Campanhas de fidelização',
      description:
        'Traga o cliente de volta com mensagens automáticas no WhatsApp.',
      cta: 'Criar campanha',
      href: '/campaigns/recurring-campaigns',
      icon: LuCalendarSync,
    },
  },
  {
    requires: 'whitelabel',
    item: {
      id: 'ai-agent',
      title: 'Agente de IA',
      description:
        'Atendimento no WhatsApp a qualquer hora, com a cara da sua lavanderia.',
      cta: 'Configurar agente',
      href: '/whitelabel/ai-agent',
      icon: LuBot,
    },
  },
  {
    requires: 'always',
    item: {
      id: 'channels',
      title: 'Canais de comunicação',
      description: 'Conecte o WhatsApp e fale com toda a base num só lugar.',
      cta: 'Ver canais',
      href: '/channels',
      icon: LuRadio,
    },
  },
  {
    requires: 'traffic',
    item: {
      id: 'traffic',
      title: 'Tráfego pago',
      description: 'Veja quantos clientes e vendas seus anúncios trazem.',
      cta: 'Ver tráfego',
      href: '/trafego',
      icon: LuMegaphone,
    },
  },
  {
    requires: 'whitelabel',
    item: {
      id: 'landing-page',
      title: 'Landing Page',
      description: 'Uma página da sua lavanderia pronta para receber clientes.',
      cta: 'Montar página',
      href: '/whitelabel/landing-page',
      icon: RiPagesLine,
    },
  },
  {
    requires: 'always',
    item: {
      id: 'academy',
      title: 'Academy',
      description: 'Aulas curtas para vender mais com a plataforma.',
      cta: 'Assistir aulas',
      href: ACADEMY_MENU_ITEM.href,
      icon: PiMonitorPlay,
    },
  },
]

export function getPlatformShowcaseItems(opts: {
  hasTrafficRead: boolean
  isWhitelabelActive: boolean
}): ShowcaseItem[] {
  return SHOWCASE_ITEMS.filter(({ requires }) => {
    if (requires === 'traffic') return opts.hasTrafficRead
    if (requires === 'whitelabel') return opts.isWhitelabelActive
    return true
  }).map(({ item }) => item)
}
