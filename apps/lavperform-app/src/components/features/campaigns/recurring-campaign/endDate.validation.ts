import * as yup from 'yup'

export const CAMPAIGN_END_DATE_RANGE_MESSAGE =
  'A data fim deve ser pelo menos 1 dia após a data de início'

export function isCampaignEndDateAfterStart(
  startDate?: string | null,
  endDate?: string | null,
): boolean {
  if (!startDate || !endDate) return true

  const inicio = new Date(startDate + 'T00:00:00')
  const fim = new Date(endDate + 'T00:00:00')

  return fim > inicio
}

export function campaignEndDateYupField(opts?: { skip?: boolean }) {
  return yup
    .string()
    .test(
      'is-valid-range',
      CAMPAIGN_END_DATE_RANGE_MESSAGE,
      (value, { parent }) => {
        if (opts?.skip) return true
        return isCampaignEndDateAfterStart(parent.startDate, value)
      },
    )
}
