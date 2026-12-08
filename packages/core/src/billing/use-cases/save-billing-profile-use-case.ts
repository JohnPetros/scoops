import type { BillingProfile } from '#billing/domain/entities/billing-profile.ts'
import type { BillingAddress } from '#billing/domain/structures/billing-address.ts'
import type { BillingHolderType } from '#billing/domain/structures/billing-holder-type.ts'
import type { BillingDatabase } from '#billing/interfaces/billing-database.ts'
import type { BillingProvider } from '#billing/interfaces/billing-provider.ts'
import type { UseCase } from '#shared/interfaces/use-case.ts'

type Request = {
  establishmentId: string
  holderType: BillingHolderType
  holderName: string
  taxId: string
  billingEmail: string
  phone: string
  address: BillingAddress
}

export class SaveBillingProfileUseCase implements UseCase<Request, BillingProfile> {
  constructor(
    private readonly database: BillingDatabase,
    private readonly billingProvider: BillingProvider,
  ) {}

  async execute(request: Request): Promise<BillingProfile> {
    const { establishmentId, ...fields } = request

    await this.syncProviderCustomer(request)

    return this.database.run(async ({ billingProfilesRepository }) => {
      const profile =
        await billingProfilesRepository.findByEstablishmentId(establishmentId)

      if (!profile) return billingProfilesRepository.add({ establishmentId, ...fields })

      return billingProfilesRepository.replace(establishmentId, fields)
    })
  }

  private async syncProviderCustomer(request: Request): Promise<void> {
    const subscription = await this.database.run(({ subscriptionsRepository }) =>
      subscriptionsRepository.findByEstablishmentId(request.establishmentId),
    )

    if (!subscription?.providerCustomerId) return

    await this.billingProvider.saveCustomer(
      {
        establishmentId: request.establishmentId,
        holderType: request.holderType,
        name: request.holderName,
        taxId: request.taxId,
        email: request.billingEmail,
        phone: request.phone,
        address: request.address,
      },
      subscription.providerCustomerId,
    )
  }
}
