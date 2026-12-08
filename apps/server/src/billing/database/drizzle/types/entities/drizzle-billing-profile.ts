import type { InferSelectModel } from 'drizzle-orm'

import type { billingProfileModel } from '@/billing/database/drizzle/models/billing-profile-model'

export type DrizzleBillingProfile = InferSelectModel<typeof billingProfileModel>
