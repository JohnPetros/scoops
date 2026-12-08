import type { SubscriptionStatus } from '@scoops/core/billing/domain/structures'
import { sql } from 'drizzle-orm'
import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import { billingCheckoutStatusModel } from '@/billing/database/drizzle/models/billing-checkout-status-model'
import { paymentMethodTypeModel } from '@/billing/database/drizzle/models/payment-method-type-model'
import { subscriptionStatusModel } from '@/billing/database/drizzle/models/subscription-status-model'

export const billingCheckoutModel = pgTable(
  'billing_checkouts',
  {
    id: uuid('id').primaryKey(),
    establishmentId: uuid('establishment_id').notNull(),
    paymentMethod: paymentMethodTypeModel('payment_method').notNull(),
    status: billingCheckoutStatusModel('status').notNull(),
    previousSubscriptionStatus: subscriptionStatusModel('previous_subscription_status')
      .$type<typeof SubscriptionStatus.Trial | typeof SubscriptionStatus.Blocked>()
      .notNull(),
    providerCheckoutId: text('provider_checkout_id'),
    providerSubscriptionId: text('provider_subscription_id'),
    providerPaymentId: text('provider_payment_id'),
    url: text('url'),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
    settledAt: timestamp('settled_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [
    uniqueIndex('billing_checkouts_open_establishment_unique')
      .on(table.establishmentId)
      .where(sql`${table.status} = 'open'`),
    uniqueIndex('billing_checkouts_provider_checkout_unique').on(
      table.providerCheckoutId,
    ),
    index('billing_checkouts_provider_subscription_idx').on(table.providerSubscriptionId),
    index('billing_checkouts_establishment_created_at_idx').on(
      table.establishmentId,
      table.createdAt,
    ),
  ],
)
