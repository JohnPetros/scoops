import type { BillingProfile } from '#billing/domain/entities/billing-profile.ts'
import type { BillingProfilesRepository } from '#billing/interfaces/billing-profiles-repository.ts'
import { NotFoundError } from '#shared/domain/errors/index.ts'
import type { UseCase } from '#shared/interfaces/use-case.ts'

type Request = {
  establishmentId: string
}

export class GetBillingProfileUseCase implements UseCase<Request, BillingProfile> {
  constructor(private readonly billingProfilesRepository: BillingProfilesRepository) {}

  async execute({ establishmentId }: Request): Promise<BillingProfile> {
    const profile =
      await this.billingProfilesRepository.findByEstablishmentId(establishmentId)

    if (!profile) throw new NotFoundError('Perfil de faturamento não encontrado.')

    return profile
  }
}
