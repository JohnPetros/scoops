import type { SubscriptionSummary } from '@scoops/core/billing/domain/structures'
import { AppError } from '@scoops/core/shared/domain/errors'
import { subscriptionSummaryResponseSchema } from '@scoops/validation'

type CancellationResponse = {
  requestedAt: string
  requestedByName: string
  accessEndsAt: string
}

function mapCancellation(cancellation?: CancellationResponse) {
  if (!cancellation) return undefined

  return {
    requestedAt: new Date(cancellation.requestedAt),
    requestedByName: cancellation.requestedByName,
    accessEndsAt: new Date(cancellation.accessEndsAt),
  }
}

export const subscriptionSummaryMapper = (value: unknown): SubscriptionSummary => {
  const result = subscriptionSummaryResponseSchema.safeParse(value)
  if (!result.success) throw new AppError('A resposta da assinatura é inválida.')

  const {
    trialStartedAt,
    trialEndsAt,
    currentPeriodStartedAt,
    currentPeriodEndsAt,
    latestCheckout,
    cancellation,
    ...summary
  } = result.data

  return {
    ...summary,
    trialStartedAt: trialStartedAt ? new Date(trialStartedAt) : undefined,
    trialEndsAt: trialEndsAt ? new Date(trialEndsAt) : undefined,
    currentPeriodStartedAt: currentPeriodStartedAt
      ? new Date(currentPeriodStartedAt)
      : undefined,
    currentPeriodEndsAt: currentPeriodEndsAt ? new Date(currentPeriodEndsAt) : undefined,
    latestCheckout: latestCheckout
      ? { ...latestCheckout, expiresAt: new Date(latestCheckout.expiresAt) }
      : undefined,
    cancellation: mapCancellation(cancellation),
  }
}
