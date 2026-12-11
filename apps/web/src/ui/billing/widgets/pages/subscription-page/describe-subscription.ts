import {
  BillingCheckoutStatus,
  type PaymentMethodSnapshot,
  PaymentMethodType,
  type SubscriptionSummary,
} from '@scoops/core/billing/domain/structures'

import {
  ACTIVE_SUBSCRIPTION_COPY,
  describeAccessEndProgress,
  describeCancellationRequest,
  describeConsequenceTitle,
  describeKeptAccess,
  describeLastCheckedAt,
  describeOpenCheckoutNotice,
  describePendingBanner,
  describeResumeNote,
  describeShortResumeNote,
  PENDING_PAYMENT_COPY,
} from '@/ui/billing/constants/billing-copy'
import {
  describeChargeMethod,
  isPixAuthorizationCancelled,
  PAYMENT_METHOD_PRESENTATION,
} from '@/ui/billing/constants/payment-method-presentation'
import type { useFormatLastAccessDate } from '@/ui/billing/hooks/use-format-last-access-date'
import type { useFormatDate } from '@/ui/shared/hooks/use-format-date'
import type { IconName } from '@/ui/shared/widgets/components/icon'

const DAY_IN_MS = 24 * 60 * 60 * 1000
const TRIAL_ENDING_WINDOW_IN_MS = 7 * DAY_IN_MS
const DATE_ONLY_TIME_ZONE = 'UTC'

export type FormatDate = ReturnType<typeof useFormatDate>
export type FormatLastAccessDate = ReturnType<typeof useFormatLastAccessDate>

export function formatLongDate(formatDate: FormatDate, date: Date, timeZone?: string) {
  return formatDate(date, { day: 'numeric', month: 'long', year: 'numeric', timeZone })
}

export function formatShortDate(
  formatDate: FormatLastAccessDate,
  date: Date,
  timeZone?: string,
) {
  const day = formatDate(date, { day: 'numeric', timeZone })
  const month = formatDate(date, { month: 'short', timeZone }).replace('.', '')

  return `${day} ${month}`
}

export function formatTime(formatDate: FormatDate, date: Date, timeZone?: string) {
  return formatDate(date, {
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
    timeZone,
  })
}

export function isTrialValid({ trialEndsAt }: SubscriptionSummary, now = Date.now()) {
  return Boolean(trialEndsAt && trialEndsAt.getTime() > now)
}

export function describeTrialProgress(
  formatDate: FormatDate,
  { trialStartedAt, trialEndsAt }: SubscriptionSummary,
  timeZone?: string,
) {
  if (!trialStartedAt || !trialEndsAt) return undefined

  const remainingInMs = Math.max(0, trialEndsAt.getTime() - Date.now())
  const durationInMs = trialEndsAt.getTime() - trialStartedAt.getTime()
  const elapsedRatio = 1 - remainingInMs / durationInMs
  const remainingDays = Math.ceil(remainingInMs / DAY_IN_MS)
  const isLastDay = remainingDays === 1

  return {
    startDay: formatShortDate(formatDate, trialStartedAt, timeZone),
    endDay: formatShortDate(formatDate, trialEndsAt, timeZone),
    isEnding: remainingInMs <= TRIAL_ENDING_WINDOW_IN_MS,
    percentage: Math.round(Math.min(1, Math.max(0, elapsedRatio)) * 100),
    remainingDays: isLastDay ? '1 dia' : `${remainingDays} dias`,
    remainingDaysSuffix: isLastDay ? 'restante' : 'restantes',
  }
}

type DescribeOpenCheckoutParams = {
  formatDate: FormatDate
  subscription: SubscriptionSummary
  timeZone?: string
}

export type OpenCheckoutModel = {
  checkoutUrl: string
  description: string
  otherMethod: PaymentMethodType
  switchIcon: IconName
  switchLabel: string
}

