import {
  BillingProviderEventType,
  type BillingProviderEventType as BillingProviderEventTypeValue,
} from '@scoops/core/billing/domain/structures'
import { pgEnum } from 'drizzle-orm/pg-core'

export const billingProviderEventTypeModel = pgEnum(
  'billing_provider_event_type',
  Object.values(BillingProviderEventType) as [
    BillingProviderEventTypeValue,
    ...BillingProviderEventTypeValue[],
  ],
)
