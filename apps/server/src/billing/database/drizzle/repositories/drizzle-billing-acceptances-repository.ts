import type {
  BillingAcceptance,
  BillingAcceptanceCreate,
} from '@scoops/core/billing/domain/entities'
import type { BillingAcceptancesRepository } from '@scoops/core/billing/interfaces'
import { desc, eq } from 'drizzle-orm'
import { Injectable } from '@nestjs/common'

import { DrizzleBillingAcceptanceMapper } from '@/billing/database/drizzle/mappers/drizzle-billing-acceptance-mapper'
import { billingAcceptanceModel } from '@/billing/database/drizzle/models/billing-acceptance-model'
import { DrizzleRepository } from '@/shared/database/drizzle/drizzle-repository'

@Injectable()
export class DrizzleBillingAcceptancesRepository
  extends DrizzleRepository
  implements BillingAcceptancesRepository
{
  async add(input: BillingAcceptanceCreate): Promise<BillingAcceptance> {
    const [record] = await this.database
      .insert(billingAcceptanceModel)
      .values({
        id: crypto.randomUUID(),
        establishmentId: input.establishmentId,
        userId: input.userId,
        termsVersion: input.termsVersion,
        privacyVersion: input.privacyVersion,
        ipAddress: input.ipAddress,
        acceptedAt: input.acceptedAt,
      })
      .returning()

    return DrizzleBillingAcceptanceMapper.toDomain(record)
  }

  async findLatestByEstablishmentId(
    establishmentId: string,
  ): Promise<BillingAcceptance | undefined> {
    const [record] = await this.database
      .select()
      .from(billingAcceptanceModel)
      .where(eq(billingAcceptanceModel.establishmentId, establishmentId))
      .orderBy(desc(billingAcceptanceModel.acceptedAt))
      .limit(1)

    return record ? DrizzleBillingAcceptanceMapper.toDomain(record) : undefined
  }

  async removeAll(): Promise<void> {
    await this.database.delete(billingAcceptanceModel)
  }
}
