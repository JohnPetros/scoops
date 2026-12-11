import type {
  SubscriptionCancellation,
  SubscriptionCancellationCreate,
  SubscriptionCancellationUpdate,
} from '@scoops/core/billing/domain/entities'
import type { SubscriptionCancellationsRepository } from '@scoops/core/billing/interfaces'
import { ConflictError } from '@scoops/core/shared/domain/errors'
import { desc, eq } from 'drizzle-orm'
import { Injectable } from '@nestjs/common'

import { DrizzleSubscriptionCancellationMapper } from '@/billing/database/drizzle/mappers/drizzle-subscription-cancellation-mapper'
import { subscriptionCancellationModel } from '@/billing/database/drizzle/models/subscription-cancellation-model'
import { DrizzleRepository } from '@/shared/database/drizzle/drizzle-repository'

@Injectable()
export class DrizzleSubscriptionCancellationsRepository
  extends DrizzleRepository
  implements SubscriptionCancellationsRepository
{
  async add(
    subscriptionCancellation: SubscriptionCancellationCreate,
  ): Promise<SubscriptionCancellation> {
    const now = new Date()
    const [record] = await this.database
      .insert(subscriptionCancellationModel)
      .values({
        id: crypto.randomUUID(),
        subscriptionId: subscriptionCancellation.subscriptionId,
        establishmentId: subscriptionCancellation.establishmentId,
        requestedByUserId: subscriptionCancellation.requestedByUserId,
        requestedByName: subscriptionCancellation.requestedByName,
        reason: subscriptionCancellation.reason ?? null,
        requestedAt: subscriptionCancellation.requestedAt,
        accessEndsAt: subscriptionCancellation.accessEndsAt,
        removedProviderPaymentIds: [
          ...subscriptionCancellation.removedProviderPaymentIds,
        ],
        createdAt: now,
        updatedAt: now,
      })
      .returning()

    return DrizzleSubscriptionCancellationMapper.toDomain(record)
  }

  async findLatestBySubscriptionId(
    subscriptionId: string,
  ): Promise<SubscriptionCancellation | undefined> {
    const [record] = await this.database
      .select()
      .from(subscriptionCancellationModel)
      .where(eq(subscriptionCancellationModel.subscriptionId, subscriptionId))
      .orderBy(desc(subscriptionCancellationModel.requestedAt))
      .limit(1)

    return record ? DrizzleSubscriptionCancellationMapper.toDomain(record) : undefined
  }

  async replace(
    subscriptionCancellationId: string,
    changes: SubscriptionCancellationUpdate,
  ): Promise<SubscriptionCancellation> {
    const [record] = await this.database
      .update(subscriptionCancellationModel)
      .set({ ...changes, updatedAt: new Date() })
      .where(eq(subscriptionCancellationModel.id, subscriptionCancellationId))
      .returning()

    if (!record) {
      throw new ConflictError('O cancelamento da assinatura não foi encontrado.')
    }
    return DrizzleSubscriptionCancellationMapper.toDomain(record)
  }

  async removeAll(): Promise<void> {
    await this.database.delete(subscriptionCancellationModel)
  }
}
