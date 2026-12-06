import { pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

export const trialEligibilityModel = pgTable(
  'billing_trial_eligibilities',
  {
    id: uuid('id').primaryKey(),
    emailHash: text('email_hash').notNull(),
    establishmentId: uuid('establishment_id').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true, mode: 'date' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('billing_trial_eligibilities_email_hash_unique').on(table.emailHash),
    uniqueIndex('billing_trial_eligibilities_establishment_unique').on(
      table.establishmentId,
    ),
  ],
)
