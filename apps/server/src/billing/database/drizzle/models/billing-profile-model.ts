import type { BillingAddress } from '@scoops/core/billing/domain/structures'
import { jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import { billingHolderTypeModel } from '@/billing/database/drizzle/models/billing-holder-type-model'

export const billingProfileModel = pgTable(
  'billing_profiles',
  {
    id: uuid('id').primaryKey(),
    establishmentId: uuid('establishment_id').notNull(),
    holderType: billingHolderTypeModel('holder_type').notNull(),
    holderName: text('holder_name').notNull(),
    taxId: text('tax_id').notNull(),
    billingEmail: text('billing_email').notNull(),
    phone: text('phone').notNull(),
    address: jsonb('address').$type<BillingAddress>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [
    uniqueIndex('billing_profiles_establishment_unique').on(table.establishmentId),
  ],
)
