import { useEffect, useRef } from 'react'
import { ConflictError } from '@scoops/core/shared/domain/errors'

import {
  ASAAS_UNAVAILABLE_RESUME_MESSAGE,
  describeSubscriptionKept,
  SUBSCRIPTION_CHANGE_IN_PROGRESS_MESSAGE,
} from '@/ui/billing/constants/billing-copy'
import { useResumeSubscriptionAction } from '@/ui/billing/hooks/use-resume-subscription-action'

export type UseScheduledCancellationViewParams = {
  accessEndDate: string
  shouldFocusAccessEnd: boolean
  onAccessEndFocused: () => void
  onResumeConflict: () => void
  onResumed: (announcement: string) => void
}

// A conflict about the subscription's state, not about another change still running.
function isStateConflict(error: unknown) {
  return (
    error instanceof ConflictError &&
    error.message !== SUBSCRIPTION_CHANGE_IN_PROGRESS_MESSAGE
  )
}

// A state conflict has no message: the summary read that follows it replaces the view.
function describeResumeError(error: Error | null) {
  if (!error || isStateConflict(error)) return ''

  return error instanceof ConflictError
    ? SUBSCRIPTION_CHANGE_IN_PROGRESS_MESSAGE
    : ASAAS_UNAVAILABLE_RESUME_MESSAGE
}

export function useScheduledCancellationView({
  accessEndDate,
  shouldFocusAccessEnd,
  onAccessEndFocused,
  onResumeConflict,
  onResumed,
}: UseScheduledCancellationViewParams) {
  const { resumeSubscription, resumeSubscriptionError, isResumingSubscription } =
    useResumeSubscriptionAction()
  const accessEndHeadingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (!shouldFocusAccessEnd) return

    accessEndHeadingRef.current?.focus()
    onAccessEndFocused()
  }, [shouldFocusAccessEnd, onAccessEndFocused])

  async function handleResume() {
    if (isResumingSubscription) return

    // A failure stays on the view through `resumeSubscriptionError`.
    const subscription = await resumeSubscription().catch((error: unknown) => {
      if (isStateConflict(error)) onResumeConflict()
    })
    // The renewal returns on the day that was the last day of access.
    if (subscription) onResumed(describeSubscriptionKept(accessEndDate))
  }

  return {
    accessEndHeadingRef,
    alertMessage: describeResumeError(resumeSubscriptionError),
    isResuming: isResumingSubscription,
    handleResume,
  }
}
