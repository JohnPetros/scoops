import type { SubscriptionStatus } from '#billing/domain/structures/subscription-status.ts'

export const BillingAccessPendingStatus = 'pending' as const

export type BillingAccessStatus = SubscriptionStatus | typeof BillingAccessPendingStatus
