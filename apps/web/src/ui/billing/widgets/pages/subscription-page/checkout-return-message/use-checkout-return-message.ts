import { useEffect, useRef, useState } from 'react'
import {
  type SubscriptionSummary,
  BillingCheckoutStatus,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'

import {
  CHECKOUT_RETURN_MESSAGES,
  describePaymentConfirmed,
  describeTrialContinues,
  RETURN_MESSAGE_DISMISS_LABEL,
} from '@/ui/billing/constants/billing-copy'
import { useSubscriptionSummaryQuery } from '@/ui/billing/hooks/use-subscription-summary-query'
import { useFormatDate } from '@/ui/shared/hooks/use-format-date'
import type { IconName } from '@/ui/shared/widgets/components/icon'

import {
  type FormatDate,
  formatLongDate,
  isTrialValid,
  readActivePeriod,
  describeNextCharge,
} from '../describe-subscription'
import type { StatusBannerTone } from '../status-banner'

export const CHECKOUT_RETURN_POLL_INTERVAL_IN_MS = 3000
export const CHECKOUT_RETURN_POLL_DURATION_IN_MS = 2 * 60 * 1000

export type CheckoutReturn = 'success' | 'cancelled' | 'expired'

type CheckoutReturnMessageKind = keyof typeof CHECKOUT_RETURN_MESSAGES

type CheckoutReturnCopy = {
  title: string
  description?: string
  actionLabel?: string
  hasTrialSentence: boolean
}

const COPY: Record<CheckoutReturnMessageKind, CheckoutReturnCopy> =
  CHECKOUT_RETURN_MESSAGES

type CheckoutReturnPresentation = {
  icon: IconName
  actionIcon?: IconName
  role: 'alert' | 'status'
  tone: StatusBannerTone
}

const PRESENTATION: Record<CheckoutReturnMessageKind, CheckoutReturnPresentation> = {
  processing: { icon: 'loader', actionIcon: 'refresh', role: 'status', tone: 'info' },
  confirmed: { icon: 'circle-check', role: 'status', tone: 'success' },
  declined: {
    icon: 'triangle-alert',
    actionIcon: 'refresh',
    role: 'alert',
    tone: 'danger',
  },
  cancelled: {
    icon: 'circle-off',
    actionIcon: 'sparkles',
    role: 'status',
    tone: 'neutral',
  },
  expired: { icon: 'clock', actionIcon: 'refresh', role: 'status', tone: 'warning' },
}

export type UseCheckoutReturnMessageParams = {
  checkoutReturn: CheckoutReturn
  timeZone?: string
  onSubscribe: () => void
  onDismiss: () => void
}

function selectMessageKind(
  checkoutReturn: CheckoutReturn,
  subscription?: SubscriptionSummary,
): CheckoutReturnMessageKind | undefined {
  if (!subscription) return undefined

  const { status, latestCheckout } = subscription
  if (checkoutReturn !== 'success') {
    const canStart =
      status === SubscriptionStatus.Trial || status === SubscriptionStatus.Blocked
    return canStart ? checkoutReturn : undefined
  }
  if (status === SubscriptionStatus.InitialPaymentPending) return undefined
  if (status === SubscriptionStatus.Active) return 'confirmed'
  if (latestCheckout?.status === BillingCheckoutStatus.Declined) return 'declined'

  return 'processing'
}

function describeConfirmed(formatDate: FormatDate, subscription: SubscriptionSummary) {
  const period = readActivePeriod(subscription)
  if (!period) return undefined

  const { date, chargeMethod } = describeNextCharge(formatDate, period)

  return describePaymentConfirmed(date, chargeMethod)
}

function describeMessage(
  kind: CheckoutReturnMessageKind,
  formatDate: FormatDate,
  subscription: SubscriptionSummary,
  timeZone?: string,
) {
  if (kind === 'confirmed') return describeConfirmed(formatDate, subscription)

  const { description = '', hasTrialSentence } = COPY[kind]
  const { trialEndsAt } = subscription
  const hasTrial =
    hasTrialSentence &&
    subscription.status === SubscriptionStatus.Trial &&
    trialEndsAt &&
    isTrialValid(subscription)
  if (!hasTrial) return description

  return `${description} ${describeTrialContinues(formatLongDate(formatDate, trialEndsAt, timeZone))}`
}

function isSettled(subscription?: SubscriptionSummary) {
  if (!subscription) return false
  if (subscription.status === SubscriptionStatus.Active) return true

  return subscription.latestCheckout?.status === BillingCheckoutStatus.Declined
}

export function useCheckoutReturnMessage({
  checkoutReturn,
  timeZone,
  onSubscribe,
  onDismiss,
}: UseCheckoutReturnMessageParams) {
  const formatDate = useFormatDate()
  const [isPolling, setIsPolling] = useState(checkoutReturn === 'success')
  const { subscription, refetchSubscription } = useSubscriptionSummaryQuery({
    refetchIntervalInMs: isPolling ? CHECKOUT_RETURN_POLL_INTERVAL_IN_MS : false,
  })
  const messageRef = useRef<HTMLElement>(null)
  const focusedKindRef = useRef<CheckoutReturnMessageKind | undefined>(undefined)
  const kind = selectMessageKind(checkoutReturn, subscription)
  const description =
    kind && subscription
      ? describeMessage(kind, formatDate, subscription, timeZone)
      : undefined
  const isVisible = Boolean(kind && description)
  const hasSettled = isSettled(subscription)

  useEffect(() => {
    if (!isPolling) return

    const timeout = setTimeout(
      () => setIsPolling(false),
      CHECKOUT_RETURN_POLL_DURATION_IN_MS,
    )

    return () => clearTimeout(timeout)
  }, [isPolling])

  useEffect(() => {
    if (hasSettled) setIsPolling(false)
  }, [hasSettled])

  useEffect(() => {
    if (!isVisible) {
      focusedKindRef.current = undefined
      return
    }
    if (focusedKindRef.current === kind) return
    focusedKindRef.current = kind
    messageRef.current?.focus()
  }, [isVisible, kind])

  function handleAction() {
    if (kind === 'processing') {
      void refetchSubscription()
      return
    }

    onSubscribe()
  }

  const message =
    kind && description
      ? {
          ...PRESENTATION[kind],
          title: COPY[kind].title,
          description,
          actionLabel: COPY[kind].actionLabel,
        }
      : undefined

  return {
    message,
    messageRef,
    dismissLabel: RETURN_MESSAGE_DISMISS_LABEL,
    handleAction,
    handleDismiss: onDismiss,
  }
}
