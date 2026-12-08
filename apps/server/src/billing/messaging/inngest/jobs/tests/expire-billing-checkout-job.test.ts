import type { BillingCheckout } from '@scoops/core/billing/domain/entities'
import { BillingCheckoutFaker } from '@scoops/core/billing/domain/entities/fakers'
import {
  BillingCheckoutStartedEvent,
  SubscriptionActivatedEvent,
} from '@scoops/core/billing/domain/events'
import {
  BillingCheckoutStatus,
  PaymentMethodType,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'
import type { BillingCheckoutsRepository } from '@scoops/core/billing/interfaces'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { BILLING_CHECKOUT_CONCURRENCY, BILLING_REPOSITORIES } from '@/billing/constants'
import { BillingModuleFixture } from '@/billing/fixtures/billing-module-fixture'
import { ExpireBillingCheckoutJob } from '@/billing/messaging/inngest/jobs/expire-billing-checkout-job'

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000
const DEADLINE_DELAY_IN_MILLISECONDS = 4_000
const PAYMENT_READ_BACK = 'GET /payments/:id'

describe('Expire Billing Checkout Job', () => {
  const shopId: string = BillingModuleFixture.accounts.establishmentId
  let fixture: BillingModuleFixture
  let recordJobRun: ReturnType<typeof vi.spyOn>

  beforeAll(async () => {
    fixture = await BillingModuleFixture.register({
      inngestJob: ExpireBillingCheckoutJob,
    })
  })

  beforeEach(async () => {
    await fixture.resetDatabase()
    fixture.asaasStub.reset()
    recordJobRun = vi.spyOn(fixture.telemetry, 'recordJobRun')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  afterAll(async () => fixture?.close())

  function seedTrialShop() {
    const now = fixture.datetimeProvider.now().getTime()

    return fixture.seedSubscription({
      status: SubscriptionStatus.Trial,
      trialStartedAt: new Date(now - 2 * DAY_IN_MILLISECONDS),
      trialEndsAt: new Date(now + 12 * DAY_IN_MILLISECONDS),
    })
  }

  function checkouts() {
    return fixture.get<BillingCheckoutsRepository>(BILLING_REPOSITORIES.checkouts)
  }

  function seedAttempt(overrides: Partial<BillingCheckout> = {}) {
    return checkouts().add(
      BillingCheckoutFaker.fake({
        establishmentId: shopId,
        expiresAt: new Date(
          fixture.datetimeProvider.now().getTime() + DEADLINE_DELAY_IN_MILLISECONDS,
        ),
        ...overrides,
      }),
    )
  }

  function seedPixAttempt(overrides: Partial<BillingCheckout> = {}) {
    return seedAttempt({
      paymentMethod: PaymentMethodType.AutomaticPix,
      providerCheckoutId: undefined,
      providerSubscriptionId: 'sub_pix_000001',
      providerPaymentId: 'pay_pix_000001',
      ...overrides,
    })
  }

  function findAttempt(checkoutId: string) {
    return checkouts().findById(checkoutId)
  }

  function startDeadline({
    id,
    establishmentId,
    expiresAt,
  }: Pick<BillingCheckout, 'id' | 'establishmentId' | 'expiresAt'>) {
    const event = new BillingCheckoutStartedEvent({
      checkoutId: id,
      establishmentId,
      expiresAt,
    })

    return fixture.runInngest({
      name: event.name,
      data: { ...event.payload, expiresAt: expiresAt.toISOString() },
    })
  }

  function readBackPixPayment(status: string) {
    return fixture.asaasStub.respondWithPayment({
      id: 'pay_pix_000001',
      subscription: 'sub_pix_000001',
      status,
      billingType: 'PIX',
      confirmedDate: '2026-06-05',
    })
  }

  it('registers one run per shop, shared with the apply job, for the started event', () => {
    expect(fixture.inngestFunctionOptions).toMatchObject({
      id: ExpireBillingCheckoutJob.ID,
      concurrency: BILLING_CHECKOUT_CONCURRENCY,
    })
    expect(fixture.inngestFunctionOptions.triggers).toEqual([
      expect.objectContaining({ event: BillingCheckoutStartedEvent._NAME }),
    ])
  })

  it('waits for the deadline, then expires an unpaid card attempt and cancels its Checkout at Asaas', async () => {
    const subscription = await seedTrialShop()
    const attempt = await seedAttempt({ providerCheckoutId: 'chk_card_000001' })

    const run = await startDeadline(attempt)

    expect(run.status.toLowerCase()).toBe('completed')
    expect(run.function?.id).toBe(ExpireBillingCheckoutJob.ID)
    const expired = await findAttempt(attempt.id)
    expect(expired).toMatchObject({ status: BillingCheckoutStatus.Expired })
    expect(expired?.settledAt?.getTime()).toBeGreaterThanOrEqual(
      attempt.expiresAt.getTime(),
    )
    expect(
      fixture.asaasStub.requestsTo('POST /checkouts/:id/cancel').map(({ path }) => path),
    ).toEqual(['/checkouts/chk_card_000001/cancel'])
    await expect(fixture.subscriptions.findByEstablishmentId(shopId)).resolves.toEqual(
      subscription,
    )
    expect(recordJobRun).toHaveBeenCalledWith({
      functionId: ExpireBillingCheckoutJob.ID,
      outcome: 'success',
      durationMs: expect.any(Number),
    })
  })

  it('expires the attempt when Asaas refuses the cancellation of a Checkout it already closed', async () => {
    const subscription = await seedTrialShop()
    const attempt = await seedAttempt({ providerCheckoutId: 'chk_card_000001' })
    fixture.asaasStub.reject('POST /checkouts/:id/cancel')

    const run = await startDeadline(attempt)

    expect(run.status.toLowerCase()).toBe('completed')
    await expect(findAttempt(attempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Expired,
    })
    expect(
      fixture.asaasStub.requestsTo('POST /checkouts/:id/cancel').map(({ path }) => path),
    ).toEqual(['/checkouts/chk_card_000001/cancel'])
    await expect(fixture.subscriptions.findByEstablishmentId(shopId)).resolves.toEqual(
      subscription,
    )
  })

  it('expires an unpaid Pix attempt, restores the blocked shop and deletes the Pix subscription', async () => {
    await fixture.seedSubscription({
      status: SubscriptionStatus.InitialPaymentPending,
      trialStartedAt: undefined,
      trialEndsAt: undefined,
    })
    const attempt = await seedPixAttempt({
      previousSubscriptionStatus: SubscriptionStatus.Blocked,
    })
    readBackPixPayment('PENDING')

    const run = await startDeadline(attempt)

    expect(run.status.toLowerCase()).toBe('completed')
    await expect(findAttempt(attempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Expired,
    })
    await expect(
      fixture.subscriptions.findByEstablishmentId(shopId),
    ).resolves.toMatchObject({ status: SubscriptionStatus.Blocked })
    expect(
      fixture.asaasStub.requestsTo('DELETE /subscriptions/:id').map(({ path }) => path),
    ).toEqual(['/subscriptions/sub_pix_000001'])
  })

  it('activates the shop when the deadline read-back shows the payment confirmed', async () => {
    const subscription = await seedTrialShop()
    const attempt = await seedPixAttempt({
      previousSubscriptionStatus: SubscriptionStatus.Trial,
    })
    readBackPixPayment('CONFIRMED')

    const run = await startDeadline(attempt)

    expect(run.status.toLowerCase()).toBe('completed')
    await expect(findAttempt(attempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Paid,
    })
    await expect(
      fixture.subscriptions.findByEstablishmentId(shopId),
    ).resolves.toMatchObject({ status: SubscriptionStatus.Active })
    const events = await fixture.findOutboxEvents(SubscriptionActivatedEvent._NAME)
    expect(events.map((event) => event.payload)).toEqual([
      expect.objectContaining({
        subscriptionId: subscription.id,
        establishmentId: shopId,
      }),
    ])
    expect(fixture.asaasStub.requestsTo('DELETE /subscriptions/:id')).toHaveLength(0)
  })

  it('moves the shop to initial payment pending and keeps the attempt open while Asaas analyses the payment', async () => {
    await seedTrialShop()
    const attempt = await seedPixAttempt({
      previousSubscriptionStatus: SubscriptionStatus.Trial,
    })
    readBackPixPayment('AWAITING_RISK_ANALYSIS')
    const event = new BillingCheckoutStartedEvent({
      checkoutId: attempt.id,
      establishmentId: attempt.establishmentId,
      expiresAt: attempt.expiresAt,
    })

    await fixture.sendInngest({
      name: event.name,
      data: { ...event.payload, expiresAt: attempt.expiresAt.toISOString() },
    })

    await vi.waitFor(
      async () =>
        expect(
          fixture.subscriptions.findByEstablishmentId(shopId),
        ).resolves.toMatchObject({ status: SubscriptionStatus.InitialPaymentPending }),
      { timeout: 30_000, interval: 500 },
    )
    await expect(findAttempt(attempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Open,
    })
    expect(fixture.asaasStub.requestsTo('DELETE /subscriptions/:id')).toHaveLength(0)
  })

  it('expires an attempt without Asaas identifiers without calling Asaas', async () => {
    await seedTrialShop()
    const attempt = await seedAttempt({ providerCheckoutId: undefined })

    const run = await startDeadline(attempt)

    expect(run.status.toLowerCase()).toBe('completed')
    await expect(findAttempt(attempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Expired,
    })
    expect(fixture.asaasStub.requests).toHaveLength(0)
  })

  it('leaves an attempt that is no longer open unchanged', async () => {
    const subscription = await seedTrialShop()
    const attempt = await seedAttempt({
      status: BillingCheckoutStatus.Paid,
      settledAt: fixture.datetimeProvider.now(),
    })

    const run = await startDeadline(attempt)

    expect(run.status.toLowerCase()).toBe('completed')
    await expect(findAttempt(attempt.id)).resolves.toEqual(attempt)
    await expect(fixture.subscriptions.findByEstablishmentId(shopId)).resolves.toEqual(
      subscription,
    )
    expect(fixture.asaasStub.requests).toHaveLength(0)
    await expect(
      fixture.findOutboxEvents(SubscriptionActivatedEvent._NAME),
    ).resolves.toHaveLength(0)
  })

  it('expires the attempt like an unpaid one when Asaas no longer holds its payment', async () => {
    await seedTrialShop()
    const attempt = await seedPixAttempt({
      previousSubscriptionStatus: SubscriptionStatus.Trial,
    })
    fixture.asaasStub.respond(PAYMENT_READ_BACK, { status: 404, body: {} })

    const run = await startDeadline(attempt)

    expect(run.status.toLowerCase()).toBe('completed')
    await expect(findAttempt(attempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Expired,
    })
    expect(fixture.asaasStub.requestsTo(PAYMENT_READ_BACK)).toHaveLength(1)
    expect(fixture.asaasStub.requestsTo('DELETE /subscriptions/:id')).toHaveLength(1)
  })

  it('runs the final expiry once more, then ends the run unchanged, when Asaas keeps refusing the read-back', async () => {
    const subscription = await seedTrialShop()
    const attempt = await seedPixAttempt({
      previousSubscriptionStatus: SubscriptionStatus.Trial,
    })
    fixture.asaasStub.reject(PAYMENT_READ_BACK)

    const run = await startDeadline(attempt)

    expect(run.status.toLowerCase()).toBe('failed')
    expect(fixture.asaasStub.requestsTo(PAYMENT_READ_BACK)).toHaveLength(2)
    expect(fixture.asaasStub.requestsTo('DELETE /subscriptions/:id')).toHaveLength(0)
    await expect(findAttempt(attempt.id)).resolves.toEqual(attempt)
    await expect(fixture.subscriptions.findByEstablishmentId(shopId)).resolves.toEqual(
      subscription,
    )
    await vi.waitFor(
      () =>
        expect(recordJobRun).toHaveBeenCalledWith({
          functionId: ExpireBillingCheckoutJob.ID,
          outcome: 'failure',
          durationMs: expect.any(Number),
        }),
      { timeout: 30_000 },
    )
  })

  it('still expires the attempt and restores the shop when the re-check fails for good and the final expiry succeeds', async () => {
    await fixture.seedSubscription({
      status: SubscriptionStatus.InitialPaymentPending,
      trialStartedAt: undefined,
      trialEndsAt: undefined,
    })
    const attempt = await seedPixAttempt({
      previousSubscriptionStatus: SubscriptionStatus.Blocked,
    })
    readBackPixPayment('PENDING')
    fixture.asaasStub.respondOnce(PAYMENT_READ_BACK, {
      status: 400,
      body: { errors: [{ code: 'invalid_object', description: 'Recusado pelo stub.' }] },
    })

    const run = await startDeadline(attempt)

    expect(run.status.toLowerCase()).toBe('failed')
    expect(fixture.asaasStub.requestsTo(PAYMENT_READ_BACK)).toHaveLength(2)
    await expect(findAttempt(attempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Expired,
    })
    await expect(
      fixture.subscriptions.findByEstablishmentId(shopId),
    ).resolves.toMatchObject({ status: SubscriptionStatus.Blocked })
    expect(
      fixture.asaasStub.requestsTo('DELETE /subscriptions/:id').map(({ path }) => path),
    ).toEqual(['/subscriptions/sub_pix_000001'])
    await vi.waitFor(
      () =>
        expect(recordJobRun).toHaveBeenCalledWith({
          functionId: ExpireBillingCheckoutJob.ID,
          outcome: 'failure',
          durationMs: expect.any(Number),
        }),
      { timeout: 30_000 },
    )
  })

  it('keeps the attempt open when the re-check fails for good and the extra expiry finds the payment under analysis', async () => {
    await seedTrialShop()
    const attempt = await seedPixAttempt({
      previousSubscriptionStatus: SubscriptionStatus.Trial,
    })
    readBackPixPayment('AWAITING_RISK_ANALYSIS')
    fixture.asaasStub.respondOnce(PAYMENT_READ_BACK, {
      status: 400,
      body: { errors: [{ code: 'invalid_object', description: 'Recusado pelo stub.' }] },
    })

    const run = await startDeadline(attempt)

    expect(run.status.toLowerCase()).toBe('failed')
    expect(fixture.asaasStub.requestsTo(PAYMENT_READ_BACK)).toHaveLength(2)
    await expect(findAttempt(attempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Open,
    })
    await expect(
      fixture.subscriptions.findByEstablishmentId(shopId),
    ).resolves.toMatchObject({ status: SubscriptionStatus.InitialPaymentPending })
    expect(fixture.asaasStub.requestsTo('DELETE /subscriptions/:id')).toHaveLength(0)
    await vi.waitFor(
      () =>
        expect(recordJobRun).toHaveBeenCalledWith({
          functionId: ExpireBillingCheckoutJob.ID,
          outcome: 'failure',
          durationMs: expect.any(Number),
        }),
      { timeout: 30_000 },
    )
  })
})
