import type { BillingProviderEvent } from '@scoops/core/billing/domain/structures'
import type { BillingProviderEventsRepository } from '@scoops/core/billing/interfaces'
import { Injectable } from '@nestjs/common'

import { DrizzleBillingProviderEventMapper } from '@/billing/database/drizzle/mappers/drizzle-billing-provider-event-mapper'
import { billingProviderEventModel } from '@/billing/database/drizzle/models/billing-provider-event-model'
import { DrizzleRepository } from '@/shared/database/drizzle/drizzle-repository'

@Injectable()
export class DrizzleBillingProviderEventsRepository
  extends DrizzleRepository
  implements BillingProviderEventsRepository
{
  async add(
    event: BillingProviderEvent & { establishmentId?: string },
  ): Promise<boolean> {
    const inserted = await this.database
      .insert(billingProviderEventModel)
      .values(DrizzleBillingProviderEventMapper.toRecord(event))
      .onConflictDoNothing({ target: billingProviderEventModel.providerEventId })
      .returning({ id: billingProviderEventModel.id })

    return inserted.length > 0
  }

  async removeAll(): Promise<void> {
    await this.database.delete(billingProviderEventModel)
  }
}
