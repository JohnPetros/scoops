import type { InferSelectModel } from 'drizzle-orm'

import type { billingProviderEventModel } from '@/billing/database/drizzle/models/billing-provider-event-model'

export type DrizzleBillingProviderEvent = InferSelectModel<
  typeof billingProviderEventModel
>
