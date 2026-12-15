import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Provider } from '@/components'

import { CreateRecurringCampaignForm } from './CreateRecurringCampaignForm'

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ selectedCompany: { id: 'c1' } }),
}))

vi.mock('@/hooks/queries', () => ({
  useCreateCampaign: () => ({ mutateAsync: vi.fn() }),
}))

vi.mock('./CardResume', () => ({
  CardResume: ({ formData }: { formData?: { segmentation?: string[] } }) => (
    <div data-testid="resume">{formData?.segmentation?.join('|') ?? 'vazio'}</div>
  ),
}))

// Os passos têm buscas próprias; aqui só importa o estado inicial do formulário.
vi.mock('./FormSteps/SelectType', () => ({ SelectType: () => null }))
vi.mock('./FormSteps/Details', () => ({ Details: () => null }))
vi.mock('./FormSteps/Channels', () => ({ Channels: () => null }))
vi.mock('./FormSteps/Creative', () => ({ Creative: () => null }))
vi.mock('./FormSteps/TemplateStep', () => ({ TemplateStep: () => null }))
vi.mock('./FormSteps/Resume', () => ({ Resume: () => null }))

describe('CreateRecurringCampaignForm', () => {
  afterEach(() => {
    cleanup()
  })

  it('abre já com o público escolhido', async () => {
    render(
      <Provider>
        <CreateRecurringCampaignForm
          defaultOpen
          initialSegmentation={['em_risco']}
        />
      </Provider>,
    )

    expect(await screen.findByTestId('resume')).toHaveTextContent('em_risco')
    expect(screen.getAllByText('Nova campanha').length).toBeGreaterThanOrEqual(2)
  })

  it('fica fechado sem defaultOpen', () => {
    render(
      <Provider>
        <CreateRecurringCampaignForm />
      </Provider>,
    )

    expect(screen.queryByTestId('resume')).not.toBeInTheDocument()
  })
})
