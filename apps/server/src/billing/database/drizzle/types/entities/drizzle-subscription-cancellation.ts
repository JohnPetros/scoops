import type { InferSelectModel } from 'drizzle-orm'

import type { subscriptionCancellationModel } from '@/billing/database/drizzle/models/subscription-cancellation-model'

export type DrizzleSubscriptionCancellation = InferSelectModel<
  typeof subscriptionCancellationModel
>
