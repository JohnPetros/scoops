import type {
  BillingProfile,
  BillingProfileCreate,
  BillingProfileUpdate,
} from '@scoops/core/billing/domain/entities'
import type { BillingProfilesRepository } from '@scoops/core/billing/interfaces'
import { ConflictError } from '@scoops/core/shared/domain/errors'
import { eq } from 'drizzle-orm'
import { Injectable } from '@nestjs/common'

import { DrizzleBillingProfileMapper } from '@/billing/database/drizzle/mappers/drizzle-billing-profile-mapper'
import { billingProfileModel } from '@/billing/database/drizzle/models/billing-profile-model'
import { DrizzleRepository } from '@/shared/database/drizzle/drizzle-repository'

@Injectable()
export class DrizzleBillingProfilesRepository
  extends DrizzleRepository
  implements BillingProfilesRepository
{
  async add(input: BillingProfileCreate): Promise<BillingProfile> {
    try {
      const now = new Date()
      const [record] = await this.database
        .insert(billingProfileModel)
        .values({
          id: crypto.randomUUID(),
          establishmentId: input.establishmentId,
          holderType: input.holderType,
          holderName: input.holderName,
          taxId: input.taxId,
          billingEmail: input.billingEmail,
          phone: input.phone,
          address: input.address,
          createdAt: now,
          updatedAt: now,
        })
        .returning()

      return DrizzleBillingProfileMapper.toDomain(record)
    } catch (error) {
      throw this.toConflictError(error)
    }
  }

  async findByEstablishmentId(
    establishmentId: string,
  ): Promise<BillingProfile | undefined> {
    const [record] = await this.database
      .select()
      .from(billingProfileModel)
      .where(eq(billingProfileModel.establishmentId, establishmentId))
      .limit(1)

    return record ? DrizzleBillingProfileMapper.toDomain(record) : undefined
  }

  async replace(
    establishmentId: string,
    changes: BillingProfileUpdate,
  ): Promise<BillingProfile> {
    const [record] = await this.database
      .update(billingProfileModel)
      .set({ ...changes, updatedAt: new Date() })
      .where(eq(billingProfileModel.establishmentId, establishmentId))
      .returning()

    if (!record) throw new ConflictError('Os dados de faturamento não foram encontrados.')
    return DrizzleBillingProfileMapper.toDomain(record)
  }

  async removeAll(): Promise<void> {
    await this.database.delete(billingProfileModel)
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
