import {
  CHECKOUT_SUMMARY_COPY,
  describeTrialRemaining,
} from '@/ui/billing/constants/billing-copy'
import { useFormatCurrency } from '@/ui/shared/hooks/use-format-currency'
import { useFormatDate } from '@/ui/shared/hooks/use-format-date'

const DAY_IN_MS = 24 * 60 * 60 * 1000

type FormatDate = ReturnType<typeof useFormatDate>

export type UsePlanSummaryParams = {
  monthlyPrice: number
  trialEndsAt?: Date
  timeZone?: string
}

function readDateParts(date: Date, timeZone?: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    day: 'numeric',
    month: 'numeric',
    timeZone,
    year: 'numeric',
  }).formatToParts(date)
  const readPart = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value)

  return { year: readPart('year'), month: readPart('month'), day: readPart('day') }
}

function describeNextChargeDate(formatDate: FormatDate, now: Date, timeZone?: string) {
  const { year, month, day } = readDateParts(now, timeZone)
  const lastDayOfNextMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const nextCharge = new Date(Date.UTC(year, month, Math.min(day, lastDayOfNextMonth)))
  const nextDay = formatDate(nextCharge, { day: 'numeric', timeZone: 'UTC' })
  const nextMonth = formatDate(nextCharge, { month: 'short', timeZone: 'UTC' })

  return `${nextDay} ${nextMonth.replace('.', '')}`
}

function describeTrialRemainingLabel(trialEndsAt: Date | undefined, now: Date) {
  if (!trialEndsAt) return undefined

  const remainingDays = Math.max(
    0,
    Math.ceil((trialEndsAt.getTime() - now.getTime()) / DAY_IN_MS),
  )

  return describeTrialRemaining(remainingDays)
}

export function usePlanSummary({
  monthlyPrice,
  trialEndsAt,
  timeZone,
}: UsePlanSummaryParams) {
  const formatCurrency = useFormatCurrency()
  const formatDate = useFormatDate()
  const now = new Date()

  return {
    copy: CHECKOUT_SUMMARY_COPY,
    monthlyPrice: formatCurrency(monthlyPrice),
    nextChargeDate: describeNextChargeDate(formatDate, now, timeZone),
    trialRemainingLabel: describeTrialRemainingLabel(trialEndsAt, now),
  }
}
