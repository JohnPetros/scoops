import { type FormEvent, useEffect, useRef, useState } from 'react'
import type {
  SubscriptionCancellationReason,
  SubscriptionSummary,
} from '@scoops/core/billing/domain/structures'
import { ConflictError } from '@scoops/core/shared/domain/errors'

import {
  ASAAS_UNAVAILABLE_CANCEL_MESSAGE,
  CANCEL_NOT_ALLOWED_MESSAGE,
  CANCEL_SUBSCRIPTION_DIALOG_COPY,
  SUBSCRIPTION_CHANGE_IN_PROGRESS_MESSAGE,
  describeAccessUntil,
  describeCancellationWarning,
} from '@/ui/billing/constants/billing-copy'
import { useCancelSubscriptionAction } from '@/ui/billing/hooks/use-cancel-subscription-action'
import { useFormatDate } from '@/ui/shared/hooks/use-format-date'

export type UseCancelSubscriptionDialogParams = {
  open: boolean
  // A date-only Asaas value stored at UTC midnight: the last day of access.
  currentPeriodEndsAt: Date
  // The owner knows whether a Pix authorization would be lost with the renewal.
  shouldWarnAboutPix: boolean
  finalFocus?: () => HTMLElement | null
  onCancelled: (subscription: SubscriptionSummary) => void
  onClose: () => void
}

function describeCancelError(error: Error | null) {
  if (!error) return ''

  if (!(error instanceof ConflictError)) return ASAAS_UNAVAILABLE_CANCEL_MESSAGE

  return error.message === SUBSCRIPTION_CHANGE_IN_PROGRESS_MESSAGE
    ? SUBSCRIPTION_CHANGE_IN_PROGRESS_MESSAGE
    : CANCEL_NOT_ALLOWED_MESSAGE
}

function describeLastAccess(
  formatDate: ReturnType<typeof useFormatDate>,
  currentPeriodEndsAt: Date,
) {
  const dayOptions = { day: 'numeric', month: 'long', timeZone: 'UTC' } as const
  const date = formatDate(currentPeriodEndsAt, { ...dayOptions, year: 'numeric' })

  return {
    accessUntilTitle: describeAccessUntil(date),
    warningMessage: describeCancellationWarning(
      formatDate(currentPeriodEndsAt, dayOptions),
    ),
  }
}

export function useCancelSubscriptionDialog({
  open,
  currentPeriodEndsAt,
  shouldWarnAboutPix,
  finalFocus,
  onCancelled,
  onClose,
}: UseCancelSubscriptionDialogParams) {
  const {
    cancelSubscription,
    cancelSubscriptionError,
    isCancellingSubscription,
    resetCancelSubscription,
  } = useCancelSubscriptionAction()
  const formatDate = useFormatDate()
  const [reason, setReason] = useState<SubscriptionCancellationReason | null>(null)
  const hasCancelledRef = useRef(false)

  useEffect(() => {
    if (!open) return

    hasCancelledRef.current = false
    setReason(null)
    resetCancelSubscription()
  }, [open, resetCancelSubscription])

  function handleClose() {
    if (!isCancellingSubscription) onClose()
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) handleClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isCancellingSubscription) return

    // A failure stays in the dialog through `cancelSubscriptionError`.
    const subscription = await cancelSubscription(reason ? { reason } : {}).catch(
      () => undefined,
    )
    if (!subscription) return

    hasCancelledRef.current = true
    onCancelled(subscription)
    onClose()
  }

  // After a success the opener leaves the page, so the owner moves the focus.
  // `true` asks the dialog to return it to whatever had it before opening.
  function resolveFinalFocus() {
    if (hasCancelledRef.current) return false

    return finalFocus?.() ?? true
  }

  return {
    copy: CANCEL_SUBSCRIPTION_DIALOG_COPY,
    ...describeLastAccess(formatDate, currentPeriodEndsAt),
    pixWarningMessage: shouldWarnAboutPix
      ? CANCEL_SUBSCRIPTION_DIALOG_COPY.pixWarning
      : undefined,
    reason,
    alertMessage: describeCancelError(cancelSubscriptionError),
    isCancellingSubscription,
    handleReasonChange: setReason,
    handleOpenChange,
    handleClose,
    handleSubmit,
    resolveFinalFocus,
  }
}
