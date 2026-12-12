import type { Entity } from '#shared/domain/entities/entity.ts'
import type { SubscriptionCancellationReason } from '#billing/domain/structures/subscription-cancellation-reason.ts'

export type SubscriptionCancellation = Entity & {
  subscriptionId: string
  establishmentId: string
  requestedByUserId: string
  requestedByName: string
  reason?: SubscriptionCancellationReason
  requestedAt: Date
  accessEndsAt: Date
  removedProviderPaymentIds: readonly string[]
  resumedAt?: Date
  createdAt: Date
  updatedAt: Date
}

export type SubscriptionCancellationCreate = Omit<
  SubscriptionCancellation,
  'id' | 'resumedAt' | 'createdAt' | 'updatedAt'
>

export type SubscriptionCancellationUpdate = Partial<
  Pick<SubscriptionCancellation, 'resumedAt'>
>
