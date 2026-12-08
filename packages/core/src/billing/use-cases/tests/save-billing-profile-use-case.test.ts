import { beforeEach, describe, expect, it } from 'vitest'
import { mock, type MockProxy } from 'vitest-mock-extended'
import {
  BillingProfileFaker,
  SubscriptionFaker,
} from '#billing/domain/entities/fakers/index.ts'
import { BillingHolderType } from '#billing/domain/structures/billing-holder-type.ts'
import type {
  BillingDatabase,
  BillingDatabaseRepositories,
} from '#billing/interfaces/billing-database.ts'
import type { BillingProfilesRepository } from '#billing/interfaces/billing-profiles-repository.ts'
import type { BillingProvider } from '#billing/interfaces/billing-provider.ts'
import type { SubscriptionsRepository } from '#billing/interfaces/subscriptions-repository.ts'
import { SaveBillingProfileUseCase } from '#billing/use-cases/save-billing-profile-use-case.ts'
import { BadRequestError, ServiceUnavailableError } from '#shared/domain/errors/index.ts'

const fields = BillingProfileFaker.fake({
  holderType: BillingHolderType.Individual,
  holderName: 'Ana Souza',
  taxId: '12345678909',
  billingEmail: 'ana@example.com',
  phone: '11987654321',
})
const request = {
  establishmentId: 'establishment-id',
  holderType: fields.holderType,
  holderName: fields.holderName,
  taxId: fields.taxId,
  billingEmail: fields.billingEmail,
  phone: fields.phone,
  address: fields.address,
}
const { establishmentId, ...changes } = request
const providerCustomer = {
  establishmentId: 'establishment-id',
  holderType: fields.holderType,
  name: fields.holderName,
  taxId: fields.taxId,
  email: fields.billingEmail,
  phone: fields.phone,
  address: fields.address,
}

describe('Save Billing Profile Use Case', () => {
  let database: MockProxy<BillingDatabase>
  let profiles: MockProxy<BillingProfilesRepository>
  let subscriptions: MockProxy<SubscriptionsRepository>
  let billingProvider: MockProxy<BillingProvider>
  let useCase: SaveBillingProfileUseCase

  beforeEach(() => {
    database = mock<BillingDatabase>()
    profiles = mock<BillingProfilesRepository>()
    subscriptions = mock<SubscriptionsRepository>()
    billingProvider = mock<BillingProvider>()
    const repositories = mock<BillingDatabaseRepositories>({
      billingProfilesRepository: profiles,
      subscriptionsRepository: subscriptions,
    })
    database.run.mockImplementation((operation) => operation(repositories))
    subscriptions.findByEstablishmentId.mockResolvedValue(
      SubscriptionFaker.fake({ establishmentId }),
    )
    profiles.findByEstablishmentId.mockResolvedValue(undefined)
    useCase = new SaveBillingProfileUseCase(database, billingProvider)
  })

  it('adds the first billing profile without calling the provider', async () => {
    const added = BillingProfileFaker.fake({ establishmentId })
    profiles.add.mockResolvedValue(added)

    await expect(useCase.execute(request)).resolves.toBe(added)

    expect(subscriptions.findByEstablishmentId).toHaveBeenCalledExactlyOnceWith(
      'establishment-id',
    )
    expect(profiles.add).toHaveBeenCalledExactlyOnceWith(request)
    expect(profiles.replace).not.toHaveBeenCalled()
    expect(billingProvider.saveCustomer).not.toHaveBeenCalled()
  })

  it('adds the first billing profile of a shop that has no subscription', async () => {
    subscriptions.findByEstablishmentId.mockResolvedValue(undefined)

    await useCase.execute(request)

    expect(profiles.add).toHaveBeenCalledExactlyOnceWith(request)
    expect(billingProvider.saveCustomer).not.toHaveBeenCalled()
  })

  it('replaces the existing billing profile', async () => {
    const replaced = BillingProfileFaker.fake({ establishmentId, ...changes })
    profiles.findByEstablishmentId.mockResolvedValue(
      BillingProfileFaker.fake({ establishmentId }),
    )
    profiles.replace.mockResolvedValue(replaced)

    await expect(useCase.execute(request)).resolves.toBe(replaced)

    expect(profiles.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', changes)
    expect(profiles.add).not.toHaveBeenCalled()
    expect(billingProvider.saveCustomer).not.toHaveBeenCalled()
  })

  it('updates the Asaas customer before it replaces the profile', async () => {
    subscriptions.findByEstablishmentId.mockResolvedValue(
      SubscriptionFaker.fake({ establishmentId, providerCustomerId: 'cus_123' }),
    )
    billingProvider.saveCustomer.mockResolvedValue('cus_123')
    profiles.findByEstablishmentId.mockResolvedValue(
      BillingProfileFaker.fake({ establishmentId }),
    )

    await useCase.execute(request)

    expect(billingProvider.saveCustomer).toHaveBeenCalledExactlyOnceWith(
      providerCustomer,
      'cus_123',
    )
    expect(billingProvider.saveCustomer.mock.invocationCallOrder[0]).toBeLessThan(
      profiles.replace.mock.invocationCallOrder[0] as number,
    )
    expect(profiles.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', changes)
    expect(subscriptions.replace).not.toHaveBeenCalled()
  })

  it('stores the new Asaas customer id when Asaas recreated the customer', async () => {
    subscriptions.findByEstablishmentId.mockResolvedValue(
      SubscriptionFaker.fake({ establishmentId, providerCustomerId: 'cus_stale' }),
    )
    billingProvider.saveCustomer.mockResolvedValue('cus_recreated')

    await useCase.execute(request)

    expect(billingProvider.saveCustomer).toHaveBeenCalledExactlyOnceWith(
      providerCustomer,
      'cus_stale',
    )
    expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
      providerCustomerId: 'cus_recreated',
    })
    expect(billingProvider.saveCustomer.mock.invocationCallOrder[0]).toBeLessThan(
      subscriptions.replace.mock.invocationCallOrder[0] as number,
    )
    expect(profiles.add).toHaveBeenCalledExactlyOnceWith(request)
  })

  it('updates the Asaas customer before it adds a profile', async () => {
    subscriptions.findByEstablishmentId.mockResolvedValue(
      SubscriptionFaker.fake({ establishmentId, providerCustomerId: 'cus_123' }),
    )
    billingProvider.saveCustomer.mockResolvedValue('cus_123')

    await useCase.execute(request)

    expect(billingProvider.saveCustomer.mock.invocationCallOrder[0]).toBeLessThan(
      profiles.add.mock.invocationCallOrder[0] as number,
    )
    expect(profiles.add).toHaveBeenCalledExactlyOnceWith(request)
  })

  it.each([
    ['unavailable', new ServiceUnavailableError()],
    ['refuses the data', new BadRequestError('O Asaas não aceitou esses dados.')],
  ])('saves nothing when Asaas %s', async (_, failure) => {
    subscriptions.findByEstablishmentId.mockResolvedValue(
      SubscriptionFaker.fake({ establishmentId, providerCustomerId: 'cus_123' }),
    )
    billingProvider.saveCustomer.mockRejectedValue(failure)

    await expect(useCase.execute(request)).rejects.toBe(failure)

    expect(profiles.add).not.toHaveBeenCalled()
    expect(profiles.replace).not.toHaveBeenCalled()
    expect(subscriptions.replace).not.toHaveBeenCalled()
    expect(profiles.findByEstablishmentId).not.toHaveBeenCalled()
  })
})
