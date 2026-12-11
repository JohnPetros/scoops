import type {
  SubscriptionCancellation,
  SubscriptionCancellationCreate,
  SubscriptionCancellationUpdate,
} from '#billing/domain/entities/subscription-cancellation.ts'

export interface SubscriptionCancellationsRepository {
  add(
    subscriptionCancellation: SubscriptionCancellationCreate,
  ): Promise<SubscriptionCancellation>
  findLatestBySubscriptionId(
    subscriptionId: string,
  ): Promise<SubscriptionCancellation | undefined>
  replace(
    subscriptionCancellationId: string,
    changes: SubscriptionCancellationUpdate,
  ): Promise<SubscriptionCancellation>
  removeAll(): Promise<void>
}
