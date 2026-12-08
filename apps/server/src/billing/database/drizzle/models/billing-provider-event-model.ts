import { pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import { billingProviderEventTypeModel } from '@/billing/database/drizzle/models/billing-provider-event-type-model'

export const billingProviderEventModel = pgTable(
  'billing_provider_events',
  {
    id: uuid('id').primaryKey(),
    providerEventId: text('provider_event_id').notNull(),
    providerEventType: text('provider_event_type').notNull(),
    type: billingProviderEventTypeModel('type').notNull(),
    establishmentId: uuid('establishment_id'),
    providerCheckoutId: text('provider_checkout_id'),
    providerPaymentId: text('provider_payment_id'),
    providerSubscriptionId: text('provider_subscription_id'),
    providerCustomerId: text('provider_customer_id'),
    occurredAt: timestamp('occurred_at', { withTimezone: true, mode: 'date' }).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true, mode: 'date' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('billing_provider_events_provider_event_unique').on(
      table.providerEventId,
    ),
  ],
)
