import { pgTable, timestamp, uuid } from 'drizzle-orm/pg-core'

export const subscriptionChangeLockModel = pgTable('billing_subscription_change_locks', {
  establishmentId: uuid('establishment_id').primaryKey(),
  lockId: uuid('lock_id').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
})
