import type { BillingAccessLevel } from '#billing/domain/structures/billing-access-level.ts'
import type { BillingAccessStatus } from '#billing/domain/structures/billing-access-status.ts'

export type BillingAccess = {
  readonly level: BillingAccessLevel
  readonly status: BillingAccessStatus
}