export function describeOpenCheckout({
  formatDate,
  subscription,
  timeZone,
}: DescribeOpenCheckoutParams): OpenCheckoutModel | undefined {
  const { latestCheckout } = subscription
  if (latestCheckout?.status !== BillingCheckoutStatus.Open || !latestCheckout.url)
    return undefined

  const otherMethod =
    latestCheckout.paymentMethod === PaymentMethodType.Card
      ? PaymentMethodType.AutomaticPix
      : PaymentMethodType.Card
  const method = PAYMENT_METHOD_PRESENTATION[latestCheckout.paymentMethod]
  const other = PAYMENT_METHOD_PRESENTATION[otherMethod]

  return {
    checkoutUrl: latestCheckout.url,
    description: describeOpenCheckoutNotice(
      method.inlineLabel,
      other.inlineLabel,
      formatTime(formatDate, latestCheckout.expiresAt, timeZone),
    ),
    otherMethod,
    switchIcon: other.icon,
    switchLabel: other.switchActionLabel,
  }
}

type DescribePendingPaymentParams = {
  formatCurrency: (value: number) => string
  formatDate: FormatDate
  subscription: SubscriptionSummary
  subscriptionUpdatedAt: number
  timeZone?: string
}

export type PendingPaymentModel = {
  accessDescription: string
  accessTitle: string
  bannerDescription: string
  lastCheckedLabel: string
  paymentMethodType: PaymentMethodType
  trialProgress?: NonNullable<ReturnType<typeof describeTrialProgress>>
}

export function describePendingPayment({
  formatCurrency,
  formatDate,
  subscription,
  subscriptionUpdatedAt,
  timeZone,
}: DescribePendingPaymentParams): PendingPaymentModel {
  const paymentMethodType =
    subscription.latestCheckout?.paymentMethod ?? PaymentMethodType.Card
  const isTrialRunning = isTrialValid(subscription)
  const trialEndsAt = isTrialRunning ? subscription.trialEndsAt : undefined

  return {
    accessDescription: trialEndsAt
      ? describeKeptAccess(formatLongDate(formatDate, trialEndsAt, timeZone))
      : PENDING_PAYMENT_COPY.blockedAccessDescription,
    accessTitle: trialEndsAt
      ? PENDING_PAYMENT_COPY.keptAccessTitle
      : PENDING_PAYMENT_COPY.blockedAccessTitle,
    bannerDescription: describePendingBanner(
      formatCurrency(subscription.monthlyPrice),
      PAYMENT_METHOD_PRESENTATION[paymentMethodType].paidWithLabel,
    ),
    lastCheckedLabel: describeLastCheckedAt(
      formatTime(formatDate, new Date(subscriptionUpdatedAt), timeZone),
    ),
    paymentMethodType,
    trialProgress: isTrialRunning
      ? describeTrialProgress(formatDate, subscription, timeZone)
      : undefined,
  }
}

export type ActiveSubscriptionPeriod = {
  currentPeriodEndsAt: Date
  currentPeriodStartedAt: Date
  paymentMethod: PaymentMethodSnapshot
}

export function readActivePeriod({
  currentPeriodEndsAt,
  currentPeriodStartedAt,
  paymentMethod,
}: SubscriptionSummary): ActiveSubscriptionPeriod | undefined {
  if (!currentPeriodEndsAt || !currentPeriodStartedAt || !paymentMethod) {
    return undefined
  }

  return { currentPeriodEndsAt, currentPeriodStartedAt, paymentMethod }
}

function readElapsedPercentage({
  currentPeriodEndsAt,
  currentPeriodStartedAt,
}: ActiveSubscriptionPeriod) {
  const durationInMs = currentPeriodEndsAt.getTime() - currentPeriodStartedAt.getTime()
  const elapsedRatio =
    durationInMs > 0 ? (Date.now() - currentPeriodStartedAt.getTime()) / durationInMs : 1

  return Math.round(Math.min(1, Math.max(0, elapsedRatio)) * 100)
}

