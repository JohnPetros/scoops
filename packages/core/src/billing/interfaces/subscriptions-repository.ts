import type {
  Subscription,
  SubscriptionCreate,
  SubscriptionUpdate,
} from '#billing/domain/entities/subscription.ts'
import type { SubscriptionStatus } from '#billing/domain/structures/subscription-status.ts'

export interface SubscriptionsRepository {
  add(input: SubscriptionCreate): Promise<Subscription>
  findById(subscriptionId: string): Promise<Subscription | undefined>
  findByEstablishmentId(establishmentId: string): Promise<Subscription | undefined>
  findByProviderSubscriptionId(
    providerSubscriptionId: string,
  ): Promise<Subscription | undefined>
  findByProviderCustomerId(providerCustomerId: string): Promise<Subscription | undefined>
  replace(
    establishmentId: string,
    changes: SubscriptionUpdate,
    options?: { expectedStatus?: SubscriptionStatus },
  ): Promise<Subscription>
  removeAll(): Promise<void>
}
