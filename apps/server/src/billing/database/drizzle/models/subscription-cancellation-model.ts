import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

import { subscriptionCancellationReasonModel } from '@/billing/database/drizzle/models/subscription-cancellation-reason-model'

export const subscriptionCancellationModel = pgTable(
  'billing_subscription_cancellations',
  {
    id: uuid('id').primaryKey(),
    subscriptionId: uuid('subscription_id').notNull(),
    establishmentId: uuid('establishment_id').notNull(),
    requestedByUserId: uuid('requested_by_user_id').notNull(),
    requestedByName: text('requested_by_name').notNull(),
    reason: subscriptionCancellationReasonModel('reason'),
    requestedAt: timestamp('requested_at', {
      withTimezone: true,
      mode: 'date',
    }).notNull(),
    accessEndsAt: timestamp('access_ends_at', {
      withTimezone: true,
      mode: 'date',
    }).notNull(),
    removedProviderPaymentIds: text('removed_provider_payment_ids')
      .array()
      .notNull()
      .default([]),
    resumedAt: timestamp('resumed_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('billing_subscription_cancellations_subscription_requested_idx').on(
      table.subscriptionId,
      table.requestedAt.desc().nullsFirst(),
    ),
  ],
)
