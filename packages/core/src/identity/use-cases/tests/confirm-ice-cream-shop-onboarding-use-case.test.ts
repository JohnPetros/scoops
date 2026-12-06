import { mock, type MockProxy } from 'vitest-mock-extended'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  EstablishmentFaker,
  UserFaker,
  UserRegistrationAttemptFaker,
} from '#identity/domain/entities/fakers/index.ts'
import { OnboardingExpiredError } from '#identity/domain/errors/onboarding-expired-error.ts'
import { EstablishmentActivatedEvent } from '#identity/domain/events/establishment-activated-event.ts'
import type {
  IdentityDatabase,
  IdentityDatabaseRepositories,
} from '#identity/interfaces/identity-database.ts'
import type { EstablishmentsRepository } from '#identity/interfaces/establishments-repository.ts'
import type { RegistrationAttemptsRepository } from '#identity/interfaces/registration-attempts-repository.ts'
import type { UsersRepository } from '#identity/interfaces/users-repository.ts'
import type { OnboardingIdentityProvider } from '#identity/interfaces/onboarding-identity-provider.ts'
import { ConfirmIceCreamShopOnboardingUseCase } from '#identity/use-cases/confirm-ice-cream-shop-onboarding-use-case.ts'
import { NotFoundError } from '#shared/domain/errors/not-found-error.ts'
import type { EventsRepository } from '#shared/interfaces/events-repository.ts'

const NOW = new Date('2026-01-02T00:00:00.000Z')
const request = { confirmationToken: 'confirmation' }

function createAttempt(
  overrides: Parameters<typeof UserRegistrationAttemptFaker.fake>[0] = {},
) {
  return UserRegistrationAttemptFaker.fake({
    userId: 'subject',
    establishmentId: 'establishment-id',
    email: 'maria@example.com',
    confirmationTokenHash: 'confirmation-hash',
    status: 'pending',
    expiresAt: new Date(NOW.getTime() + 1),
    ...overrides,
  })
}

