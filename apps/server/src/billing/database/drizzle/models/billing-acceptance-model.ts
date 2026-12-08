import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const billingAcceptanceModel = pgTable(
  'billing_acceptances',
  {
    id: uuid('id').primaryKey(),
    establishmentId: uuid('establishment_id').notNull(),
    userId: uuid('user_id').notNull(),
    termsVersion: text('terms_version').notNull(),
    privacyVersion: text('privacy_version').notNull(),
    ipAddress: text('ip_address').notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [
    index('billing_acceptances_establishment_accepted_at_idx').on(
      table.establishmentId,
      table.acceptedAt,
    ),
  ],
)
