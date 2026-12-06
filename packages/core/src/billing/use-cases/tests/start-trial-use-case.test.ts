import { beforeEach, describe, expect, it } from 'vitest'
import { mock, type MockProxy } from 'vitest-mock-extended'
import { SubscriptionFaker } from '#billing/domain/entities/fakers/index.ts'
import { TrialStartedEvent } from '#billing/domain/events/trial-started-event.ts'
import type {
  BillingDatabase,
  BillingDatabaseRepositories,
} from '#billing/interfaces/billing-database.ts'
import type { SubscriptionsRepository } from '#billing/interfaces/subscriptions-repository.ts'
import type { TrialEligibilitiesRepository } from '#billing/interfaces/trial-eligibilities-repository.ts'
import type { TrialEmailHashProvider } from '#billing/interfaces/trial-email-hash-provider.ts'
import { StartTrialUseCase } from '#billing/use-cases/start-trial-use-case.ts'
import type { EventsRepository } from '#shared/interfaces/events-repository.ts'

const NOW = new Date('2026-06-01T12:00:00.000Z')
const TRIAL_ENDS_AT = new Date('2026-06-15T12:00:00.000Z')
const request = {
  establishmentId: 'establishment-id',
  email: ' Ana@X.com ',
  startedAt: NOW,
}
const eligibility = {
  id: 'eligibility-id',
  emailHash: 'hash:ana@x.com',
  establishmentId: 'deleted-establishment-id',
  startedAt: new Date('2025-01-01T00:00:00.000Z'),
  endsAt: new Date('2025-01-15T00:00:00.000Z'),
  createdAt: new Date('2025-01-01T00:00:00.000Z'),
}

describe('Start Trial Use Case', () => {
  let database: MockProxy<BillingDatabase>
  let subscriptions: MockProxy<SubscriptionsRepository>
  let eligibilities: MockProxy<TrialEligibilitiesRepository>
  let events: MockProxy<Pick<EventsRepository, 'add'>>
  let hashProvider: MockProxy<TrialEmailHashProvider>
  let useCase: StartTrialUseCase

  beforeEach(() => {
    database = mock<BillingDatabase>()
    subscriptions = mock<SubscriptionsRepository>()
    eligibilities = mock<TrialEligibilitiesRepository>()
    events = mock<Pick<EventsRepository, 'add'>>()
    hashProvider = mock<TrialEmailHashProvider>()
    const repositories = mock<BillingDatabaseRepositories>({
      subscriptionsRepository: subscriptions,
      trialEligibilitiesRepository: eligibilities,
      eventsRepository: events,
    })
    database.run.mockImplementation((operation) => operation(repositories))
    hashProvider.hash.mockImplementation((email) => `hash:${email}`)
    subscriptions.findByEstablishmentId.mockResolvedValue(undefined)
    subscriptions.add.mockImplementation(async (input) =>
      SubscriptionFaker.fake({
        trialStartedAt: undefined,
        trialEndsAt: undefined,
        ...input,
        id: 'subscription-id',
      }),
    )
    eligibilities.findByEmailHash.mockResolvedValue(undefined)
    useCase = new StartTrialUseCase(database, hashProvider)
  })

  it('starts a trial of exactly 14 days for an unused normalized email', async () => {
    const subscription = await useCase.execute(request)

    expect(hashProvider.hash).toHaveBeenCalledExactlyOnceWith('ana@x.com')
    expect(subscriptions.findByEstablishmentId).toHaveBeenCalledWith('establishment-id')
    expect(eligibilities.findByEmailHash).toHaveBeenCalledWith('hash:ana@x.com')
    expect(eligibilities.add).toHaveBeenCalledExactlyOnceWith({
      emailHash: 'hash:ana@x.com',
      establishmentId: 'establishment-id',
      startedAt: NOW,
      endsAt: TRIAL_ENDS_AT,
    })
    expect(subscriptions.add).toHaveBeenCalledExactlyOnceWith({
      establishmentId: 'establishment-id',
      planCode: 'scoops-complete',
      status: 'trial',
      trialStartedAt: NOW,
      trialEndsAt: TRIAL_ENDS_AT,
    })
    expect(events.add).toHaveBeenCalledExactlyOnceWith(
      new TrialStartedEvent({
        establishmentId: 'establishment-id',
        trialStartedAt: NOW,
        trialEndsAt: TRIAL_ENDS_AT,
      }),
    )
    expect(subscription).toMatchObject({ id: 'subscription-id', status: 'trial' })
    expect(database.run).toHaveBeenCalledOnce()
  })

  it('derives both dates from the confirmation instant, even when it is long past', async () => {
    const startedAt = new Date('2026-05-10T08:30:00.000Z')
    const endsAt = new Date('2026-05-24T08:30:00.000Z')

    await useCase.execute({ ...request, startedAt })

    expect(eligibilities.add).toHaveBeenCalledExactlyOnceWith({
      emailHash: 'hash:ana@x.com',
      establishmentId: 'establishment-id',
      startedAt,
      endsAt,
    })
    expect(subscriptions.add).toHaveBeenCalledExactlyOnceWith({
      establishmentId: 'establishment-id',
      planCode: 'scoops-complete',
      status: 'trial',
      trialStartedAt: startedAt,
      trialEndsAt: endsAt,
    })
    expect(events.add).toHaveBeenCalledExactlyOnceWith(
      new TrialStartedEvent({
        establishmentId: 'establishment-id',
        trialStartedAt: startedAt,
        trialEndsAt: endsAt,
      }),
    )
  })

  it('returns the existing subscription and writes nothing on redelivery', async () => {
    const existing = SubscriptionFaker.fake({ establishmentId: 'establishment-id' })
    subscriptions.findByEstablishmentId.mockResolvedValue(existing)
    eligibilities.findByEmailHash.mockResolvedValue(eligibility)

    await expect(useCase.execute(request)).resolves.toBe(existing)

    expect(subscriptions.add).not.toHaveBeenCalled()
    expect(eligibilities.add).not.toHaveBeenCalled()
    expect(events.add).not.toHaveBeenCalled()
  })

  it('blocks a new shop whose email used a trial in an earlier shop', async () => {
    eligibilities.findByEmailHash.mockResolvedValue(eligibility)

    const subscription = await useCase.execute(request)

    expect(eligibilities.findByEmailHash).toHaveBeenCalledWith('hash:ana@x.com')
    expect(subscriptions.add).toHaveBeenCalledExactlyOnceWith({
      establishmentId: 'establishment-id',
      planCode: 'scoops-complete',
      status: 'blocked',
    })
    expect(subscription.status).toBe('blocked')
    expect(subscription.trialStartedAt).toBeUndefined()
    expect(subscription.trialEndsAt).toBeUndefined()
    expect(eligibilities.add).not.toHaveBeenCalled()
    expect(events.add).not.toHaveBeenCalled()
  })

  it('fails without publishing when the subscription cannot be written', async () => {
    const failure = new Error('duplicate establishment')
    subscriptions.add.mockRejectedValue(failure)

    await expect(useCase.execute(request)).rejects.toBe(failure)

    expect(events.add).not.toHaveBeenCalled()
  })
})