describe('Confirm Ice Cream Shop Onboarding Use Case', () => {
  let database: MockProxy<IdentityDatabase>
  let attempts: MockProxy<RegistrationAttemptsRepository>
  let establishments: MockProxy<EstablishmentsRepository>
  let users: MockProxy<UsersRepository>
  let provider: MockProxy<OnboardingIdentityProvider>
  let events: MockProxy<EventsRepository>
  let scope: IdentityDatabaseRepositories
  let useCase: ConfirmIceCreamShopOnboardingUseCase
  beforeEach(() => {
    database = mock<IdentityDatabase>()
    attempts = mock<RegistrationAttemptsRepository>()
    establishments = mock<EstablishmentsRepository>()
    users = mock<UsersRepository>()
    provider = mock<OnboardingIdentityProvider>()
    events = mock<EventsRepository>()
    scope = {
      registrationAttemptsRepository: attempts,
      establishmentsRepository: establishments,
      usersRepository: users,
      eventsRepository: events,
    }
    database.run.mockImplementation((operation) => operation(scope))
    const user = UserFaker.fake({
      id: 'subject',
      status: 'pending',
      establishmentId: 'establishment-id',
      email: 'maria@example.com',
    })
    const attempt = createAttempt()
    users.findByProviderSubject.mockResolvedValue(user)
    provider.inspectOnboardingConfirmation.mockResolvedValue({
      id: 'subject',
      email: 'maria@example.com',
    })
    provider.completeOnboardingConfirmation.mockResolvedValue({
      id: 'subject',
      email: 'maria@example.com',
    })
    attempts.findByUserId.mockResolvedValue(attempt)
    establishments.findById.mockResolvedValue(
      EstablishmentFaker.fake({ id: 'establishment-id', status: 'pending' }),
    )
    establishments.replace.mockImplementation(async (id, changes) => ({
      ...EstablishmentFaker.fake({ id }),
      ...changes,
    }))
    users.replace.mockImplementation(async (establishmentId, id, changes) => ({
      ...user,
      establishmentId,
      id,
      ...changes,
    }))
    attempts.replace.mockImplementation(async (id, changes) => ({
      ...attempt,
      id,
      ...changes,
    }))
    useCase = new ConfirmIceCreamShopOnboardingUseCase(
      database,
      { now: () => NOW },
      provider,
    )
  })
  it('activates the establishment, Manager and attempt in one database callback', async () => {
    await expect(useCase.execute(request)).resolves.toEqual({
      id: 'subject',
      email: 'maria@example.com',
    })
    expect(provider.inspectOnboardingConfirmation).toHaveBeenCalledWith('confirmation')
    expect(users.findByProviderSubject).toHaveBeenCalledWith('subject')
    expect(attempts.findByUserId).toHaveBeenCalledWith('subject')
    expect(establishments.findById).toHaveBeenCalledWith('establishment-id')
    expect(establishments.replace).toHaveBeenCalledWith(expect.any(String), {
      status: 'active',
      activatedAt: NOW,
      updatedAt: NOW,
    })
    expect(users.replace).toHaveBeenCalledWith('establishment-id', 'subject', {
      status: 'active',
      updatedAt: NOW,
    })
    expect(attempts.replace).toHaveBeenCalledWith(expect.any(String), {
      status: 'confirmed',
      updatedAt: NOW,
    })
    expect(provider.completeOnboardingConfirmation).toHaveBeenCalledWith('confirmation')
    expect(database.run).toHaveBeenCalledOnce()
  })
  it('records one activation event with the first Manager email', async () => {
    establishments.findById.mockResolvedValue(
      EstablishmentFaker.fake({ id: 'establishment-id', status: 'pending' }),
    )

    await useCase.execute(request)

    expect(events.add).toHaveBeenCalledExactlyOnceWith(
      new EstablishmentActivatedEvent({
        establishmentId: 'establishment-id',
        status: 'active',
        activatedAt: NOW,
        firstManagerEmail: 'maria@example.com',
      }),
    )
  })
  it('matches the provider email regardless of case and surrounding spaces', async () => {
    provider.inspectOnboardingConfirmation.mockResolvedValue({
      id: 'subject',
      email: ' Maria@Example.com ',
    })

    await useCase.execute(request)

    expect(events.add).toHaveBeenCalledOnce()
  })
  it('is idempotent for a confirmed attempt and records no activation event', async () => {
    attempts.findByUserId.mockResolvedValue(createAttempt({ status: 'confirmed' }))

    await expect(useCase.execute(request)).resolves.toEqual({
      id: 'subject',
      email: 'maria@example.com',
    })
    expect(establishments.replace).not.toHaveBeenCalled()
    expect(events.add).not.toHaveBeenCalled()
  })
  it('rejects an unknown confirmation token before opening a transaction', async () => {
    provider.inspectOnboardingConfirmation.mockResolvedValue(undefined as never)

    const confirmation = useCase.execute(request)

    await expect(confirmation).rejects.toBeInstanceOf(NotFoundError)
    await expect(confirmation).rejects.toMatchObject({
      message: 'Cadastro não encontrado.',
    })
    expect(database.run).not.toHaveBeenCalled()
    expect(provider.completeOnboardingConfirmation).not.toHaveBeenCalled()
  })
  it.each([
    [
      'the user is unknown',
      () => users.findByProviderSubject.mockResolvedValue(undefined),
    ],
    [
      'the user has another email',
      () =>
        users.findByProviderSubject.mockResolvedValue(
          UserFaker.fake({ id: 'subject', email: 'other@example.com' }),
        ),
    ],
    ['the attempt is missing', () => attempts.findByUserId.mockResolvedValue(undefined)],
    [
      'the attempt is cancelled',
      () =>
        attempts.findByUserId.mockResolvedValue(createAttempt({ status: 'cancelled' })),
    ],
    [
      'the establishment is missing',
      () => establishments.findById.mockResolvedValue(undefined),
    ],
  ])('rejects without activating when %s', async (_, arrange) => {
    arrange()

    await expect(useCase.execute(request)).rejects.toThrow('Cadastro não encontrado.')
    expect(establishments.replace).not.toHaveBeenCalled()
    expect(events.add).not.toHaveBeenCalled()
    expect(provider.completeOnboardingConfirmation).not.toHaveBeenCalled()
  })
  it('rejects an attempt that expires at the confirmation instant', async () => {
    attempts.findByUserId.mockResolvedValue(createAttempt({ expiresAt: NOW }))

    await expect(useCase.execute(request)).rejects.toThrow(OnboardingExpiredError)
    expect(establishments.replace).not.toHaveBeenCalled()
    expect(events.add).not.toHaveBeenCalled()
  })
})
