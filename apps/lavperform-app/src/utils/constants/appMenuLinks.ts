import { createElement } from 'react'
import type { IconBaseProps } from 'react-icons'
import { FaMeta } from 'react-icons/fa6'
import { GrCycle, GrGraphQl, GrTarget } from 'react-icons/gr'
import {
  LuActivity,
  LuBrain,
  LuCalendarDays,
  LuCalendarSync,
  LuChartColumn,
  LuChartColumnBig,
  LuClock,
  LuCoins,
  LuDollarSign,
  LuFileChartColumn,
  LuImages,
  LuLayoutTemplate,
  LuList,
  LuMapPin,
  LuMegaphone,
  LuPalette,
  LuPlug,
  LuRadio,
  LuShare2,
  LuSparkles,
  LuStar,
  LuTag,
  LuTimer,
  LuUserRound,
  LuWallet,
} from 'react-icons/lu'
import { FcGoogle } from 'react-icons/fc'
import { MdOutlineContactPage } from 'react-icons/md'
import {
  PiBuildings,
  PiCalendarCheck,
  PiHandshake,
  PiMonitorPlay,
  PiSlideshowBold,
} from 'react-icons/pi'
import {
  RiAdminLine,
  RiDashboardLine,
  RiSettings4Line,
  RiUserLine,
} from 'react-icons/ri'

// Hotfix: o item continua em MENU_ITEMS. Só sai da navegação até voltar a ser exibido.
export const HIDDEN_MENU_HREFS = new Set(['/social', '/google-meu-negocio/posts'])

export function isHiddenMenuHref(href: string) {
  for (const hidden of HIDDEN_MENU_HREFS) {
    if (href === hidden || href.startsWith(`${hidden}/`)) return true
  }
  return false
}

export function visibleMenuItems<
  T extends { href: string; links?: Array<{ href: string }> },
>(items: readonly T[]) {
  return items
    .filter((item) => !isHiddenMenuHref(item.href))
    .map((item) => {
      if (!item.links) return item
      return {
        ...item,
        links: item.links.filter((link) => !isHiddenMenuHref(link.href)),
      }
    })
}

// Dados do menu definidos fora do componente para evitar recriação
export const MENU_ITEMS = [
  {
    label: 'Dashboard',
    icon: RiDashboardLine,
    href: '/dashboard',
    isNew: false,
  },
  {
    label: 'Tráfego',
    icon: LuMegaphone,
    href: '/trafego',
    isNew: false,
    links: [
      {
        label: 'Relatório de tráfego',
        href: '/trafego',
        icon: LuChartColumn,
      },
      {
        label: 'Pixel',
        href: '/trafego/pixel',
        icon: LuActivity,
        badge: 'Em breve',
      },
      {
        label: 'Tag Manager',
        href: '/trafego/gtm',
        icon: LuTag,
        badge: 'Em breve',
      },
    ],
  },
  {
    label: 'Google Meu Negócio',
    icon: FcGoogle,
    href: '/google-meu-negocio',
    isNew: true,
    links: [
      {
        label: 'Conexão',
        href: '/google-meu-negocio',
        icon: LuPlug,
      },
      {
        label: 'Relatórios',
        href: '/google-meu-negocio/relatorios',
        icon: LuChartColumn,
      },
      {
        label: 'Avaliações',
        href: '/google-meu-negocio/avaliacoes',
        icon: LuStar,
      },
      {
        label: 'Posts',
        href: '/google-meu-negocio/posts',
        icon: LuMegaphone,
      },
    ],
  },
  {
    label: 'Fidelização e Recorrência',
    icon: GrCycle,
    href: '/campaigns',
    isNew: false,
    links: [
      {
        label: 'Insights',
        href: '/campaigns',
        icon: LuChartColumnBig,
      },
      {
        label: 'Campanhas',
        href: '/campaigns/recurring-campaigns',
        icon: LuCalendarSync,
      },
      {
        label: 'Templates',
        href: '/campaigns/templates',
        icon: LuLayoutTemplate,
        requiresMetaApi: true,
      },
    ],
  },
  {
    label: 'Clientes',
    icon: RiUserLine,
    href: '/customers',
    isNew: false,
    links: [
      {
        label: 'Insights',
        href: '/customers/insights',
        icon: LuBrain,
      },
      {
        label: 'Base de clientes',
        href: '/customers/CustomerBase',
        icon: LuUserRound,
      },
      {
        label: 'Relatórios',
        href: '/customers/reports',
        icon: LuFileChartColumn,
      },
      {
        label: 'Audiências',
        href: '/customers/audiences',
        icon: GrTarget,
      },
      {
        label: 'Listas personalizadas',
        href: '/customers/custom-send-lists',
        icon: LuList,
      },
      {
        label: 'Matriz RFV',
        href: '/customers/clientDetails',
        icon: GrGraphQl,
      },
    ],
  },
  {
    label: 'Canais de Comunicação',
    icon: LuRadio,
    href: '/channels',
    isNew: false,
  },
  {
    label: 'Integrações',
    icon: LuPlug,
    href: '/integrations',
    isNew: false,
  },
  {
    // Oculto via HIDDEN_MENU_HREFS. Não apagar: rotas e telas continuam no app.
    label: 'Redes Sociais',
    icon: LuShare2,
    href: '/social',
    isNew: true,
    links: [
      {
        label: 'Social Media',
        href: '/social/generator',
        icon: LuSparkles,
      },
      {
        label: 'Calendário de posts',
        href: '/social/calendario',
        icon: LuCalendarDays,
      },
      {
        label: 'Google Meu Negócio',
        href: '/social/google',
        icon: LuMapPin,
      },
    ],
  },
  {
    label: 'Ajustes',
    icon: RiSettings4Line,
    href: '/settings',
    isNew: false,
    links: [
      {
        label: 'Carteira',
        href: '/settings/wallet',
        icon: LuWallet,
      },
      {
        label: 'Janela de Atribuição',
        href: '/settings/attribution-window',
        icon: LuClock,
      },
      {
        label: 'Parâmetros Matriz RFV/RFM',
        href: '/settings/rfv-attribution',
        icon: GrTarget,
      },
      {
        label: 'Renitência',
        href: '/settings/renitency',
        icon: LuTimer,
      },
      {
        label: 'Identidade da marca',
        href: '/settings/brand-identity',
        icon: LuPalette,
        badge: 'Novo',
        badgeColorPalette: 'orange',
      },
    ],
  },
]

