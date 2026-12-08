import type {
  BillingCheckout,
  BillingCheckoutCreate,
  BillingCheckoutUpdate,
} from '@scoops/core/billing/domain/entities'
import { BillingCheckoutStatus } from '@scoops/core/billing/domain/structures'
import type { BillingCheckoutsRepository } from '@scoops/core/billing/interfaces'
import { ConflictError } from '@scoops/core/shared/domain/errors'
import { and, desc, eq } from 'drizzle-orm'
import { Injectable } from '@nestjs/common'

import { DrizzleBillingCheckoutMapper } from '@/billing/database/drizzle/mappers/drizzle-billing-checkout-mapper'
import { billingCheckoutModel } from '@/billing/database/drizzle/models/billing-checkout-model'
import { DrizzleRepository } from '@/shared/database/drizzle/drizzle-repository'

@Injectable()
export class DrizzleBillingCheckoutsRepository
  extends DrizzleRepository
  implements BillingCheckoutsRepository
{
  async add(input: BillingCheckoutCreate): Promise<BillingCheckout> {
    try {
      const now = new Date()
      const [record] = await this.database
        .insert(billingCheckoutModel)
        .values({
          id: crypto.randomUUID(),
          establishmentId: input.establishmentId,
          paymentMethod: input.paymentMethod,
          status: input.status,
          previousSubscriptionStatus: input.previousSubscriptionStatus,
          providerCheckoutId: input.providerCheckoutId ?? null,
          providerSubscriptionId: input.providerSubscriptionId ?? null,
          providerPaymentId: input.providerPaymentId ?? null,
          url: input.url ?? null,
          expiresAt: input.expiresAt,
          settledAt: input.settledAt ?? null,
          createdAt: now,
          updatedAt: now,
        })
        .returning()

      return DrizzleBillingCheckoutMapper.toDomain(record)
    } catch (error) {
      throw this.toConflictError(error)
    }
  }

  async findById(checkoutId: string): Promise<BillingCheckout | undefined> {
    const [record] = await this.database
      .select()
      .from(billingCheckoutModel)
      .where(eq(billingCheckoutModel.id, checkoutId))
      .limit(1)

    return record ? DrizzleBillingCheckoutMapper.toDomain(record) : undefined
  }

  async findOpenByEstablishmentId(
    establishmentId: string,
  ): Promise<BillingCheckout | undefined> {
    const [record] = await this.database
      .select()
      .from(billingCheckoutModel)
      .where(
        and(
          eq(billingCheckoutModel.establishmentId, establishmentId),
          eq(billingCheckoutModel.status, BillingCheckoutStatus.Open),
        ),
      )
      .limit(1)

    return record ? DrizzleBillingCheckoutMapper.toDomain(record) : undefined
  }

  async findLatestByEstablishmentId(
    establishmentId: string,
  ): Promise<BillingCheckout | undefined> {
    const [record] = await this.database
      .select()
      .from(billingCheckoutModel)
      .where(eq(billingCheckoutModel.establishmentId, establishmentId))
      .orderBy(desc(billingCheckoutModel.createdAt))
      .limit(1)

    return record ? DrizzleBillingCheckoutMapper.toDomain(record) : undefined
  }

  async findByProviderCheckoutId(
    providerCheckoutId: string,
  ): Promise<BillingCheckout | undefined> {
    const [record] = await this.database
      .select()
      .from(billingCheckoutModel)
      .where(eq(billingCheckoutModel.providerCheckoutId, providerCheckoutId))
      .limit(1)

    return record ? DrizzleBillingCheckoutMapper.toDomain(record) : undefined
  }

  async findByProviderSubscriptionId(
    providerSubscriptionId: string,
  ): Promise<BillingCheckout | undefined> {
    const [record] = await this.database
      .select()
      .from(billingCheckoutModel)
      .where(eq(billingCheckoutModel.providerSubscriptionId, providerSubscriptionId))
      .orderBy(desc(billingCheckoutModel.createdAt))
      .limit(1)

    return record ? DrizzleBillingCheckoutMapper.toDomain(record) : undefined
  }

  async replace(
    checkoutId: string,
    changes: BillingCheckoutUpdate,
  ): Promise<BillingCheckout> {
    try {
      const [record] = await this.database
        .update(billingCheckoutModel)
        .set({ ...changes, updatedAt: new Date() })
        .where(eq(billingCheckoutModel.id, checkoutId))
        .returning()

      if (!record) throw new ConflictError('A tentativa de pagamento não foi encontrada.')
      return DrizzleBillingCheckoutMapper.toDomain(record)
    } catch (error) {
      throw this.toConflictError(error)
    }
  }

  async removeAll(): Promise<void> {
    await this.database.delete(billingCheckoutModel)
  }

  private toConflictError(error: unknown): unknown {
    if (this.isUniqueViolation(error)) {
      return new ConflictError('A operação no banco de dados entrou em conflito.')
    }
    return error
  }

  private isUniqueViolation(error: unknown): boolean {
    let currentError: unknown = error
    while (currentError && typeof currentError === 'object') {
      if ('code' in currentError && currentError.code === '23505') return true
      if (!('cause' in currentError)) return false
      currentError = currentError.cause
    }
    return false
  }
}
