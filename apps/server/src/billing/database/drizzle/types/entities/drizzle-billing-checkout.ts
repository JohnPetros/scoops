import type { InferSelectModel } from 'drizzle-orm'

import type { billingCheckoutModel } from '@/billing/database/drizzle/models/billing-checkout-model'

export type DrizzleBillingCheckout = InferSelectModel<typeof billingCheckoutModel>
