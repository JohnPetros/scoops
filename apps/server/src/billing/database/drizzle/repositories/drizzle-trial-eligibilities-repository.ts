import type {
  TrialEligibility,
  TrialEligibilityCreate,
} from '@scoops/core/billing/domain/entities'
import type { TrialEligibilitiesRepository } from '@scoops/core/billing/interfaces'
import { eq } from 'drizzle-orm'
import { Injectable } from '@nestjs/common'

import { DrizzleTrialEligibilityMapper } from '@/billing/database/drizzle/mappers/drizzle-trial-eligibility-mapper'
import { trialEligibilityModel } from '@/billing/database/drizzle/models/trial-eligibility-model'
import { DrizzleRepository } from '@/shared/database/drizzle/drizzle-repository'

@Injectable()
export class DrizzleTrialEligibilitiesRepository
  extends DrizzleRepository
  implements TrialEligibilitiesRepository
{
  async add(input: TrialEligibilityCreate): Promise<TrialEligibility> {
    const [record] = await this.database
      .insert(trialEligibilityModel)
      .values(this.toRecord(input))
      .returning()

    return DrizzleTrialEligibilityMapper.toDomain(record)
  }

  async addMany(eligibilities: TrialEligibilityCreate[]): Promise<TrialEligibility[]> {
    if (eligibilities.length === 0) return []

    const records = await this.database
      .insert(trialEligibilityModel)
      .values(eligibilities.map((eligibility) => this.toRecord(eligibility)))
      .returning()

    return records.map(DrizzleTrialEligibilityMapper.toDomain)
  }

  async findByEmailHash(emailHash: string): Promise<TrialEligibility | undefined> {
    const [record] = await this.database
      .select()
      .from(trialEligibilityModel)
      .where(eq(trialEligibilityModel.emailHash, emailHash))
      .limit(1)

    return record ? DrizzleTrialEligibilityMapper.toDomain(record) : undefined
  }

  async removeAll(): Promise<void> {
    await this.database.delete(trialEligibilityModel)
  }

  private toRecord(input: TrialEligibilityCreate) {
    return {
      id: crypto.randomUUID(),
      emailHash: input.emailHash,
      establishmentId: input.establishmentId,
      startedAt: input.startedAt,
      endsAt: input.endsAt,
    }
  }
}
