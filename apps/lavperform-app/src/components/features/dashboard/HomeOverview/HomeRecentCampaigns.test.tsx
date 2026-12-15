import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { Provider } from '@/components'
import type { RecurringCampaign, RecurringCampaignStatus } from '@/types'

import { HomeRecentCampaigns } from './HomeRecentCampaigns'

type CampaignInput = {
  id?: string
  name?: string
  createdAt?: string
  status?: RecurringCampaignStatus
  active?: boolean
  startDate?: string
  endDate?: string | null
  sent?: number
}

const campaign = ({
  id = 'x',
  name = 'Campanha',
  createdAt = '2026-11-01T00:00:00Z',
  status,
  active = false,
  startDate = '2026-10-06T00:00:00.000Z',
  endDate = null,
  sent,
}: CampaignInput): RecurringCampaign =>
  ({
    id,
    name,
    createdAt,
    status,
    active,
    startDate,
    endDate,
    campaignMetric: sent == null ? [] : [{ messagesSent: sent }],
  }) as unknown as RecurringCampaign

const now = new Date('2026-12-15T12:00:00Z')

describe('HomeRecentCampaigns', () => {
  afterEach(() => {
    cleanup()
  })

  it('mostra cada campanha com situação, período e alcance', () => {
    render(
      <Provider>
        <HomeRecentCampaigns
          campaigns={[
            campaign({
              id: 'b',
              name: 'Lavar cortina',
              status: 'IN_PROGRESS',
              startDate: '2026-10-06T00:00:00.000Z',
              endDate: '2027-01-01T00:00:00.000Z',
              sent: 230,
            }),
            campaign({ id: 'd', name: 'Sem status', active: true }),
          ]}
          contacts={3534}
          now={now}
        />
      </Provider>,
    )

    expect(screen.getByText('Campanhas recentes')).toBeInTheDocument()
    expect(screen.getByText('Lavar cortina')).toBeInTheDocument()
    expect(screen.getAllByText('Em andamento')).toHaveLength(2)
    expect(screen.getByText('06/10 a 01/01/2027')).toBeInTheDocument()
    expect(screen.getByText(/230 enviadas/)).toBeInTheDocument()
    expect(screen.getByText('6,5% da base')).toBeInTheDocument()
    expect(screen.getByText(/^0 enviadas/)).toBeInTheDocument()
  })

  it('lista vazia', () => {
    render(
      <Provider>
        <HomeRecentCampaigns
          campaigns={[]}
          contacts={3534}
          now={now}
        />
      </Provider>,
    )

    expect(screen.getByText('Nenhuma campanha ainda.')).toBeInTheDocument()
  })
})
