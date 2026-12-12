import type { SubscriptionChangeLock } from '@scoops/core/billing/interfaces'
import { Injectable } from '@nestjs/common'
import { and, eq, lte, sql } from 'drizzle-orm'

import { subscriptionChangeLockModel } from '@/billing/database/drizzle/models/subscription-change-lock-model'
import { DrizzleRepository } from '@/shared/database/drizzle/drizzle-repository'

@Injectable()
export class DrizzleSubscriptionChangeLock
  extends DrizzleRepository
  implements SubscriptionChangeLock
{
  async acquire(establishmentId: string, durationInMilliseconds: number) {
    const lockId = crypto.randomUUID()
    // The database clock decides expiry, so server instances cannot disagree about it.
    const expiresAt = sql`now() + ${durationInMilliseconds}::double precision * interval '1 millisecond'`
    const [record] = await this.database
      .insert(subscriptionChangeLockModel)
      .values({ establishmentId, lockId, expiresAt })
      .onConflictDoUpdate({
        target: subscriptionChangeLockModel.establishmentId,
        set: { lockId, expiresAt },
        setWhere: lte(subscriptionChangeLockModel.expiresAt, sql`now()`),
      })
      .returning()

    if (!record) return undefined

    return { release: () => this.remove(establishmentId, lockId) }
  }

  async removeAll(): Promise<void> {
    await this.database.delete(subscriptionChangeLockModel)
  }

  private async remove(establishmentId: string, lockId: string): Promise<void> {
    await this.database
      .delete(subscriptionChangeLockModel)
      .where(
        and(
          eq(subscriptionChangeLockModel.establishmentId, establishmentId),
          eq(subscriptionChangeLockModel.lockId, lockId),
        ),
      )
  }
}
