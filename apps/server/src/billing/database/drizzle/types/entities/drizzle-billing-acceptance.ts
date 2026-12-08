import type { InferSelectModel } from 'drizzle-orm'

import type { billingAcceptanceModel } from '@/billing/database/drizzle/models/billing-acceptance-model'

export type DrizzleBillingAcceptance = InferSelectModel<typeof billingAcceptanceModel>
