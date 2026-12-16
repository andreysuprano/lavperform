import { LuCamera, LuQrCode, LuReceipt } from 'react-icons/lu'

import type { DataSourceItem } from './HomeDataSources'
import type { KpiItem } from './HomeKpiRow'

/** Fontes de dados que ainda não existem: aparecem como "Em breve", sem botão. */
export const UPCOMING_SOURCES: DataSourceItem[] = [
  {
    id: 'closing-photo',
    icon: LuCamera,
    title: 'Foto do fechamento',
    status: 'soon',
    description: 'Vai mostrar o faturamento e os ciclos de cada dia.',
  },
  {
    id: 'points-qr',
    icon: LuQrCode,
    title: 'QR code de pontos',
    status: 'soon',
    description: 'Vai mostrar quem veio à loja e quantas vezes.',
  },
]

export const REVENUE_KPI: KpiItem = {
  id: 'revenue',
  label: 'Faturamento',
  value: 'Em breve',
  caption: 'com a foto do fechamento',
  icon: LuReceipt,
  muted: true,
}

export const HOME_MAIN_GRID = { base: '1fr', xl: '1.6fr 1fr' }
