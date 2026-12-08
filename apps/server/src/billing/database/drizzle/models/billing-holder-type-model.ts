import {
  BillingHolderType,
  type BillingHolderType as BillingHolderTypeValue,
} from '@scoops/core/billing/domain/structures'
import { pgEnum } from 'drizzle-orm/pg-core'

export const billingHolderTypeModel = pgEnum(
  'billing_holder_type',
  Object.values(BillingHolderType) as [
    BillingHolderTypeValue,
    ...BillingHolderTypeValue[],
  ],
)
