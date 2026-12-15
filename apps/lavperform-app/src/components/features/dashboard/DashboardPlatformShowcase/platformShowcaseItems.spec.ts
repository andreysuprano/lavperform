import { describe, expect, it } from 'vitest'

import { getPlatformShowcaseItems } from './platformShowcaseItems'

const ids = (opts: { hasTrafficRead: boolean; isWhitelabelActive: boolean }) =>
  getPlatformShowcaseItems(opts).map((item) => item.id)

describe('getPlatformShowcaseItems', () => {
  it('mostra todos os recursos com tráfego e white-label', () => {
    expect(ids({ hasTrafficRead: true, isWhitelabelActive: true })).toEqual([
      'campaigns',
      'ai-agent',
      'channels',
      'traffic',
      'landing-page',
      'academy',
    ])
  })

  it('esconde tráfego, agente e landing page quando a empresa não tem acesso', () => {
    expect(ids({ hasTrafficRead: false, isWhitelabelActive: false })).toEqual([
      'campaigns',
      'channels',
      'academy',
    ])
  })

  it('leva Campanhas para as campanhas recorrentes', () => {
    expect(
      getPlatformShowcaseItems({
        hasTrafficRead: true,
        isWhitelabelActive: true,
      }).find((item) => item.id === 'campaigns')
    ).toMatchObject({
      href: '/campaigns/recurring-campaigns',
      cta: 'Criar campanha',
    })
  })
})