function MetaMenuIcon(props: IconBaseProps) {
  return createElement(FaMeta, { ...props, color: '#0866FF' })
}

// Entra no menu só quando a integração com a Meta está configurada.
export const META_SOCIAL_MENU_ITEM = {
  label: 'Redes Sociais',
  icon: MetaMenuIcon,
  href: '/redes-sociais',
  isNew: true,
  links: [
    { label: 'Conexão', href: '/redes-sociais', icon: LuPlug },
    { label: 'Posts', href: '/redes-sociais/posts', icon: LuImages },
    {
      label: 'Calendário',
      href: '/redes-sociais/calendario',
      icon: LuCalendarDays,
    },
  ],
}

export function withMetaSocialMenu<T extends { href: string }>(
  items: T[],
  available: boolean
): Array<T | typeof META_SOCIAL_MENU_ITEM> {
  if (!available) return items
  const googleIndex = items.findIndex(
    (item) => item.href === '/google-meu-negocio'
  )
  const at = googleIndex === -1 ? items.length : googleIndex + 1
  return [...items.slice(0, at), META_SOCIAL_MENU_ITEM as unknown as T, ...items.slice(at)]
}

// Itens de menu exclusivos para FoodCRM (projeto principal)
// Aparecem apenas quando VITE_THEME_ID === 'default'
export const FOODCRM_MENU_ITEMS = [
  {
    label: 'Minha Página',
    icon: MdOutlineContactPage,
    href: '/my-page',
    isNew: false,
  },
]

// FoodAds: desabilitado até o lançamento (tema default). Reativar em AppLayout quando pronto.
// export const FOODADS_MENU_ITEMS = [
//   {
//     label: 'FoodAds',
//     icon: LuMegaphone,
//     href: '/foodads',
//     isNew: true,
//     links: [
//       { label: 'FoodAds', href: '/foodads', icon: LuMegaphone },
//       { label: 'Overview', href: '/foodads/overview', icon: RiBarChartLine },
//       { label: 'Campanhas', href: '/foodads/campaigns', icon: LuRocket },
//     ],
//   },
// ]
export const FOODADS_MENU_ITEMS: typeof FOODCRM_MENU_ITEMS = []

// Re-export do whitelabel: itens de menu ficam no domínio whitelabel
export { WHITELABEL_MENU_ITEMS } from '@/whitelabel/constants'

export const ACADEMY_MENU_ITEM = {
  label: 'Academy',
  icon: PiMonitorPlay,
  href: '/academy',
  isNew: false,
}

export const OPEN_API_DOCS = {
  label: 'Conheça a nossa API Aberta',
  description: 'Integre com os sistemas que você já usa!',
  ctaLabel: 'Acessar a documentação',
  icon: LuPlug,
  href: 'https://integracao.lavperform.cloud/api',
}

// Itens de admin separados para facilitar adição condicional
export const ADMIN_MENU_ITEM = [
  {
    label: 'Admin',
    icon: RiAdminLine,
    href: '/admin',
    isNew: false,
    links: [
      {
        label: 'Empresas',
        href: '/admin/companies',
        icon: PiBuildings,
      },
      {
        label: 'Créditos',
        href: '/admin/credits',
        icon: LuCoins,
      },
      {
        label: 'Produtos Default',
        href: '/admin/credits/default-products',
        icon: LuCoins,
      },
      {
        label: 'Cursos',
        href: '/admin/courses',
        icon: PiMonitorPlay,
      },
      {
        label: 'Carrousel',
        href: '/admin/carrousel',
        icon: PiSlideshowBold,
      },
      {
        label: 'Eventos da Semana',
        href: '/admin/week-events',
        icon: PiCalendarCheck,
      },
      {
        label: 'Parceiros',
        href: '/admin/partners',
        icon: PiHandshake,
      },
    ],
  },
]

// Itens adicionais apenas para mobile
export const MOBILE_ONLY_ITEMS = [
  { ...ACADEMY_MENU_ITEM },
  {
    label: 'Financeiro',
    icon: LuDollarSign,
    href: '/billing',
    isNew: false,
  },
  {
    label: 'Ajustes',
    icon: RiSettings4Line,
    href: '/settings',
    isNew: false,
  },
]
