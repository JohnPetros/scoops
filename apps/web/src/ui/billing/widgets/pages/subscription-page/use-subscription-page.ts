import { useEffect, useState } from 'react'
import {
  BillingAccessPendingStatus,
  type SubscriptionSummary,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'

import { EMAIL_USED_TRIAL_MESSAGE } from '@/ui/billing/constants/billing-copy'
import { useBillingAccessQuery } from '@/ui/billing/hooks/use-billing-access-query'
import { useSubscriptionSummaryQuery } from '@/ui/billing/hooks/use-subscription-summary-query'
import { useEstablishmentSettingsQuery } from '@/ui/identity/hooks/use-establishment-settings-query'
import { useFormatCurrency } from '@/ui/shared/hooks/use-format-currency'
import { useFormatDate } from '@/ui/shared/hooks/use-format-date'

const DAY_IN_MS = 24 * 60 * 60 * 1000
const TRIAL_ENDING_WINDOW_IN_MS = 7 * DAY_IN_MS
// The later reads cover a browser clock that runs ahead of the server.
const TRIAL_END_REFRESH_DELAYS_IN_MS = [0, 10_000, 60_000]
const CHECKOUT_NOTICE = 'O checkout abre em breve. Nada é cobrado agora.'

export type SubscriptionView = 'loading' | 'error' | 'preparing' | 'trial' | 'blocked'

type SelectSubscriptionViewParams = {
  hasFailed: boolean
  subscription?: SubscriptionSummary
  timeZone?: string
}

type FormatDate = ReturnType<typeof useFormatDate>

// The dates are only shown in the shop's timezone, so a dated view waits for it.
function selectSubscriptionView({
  hasFailed,
  subscription,
  timeZone,
}: SelectSubscriptionViewParams): SubscriptionView {
  const unresolvedView = hasFailed ? 'error' : 'loading'
  if (!subscription) return unresolvedView

  const { status, trialStartedAt, trialEndsAt } = subscription
  if (status === BillingAccessPendingStatus) return 'preparing'
  if (status === SubscriptionStatus.Blocked) {
    return !trialEndsAt || timeZone ? 'blocked' : unresolvedView
  }
  if (status !== SubscriptionStatus.Trial || !trialStartedAt || !trialEndsAt) {
    return 'error'
  }

  return timeZone ? 'trial' : unresolvedView
}

function formatLongDate(formatDate: FormatDate, date: Date, timeZone?: string) {
  return formatDate(date, { day: 'numeric', month: 'long', year: 'numeric', timeZone })
}

function formatShortDate(formatDate: FormatDate, date: Date, timeZone?: string) {
  const day = formatDate(date, { day: 'numeric', timeZone })
  const month = formatDate(date, { month: 'short', timeZone }).replace('.', '')

  return `${day} ${month}`
}

function describeTrialProgress(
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

type DescribeStatusPillParams = {
  formatDate: FormatDate
  isTrialEnding?: boolean
  subscription?: SubscriptionSummary
  timeZone?: string
  view: SubscriptionView
}

function describeStatusPill({
  formatDate,
  isTrialEnding,
  subscription,
  timeZone,
  view,
}: DescribeStatusPillParams) {
  if (view === 'preparing') {
    return { icon: 'loader', label: 'Preparando teste', tone: 'info' } as const
  }
  if (view === 'blocked') {
    return { icon: 'lock', label: 'Bloqueada', tone: 'danger' } as const
  }
  if (view !== 'trial' || !subscription?.trialEndsAt) return undefined

  const endDay = formatDate(subscription.trialEndsAt, {
    day: 'numeric',
    month: 'long',
    timeZone,
  })

  return {
    icon: 'hourglass',
    label: `Em teste até ${endDay}`,
    tone: isTrialEnding ? 'warning' : 'info',
  } as const
}

function describeBlockedTitle(
  formatDate: FormatDate,
  { trialEndsAt, trialUsedByEmail }: SubscriptionSummary,
  timeZone?: string,
) {
  if (trialUsedByEmail) return EMAIL_USED_TRIAL_MESSAGE
  if (!trialEndsAt) return 'O teste terminou sem pagamento confirmado'

  return `O teste terminou em ${formatLongDate(formatDate, trialEndsAt, timeZone)} sem pagamento confirmado`
}

// The access read is the poll; once it leaves `pending` the summary is read again.
function useSummaryRefreshAfterPreparation(
  isPreparing: boolean,
  refetchSubscription: () => unknown,
) {
  const { billingAccess, billingAccessUpdatedAt } = useBillingAccessQuery({
    isEnabled: isPreparing,
    keepsPolling: true,
  })
  const accessStatus = billingAccess?.status

  useEffect(() => {
    if (!isPreparing || !billingAccessUpdatedAt) return
    if (accessStatus === BillingAccessPendingStatus) return

    void refetchSubscription()
  }, [isPreparing, accessStatus, billingAccessUpdatedAt, refetchSubscription])
}

// The server owns expiry, so an open page reads the summary again when the trial ends.
function useSummaryRefreshAtTrialEnd(
  trialEndsAt: number | undefined,
  refetchSubscription: () => unknown,
) {
  useEffect(() => {
    if (trialEndsAt === undefined) return

    const remainingInMs = trialEndsAt - Date.now()
    if (remainingInMs <= 0) return

    const timeouts = TRIAL_END_REFRESH_DELAYS_IN_MS.map((delayInMs) =>
      setTimeout(() => void refetchSubscription(), remainingInMs + delayInMs),
    )

    return () => timeouts.forEach(clearTimeout)
  }, [trialEndsAt, refetchSubscription])
}

// The summary is read again when preparation finishes and when the trial ends.
function useSummaryRefresh(
  subscription: SubscriptionSummary | undefined,
  refetchSubscription: () => unknown,
) {
  const status = subscription?.status
  useSummaryRefreshAfterPreparation(
    status === BillingAccessPendingStatus,
    refetchSubscription,
  )
  useSummaryRefreshAtTrialEnd(
    status === SubscriptionStatus.Trial
      ? subscription?.trialEndsAt?.getTime()
      : undefined,
    refetchSubscription,
  )
}

export function useSubscriptionPage() {
  const formatCurrency = useFormatCurrency()
  const formatDate = useFormatDate()
  const [checkoutNotice, setCheckoutNotice] = useState('')
  const { subscription, subscriptionError, refetchSubscription } =
    useSubscriptionSummaryQuery()
  const {
    settings,
    error: settingsError,
    refetch: refetchSettings,
  } = useEstablishmentSettingsQuery()
  const timeZone = settings?.establishment.timeZone
  const view = selectSubscriptionView({
    hasFailed: Boolean(subscriptionError || settingsError),
    subscription,
    timeZone,
  })
  const trial = view === 'trial' ? subscription : undefined
  const trialProgress = trial && describeTrialProgress(formatDate, trial, timeZone)
  const statusPill = describeStatusPill({
    formatDate,
    isTrialEnding: trialProgress?.isEnding,
    subscription,
    timeZone,
    view,
  })

  useSummaryRefresh(subscription, refetchSubscription)

  function handleSubscribe() {
    setCheckoutNotice(CHECKOUT_NOTICE)
  }

  function handleRetry() {
    void refetchSubscription()
    void refetchSettings()
  }

  return {
    view,
    statusPill,
    planName: subscription?.planName ?? '',
    monthlyPrice: subscription ? formatCurrency(subscription.monthlyPrice) : '',
    trialEndDate: trial?.trialEndsAt
      ? formatLongDate(formatDate, trial.trialEndsAt, timeZone)
      : '',
    trialProgress,
    blockedTitle:
      view === 'blocked' && subscription
        ? describeBlockedTitle(formatDate, subscription, timeZone)
        : '',
    checkoutNotice,
    handleRetry,
    handleSubscribe,
  }
}