export function describeNextCharge(
  formatDate: FormatDate,
  { currentPeriodEndsAt, paymentMethod }: ActiveSubscriptionPeriod,
) {
  return {
    date: formatLongDate(formatDate, currentPeriodEndsAt, DATE_ONLY_TIME_ZONE),
    chargeMethod: describeChargeMethod(paymentMethod),
  }
}

type DescribeActiveSubscriptionParams = {
  formatCurrency: (value: number) => string
  formatDate: FormatDate
  period: ActiveSubscriptionPeriod
  subscription: SubscriptionSummary
}

export type ActiveSubscriptionModel = {
  nextChargeDate: string
  nextChargeDetail: string
  paidOn: string
  paymentMethod: PaymentMethodSnapshot
  percentage: number
  renewalLabel: string
  renewsOn: string
}

export function describeActiveSubscription({
  formatCurrency,
  formatDate,
  period,
  subscription,
}: DescribeActiveSubscriptionParams): ActiveSubscriptionModel {
  const { currentPeriodEndsAt, currentPeriodStartedAt, paymentMethod } = period
  const { date, chargeMethod } = describeNextCharge(formatDate, period)

  return {
    nextChargeDate: date,
    nextChargeDetail: `${formatCurrency(subscription.monthlyPrice)} ${chargeMethod}`,
    paidOn: formatShortDate(formatDate, currentPeriodStartedAt, DATE_ONLY_TIME_ZONE),
    paymentMethod,
    percentage: readElapsedPercentage(period),
    renewalLabel: isPixAuthorizationCancelled(paymentMethod)
      ? ACTIVE_SUBSCRIPTION_COPY.manualPixRenewalLabel
      : ACTIVE_SUBSCRIPTION_COPY.autoRenewalLabel,
    renewsOn: formatShortDate(formatDate, currentPeriodEndsAt, DATE_ONLY_TIME_ZONE),
  }
}

export type ScheduledCancellationModel = {
  accessEndDate: string
  accessEndProgressLabel: string
  cancellationNote: string
  consequenceTitle: string
  paidOn: string
  paymentMethod: PaymentMethodSnapshot
  percentage: number
  resumeNote: string
  shortResumeNote: string
}

type DescribeScheduledCancellationParams = {
  cancellation: NonNullable<SubscriptionSummary['cancellation']>
  formatDate: FormatDate
  formatLastAccessDate: FormatLastAccessDate
  period: ActiveSubscriptionPeriod
  timeZone?: string
}

export function describeScheduledCancellation({
  cancellation,
  formatDate,
  formatLastAccessDate,
  period,
  timeZone,
}: DescribeScheduledCancellationParams): ScheduledCancellationModel {
  const { currentPeriodStartedAt, paymentMethod } = period
  const { accessEndsAt, requestedAt, requestedByName } = cancellation
  const dayOptions = { day: 'numeric', month: 'long' } as const
  const renewalDay = formatLastAccessDate(accessEndsAt, dayOptions)
  const chargeMethod = describeChargeMethod(paymentMethod)
  const isPix = paymentMethod.type === PaymentMethodType.AutomaticPix

  return {
    accessEndDate: formatLastAccessDate(accessEndsAt),
    accessEndProgressLabel: describeAccessEndProgress(
      formatShortDate(formatLastAccessDate, accessEndsAt),
    ),
    cancellationNote: describeCancellationRequest(
      formatDate(requestedAt, { ...dayOptions, timeZone }),
      requestedByName,
    ),
    consequenceTitle: describeConsequenceTitle(renewalDay),
    paidOn: formatShortDate(formatDate, currentPeriodStartedAt, DATE_ONLY_TIME_ZONE),
    paymentMethod,
    percentage: readElapsedPercentage(period),
    resumeNote: describeResumeNote(renewalDay, chargeMethod),
    shortResumeNote: describeShortResumeNote(
      renewalDay,
      isPix ? chargeMethod : undefined,
    ),
  }
}
