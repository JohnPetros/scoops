import { beforeEach, describe, expect, it } from 'vitest'
import { mock, type MockProxy } from 'vitest-mock-extended'
import { BillingProfileFaker } from '#billing/domain/entities/fakers/index.ts'
import type { BillingProfilesRepository } from '#billing/interfaces/billing-profiles-repository.ts'
import { GetBillingProfileUseCase } from '#billing/use-cases/get-billing-profile-use-case.ts'
import { NotFoundError } from '#shared/domain/errors/index.ts'

describe('Get Billing Profile Use Case', () => {
  let billingProfilesRepository: MockProxy<BillingProfilesRepository>
  let useCase: GetBillingProfileUseCase

  beforeEach(() => {
    billingProfilesRepository = mock<BillingProfilesRepository>()
    useCase = new GetBillingProfileUseCase(billingProfilesRepository)
  })

  it('returns the billing profile of the shop', async () => {
    const profile = BillingProfileFaker.fake({ establishmentId: 'establishment-id' })
    billingProfilesRepository.findByEstablishmentId.mockResolvedValue(profile)

    await expect(useCase.execute({ establishmentId: 'establishment-id' })).resolves.toBe(
      profile,
    )

    expect(
      billingProfilesRepository.findByEstablishmentId,
    ).toHaveBeenCalledExactlyOnceWith('establishment-id')
  })

  it('fails with a not found error when the shop has no billing data', async () => {
    billingProfilesRepository.findByEstablishmentId.mockResolvedValue(undefined)

    const failure = await useCase
      .execute({ establishmentId: 'establishment-id' })
      .catch((error) => error)

    expect(failure).toBeInstanceOf(NotFoundError)
    expect(failure.message).toBe('Perfil de faturamento não encontrado.')
  })
})
