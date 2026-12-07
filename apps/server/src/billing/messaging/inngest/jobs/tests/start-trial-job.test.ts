import { createHash } from 'node:crypto'

import { TrialStartedEvent } from '@scoops/core/billing/domain/events'
import { EstablishmentActivatedEvent } from '@scoops/core/identity/domain/events'
import { EstablishmentStatus } from '@scoops/core/identity/domain/structures'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { BillingModuleFixture } from '@/billing/fixtures/billing-module-fixture'
import { StartTrialJob } from '@/billing/messaging/inngest/jobs/start-trial-job'

const HOUR_IN_MILLISECONDS = 60 * 60 * 1000
const TRIAL_DURATION_IN_MILLISECONDS = 14 * 24 * HOUR_IN_MILLISECONDS
const NORMALIZED_EMAIL = 'ana@example.com'
// HMAC-SHA-256 of NORMALIZED_EMAIL under the Server CI secret, computed with openssl:
// printf 'ana@example.com' | openssl dgst -sha256 -hmac "$SECRET"
const NORMALIZED_EMAIL_HMAC =
  '8b23495212488121a2f4c8e83934e92f055559f1b087fda32f28b79ad3e383f5'

describe('Start Trial Job', () => {
  let fixture: BillingModuleFixture

  beforeAll(async () => {
    fixture = await BillingModuleFixture.register({ inngestJob: StartTrialJob })
  })

  beforeEach(async () => fixture.resetDatabase())
  afterEach(async () => fixture.restoreTrialEligibilityWrites())
  afterAll(async () => fixture?.close())

  function activate(
    establishmentId: string,
    firstManagerEmail: string,
    activatedAt = fixture.datetimeProvider.now(),
  ) {
    const event = new EstablishmentActivatedEvent({
      establishmentId,
      status: EstablishmentStatus.Active,
      activatedAt,
      firstManagerEmail,
    })

    return fixture.runInngest({ name: event.name, data: event.payload })
  }

  it('registers one run per shop for the activation event', () => {
    expect(fixture.inngestFunctionOptions).toMatchObject({
      id: StartTrialJob.ID,
      concurrency: { limit: 1, key: 'event.data.establishmentId' },
    })
    expect(fixture.inngestFunctionOptions.triggers).toEqual([
      expect.objectContaining({ event: EstablishmentActivatedEvent._NAME }),
    ])
  })

  it('starts a 14-day trial and stores only the keyed hash of the email', async () => {
    const establishmentId = fixture.idProvider.generate()

    const run = await activate(establishmentId, 'Ana@Example.com')

    expect(run.status.toLowerCase()).toBe('completed')
    expect(run.function?.id).toBe(StartTrialJob.ID)
    const subscription =
      await fixture.subscriptions.findByEstablishmentId(establishmentId)
    expect(subscription).toMatchObject({ planCode: 'scoops-complete', status: 'trial' })
    const trialStartedAt = subscription?.trialStartedAt
    const trialEndsAt = subscription?.trialEndsAt
    expect(Number(trialEndsAt) - Number(trialStartedAt)).toBe(
      TRIAL_DURATION_IN_MILLISECONDS,
    )

    const eligibilities = await fixture.findTrialEligibilityRows()
    expect(eligibilities).toEqual([
      {
        id: expect.any(String),
        emailHash: NORMALIZED_EMAIL_HMAC,
        establishmentId,
        startedAt: trialStartedAt,
        endsAt: trialEndsAt,
        createdAt: expect.any(Date),
      },
    ])
    expect(eligibilities[0]?.emailHash).not.toBe(
      createHash('sha256').update(NORMALIZED_EMAIL).digest('hex'),
    )
    expect(JSON.stringify(eligibilities).toLowerCase()).not.toContain(NORMALIZED_EMAIL)

    const events = await fixture.findOutboxEvents(TrialStartedEvent._NAME)
    expect(events.map((event) => event.payload)).toEqual([
      {
        establishmentId,
        trialStartedAt: trialStartedAt?.toISOString(),
        trialEndsAt: trialEndsAt?.toISOString(),
      },
    ])
  })

  it('writes nothing new when the activation is delivered again', async () => {
    const establishmentId = fixture.idProvider.generate()
    await activate(establishmentId, NORMALIZED_EMAIL)
    const subscription =
      await fixture.subscriptions.findByEstablishmentId(establishmentId)

    const redelivery = await activate(establishmentId, NORMALIZED_EMAIL)

    expect(redelivery.status.toLowerCase()).toBe('completed')
    await expect(
      fixture.subscriptions.findByEstablishmentId(establishmentId),
    ).resolves.toEqual(subscription)
    await expect(fixture.findTrialEligibilityRows()).resolves.toHaveLength(1)
    await expect(fixture.findOutboxEvents(TrialStartedEvent._NAME)).resolves.toHaveLength(
      1,
    )
  })

  it('keeps the confirmation dates when the job runs later and when it is redelivered', async () => {
    const establishmentId = fixture.idProvider.generate()
    const activatedAt = new Date(
      fixture.datetimeProvider.now().getTime() - 3 * HOUR_IN_MILLISECONDS,
    )
    const trialEndsAt = new Date(activatedAt.getTime() + TRIAL_DURATION_IN_MILLISECONDS)

    await activate(establishmentId, NORMALIZED_EMAIL, activatedAt)
    const redelivery = await activate(establishmentId, NORMALIZED_EMAIL, activatedAt)

    expect(redelivery.status.toLowerCase()).toBe('completed')
    await expect(
      fixture.subscriptions.findByEstablishmentId(establishmentId),
    ).resolves.toMatchObject({
      status: 'trial',
      trialStartedAt: activatedAt,
      trialEndsAt,
    })
    await expect(fixture.findTrialEligibilityRows()).resolves.toEqual([
      expect.objectContaining({ startedAt: activatedAt, endsAt: trialEndsAt }),
    ])
  })

  it('stores a trial that has already ended when the activation is older than 14 days', async () => {
    const establishmentId = fixture.idProvider.generate()
    const activatedAt = new Date(
      fixture.datetimeProvider.now().getTime() - 15 * 24 * HOUR_IN_MILLISECONDS,
    )

    const run = await activate(establishmentId, NORMALIZED_EMAIL, activatedAt)

    expect(run.status.toLowerCase()).toBe('completed')
    const subscription =
      await fixture.subscriptions.findByEstablishmentId(establishmentId)
    expect(subscription).toMatchObject({ status: 'trial', trialStartedAt: activatedAt })
    expect(subscription?.trialEndsAt?.getTime()).toBe(
      activatedAt.getTime() + TRIAL_DURATION_IN_MILLISECONDS,
    )
    expect(subscription?.trialEndsAt?.getTime()).toBeLessThan(
      fixture.datetimeProvider.now().getTime(),
    )
  })

  it('blocks a new shop whose normalized email already used a trial', async () => {
    const startedAt = fixture.datetimeProvider.now()
    await fixture.trialEligibilities.add({
      emailHash: NORMALIZED_EMAIL_HMAC,
      establishmentId: fixture.idProvider.generate(),
      startedAt,
      endsAt: new Date(startedAt.getTime() + TRIAL_DURATION_IN_MILLISECONDS),
    })
    const establishmentId = fixture.idProvider.generate()

    const run = await activate(establishmentId, 'ANA@Example.COM')

    expect(run.status.toLowerCase()).toBe('completed')
    const subscription =
      await fixture.subscriptions.findByEstablishmentId(establishmentId)
    expect(subscription?.status).toBe('blocked')
    expect(subscription?.trialStartedAt).toBeUndefined()
    expect(subscription?.trialEndsAt).toBeUndefined()
    await expect(fixture.findTrialEligibilityRows()).resolves.toHaveLength(1)
    await expect(fixture.findOutboxEvents(TrialStartedEvent._NAME)).resolves.toHaveLength(
      0,
    )
  })

  it.each([
    ['retries a serialization conflict inside the database', '40001', 1, 2],
    ['hands a repeated deadlock over to the job retry', '40P01', 2, 3],
    ['leaves any other write failure to the job retry', 'P0001', 1, 2],
  ] as const)(
    '%s and still starts exactly one trial',
    async (_behaviour, sqlState, failures, attempts) => {
      const establishmentId = fixture.idProvider.generate()
      await fixture.failTrialEligibilityWrites(sqlState, failures)

      const run = await activate(establishmentId, NORMALIZED_EMAIL)

      expect(run.status.toLowerCase()).toBe('completed')
      await expect(fixture.countTrialEligibilityWriteAttempts()).resolves.toBe(attempts)
      await expect(
        fixture.subscriptions.findByEstablishmentId(establishmentId),
      ).resolves.toMatchObject({ status: 'trial' })
      await expect(fixture.findTrialEligibilityRows()).resolves.toHaveLength(1)
      await expect(
        fixture.findOutboxEvents(TrialStartedEvent._NAME),
      ).resolves.toHaveLength(1)
    },
  )
})
