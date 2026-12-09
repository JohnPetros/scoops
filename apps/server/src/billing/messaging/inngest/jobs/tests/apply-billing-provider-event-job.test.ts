import type { BillingCheckout } from '@scoops/core/billing/domain/entities'
import { BillingCheckoutFaker } from '@scoops/core/billing/domain/entities/fakers'
import {
  BillingProviderEventReceivedEvent,
  SubscriptionActivatedEvent,
  SubscriptionReactivatedEvent,
} from '@scoops/core/billing/domain/events'
import {
  BillingAccessLevel,
  BillingCheckoutStatus,
  BillingProviderEventType,
  PaymentMethodStatus,
  PaymentMethodType,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'
import type { BillingCheckoutsRepository } from '@scoops/core/billing/interfaces'
import { GetBillingAccessUseCase } from '@scoops/core/billing/use-cases'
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
import { ApplyBillingProviderEventJob } from '@/billing/messaging/inngest/jobs/apply-billing-provider-event-job'

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000
const CONFIRMED_AT = new Date('2026-06-05T00:00:00.000Z')
const NEXT_DUE_DATE = new Date('2026-07-05T00:00:00.000Z')
const PROVIDER_CUSTOMER_ID = 'cus_stub_000001'
const PAYMENT_READ_BACK = 'GET /payments/:id'

describe('Apply Billing Provider Event Job', () => {
  const shopId: string = BillingModuleFixture.accounts.establishmentId
  const otherShopId: string = BillingModuleFixture.accounts.foreignEstablishmentId
  let fixture: BillingModuleFixture
  let recordJobRun: ReturnType<typeof vi.spyOn>

  beforeAll(async () => {
    fixture = await BillingModuleFixture.register({
      inngestJob: ApplyBillingProviderEventJob,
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

  function seedTrialShop(establishmentId = shopId) {
    const now = fixture.datetimeProvider.now().getTime()

    return fixture.seedSubscription({
      establishmentId,
      status: SubscriptionStatus.Trial,
      trialStartedAt: new Date(now - 2 * DAY_IN_MILLISECONDS),
      trialEndsAt: new Date(now + 12 * DAY_IN_MILLISECONDS),
      providerCustomerId: establishmentId === shopId ? PROVIDER_CUSTOMER_ID : undefined,
    })
  }

  function seedBlockedShop(establishmentId = shopId) {
    return fixture.seedSubscription({
      establishmentId,
      status: SubscriptionStatus.Blocked,
      trialStartedAt: undefined,
      trialEndsAt: undefined,
    })
  }

  function checkouts() {
    return fixture.get<BillingCheckoutsRepository>(BILLING_REPOSITORIES.checkouts)
  }

  function seedAttempt(overrides: Partial<BillingCheckout> = {}) {
    return checkouts().add(
      BillingCheckoutFaker.fake({ establishmentId: shopId, ...overrides }),
    )
  }

  function findAttempt(checkoutId: string) {
    return checkouts().findById(checkoutId)
  }

  async function getAccessLevel(establishmentId: string) {
    const { level } = await new GetBillingAccessUseCase(
      fixture.subscriptions,
      fixture.datetimeProvider,
    ).execute({ establishmentId })

    return level
  }

  function receive(
    { establishmentId, id }: Pick<BillingCheckout, 'establishmentId' | 'id'>,
    type: BillingProviderEventType = BillingProviderEventType.PaymentConfirmed,
  ) {
    const event = new BillingProviderEventReceivedEvent({
      establishmentId,
      providerEventId: fixture.idProvider.generate(),
      type,
      checkoutId: id,
    })

    return fixture.runInngest({ name: event.name, data: event.payload })
  }

  function receiveForShop(establishmentId: string) {
    const event = new BillingProviderEventReceivedEvent({
      establishmentId,
      providerEventId: fixture.idProvider.generate(),
      type: BillingProviderEventType.PaymentConfirmed,
      providerSubscriptionId: 'sub_card_000001',
    })

    return fixture.runInngest({ name: event.name, data: event.payload })
  }

  function readBackCardPayment(
    checkoutSession: string | undefined,
    {
      status = 'CONFIRMED',
      id = 'pay_card_000001',
      subscription = 'sub_card_000001',
    } = {},
  ) {
    return fixture.asaasStub.respondWithPayment(
      {
        id,
        subscription,
        status,
        billingType: 'CREDIT_CARD',
        confirmedDate: '2026-06-05',
        creditCard: {
          creditCardBrand: 'VISA',
          creditCardNumber: '4242',
          expirationMonth: 8,
          expirationYear: 2029,
        },
      },
      { nextDueDate: '2026-07-05', checkoutSession },
    )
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

  function seedPixAttempt(overrides: Partial<BillingCheckout> = {}) {
    return seedAttempt({
      paymentMethod: PaymentMethodType.AutomaticPix,
      previousSubscriptionStatus: SubscriptionStatus.Blocked,
      providerCheckoutId: undefined,
      providerSubscriptionId: 'sub_pix_000001',
      providerPaymentId: 'pay_pix_000001',
      ...overrides,
    })
  }

  it('registers one run per shop, shared with the deadline job, for the received event', () => {
    expect(fixture.inngestFunctionOptions).toMatchObject({
      id: ApplyBillingProviderEventJob.ID,
      concurrency: BILLING_CHECKOUT_CONCURRENCY,
    })
    expect(fixture.inngestFunctionOptions.concurrency).toEqual({
      limit: 1,
      key: '"billing-checkout:" + event.data.establishmentId',
      scope: 'env',
    })
    expect(fixture.inngestFunctionOptions.triggers).toEqual([
      expect.objectContaining({ event: BillingProviderEventReceivedEvent._NAME }),
    ])
  })

  it('leaves an unpaid card attempt open when Asaas lists only the subscriptions of other checkout sessions', async () => {
    await seedTrialShop()
    readBackCardPayment('00000000-0000-4000-8000-0000000000cc')
    const unpaidAttempt = await seedAttempt()
    const trialBefore = await fixture.subscriptions.findByEstablishmentId(shopId)

    const run = await receive(unpaidAttempt, BillingProviderEventType.CheckoutPaid)

    expect(run.status.toLowerCase()).toBe('completed')
    await expect(findAttempt(unpaidAttempt.id)).resolves.toEqual(unpaidAttempt)
    await expect(fixture.subscriptions.findByEstablishmentId(shopId)).resolves.toEqual(
      trialBefore,
    )
    await expect(
      fixture.findOutboxEvents(SubscriptionActivatedEvent._NAME),
    ).resolves.toHaveLength(0)
  })

  describe('the card read-back scan of the Asaas subscription list', () => {
    const FOREIGN_SESSION = '00000000-0000-4000-8000-0000000000aa'

    function foreignSubscriptions(count: number, startsAt = 0) {
      return Array.from({ length: count }, (_, index) =>
        fixture.asaasStub.subscription({
          id: `sub_foreign_${startsAt + index}`,
          checkoutSession: FOREIGN_SESSION,
        }),
      )
    }

    async function receiveCardPaid(
      pages: (attempt: BillingCheckout) => Record<string, unknown>[][],
    ) {
      await seedTrialShop()
      const attempt = await seedAttempt()
      readBackCardPayment(attempt.providerCheckoutId)
      fixture.asaasStub.respondWithSubscriptionPages(pages(attempt))
      const run = await receive(attempt, BillingProviderEventType.CheckoutPaid)

      expect(run.status.toLowerCase()).toBe('completed')

      return attempt
    }

    it('adopts the subscription of its own checkout session listed on a later page', async () => {
      const attempt = await receiveCardPaid(({ providerCheckoutId }) => [
        foreignSubscriptions(100),
        [
          fixture.asaasStub.subscription({
            id: 'sub_card_000001',
            checkoutSession: providerCheckoutId,
          }),
        ],
      ])

      await expect(findAttempt(attempt.id)).resolves.toMatchObject({
        status: BillingCheckoutStatus.Paid,
        providerSubscriptionId: 'sub_card_000001',
      })
      expect(fixture.asaasStub.requestsTo('GET /subscriptions')).toHaveLength(2)
    })

    it('stops after five pages and leaves the attempt open when its subscription is not among them', async () => {
      const attempt = await receiveCardPaid(({ providerCheckoutId }) => [
        ...Array.from({ length: 5 }, (_, page) => foreignSubscriptions(100, page * 100)),
        [
          fixture.asaasStub.subscription({
            id: 'sub_card_000001',
            checkoutSession: providerCheckoutId,
          }),
        ],
      ])

      await expect(findAttempt(attempt.id)).resolves.toEqual(attempt)
      expect(fixture.asaasStub.requestsTo('GET /subscriptions')).toHaveLength(5)
    })

    it('skips a deleted subscription of its own checkout session', async () => {
      const attempt = await receiveCardPaid(({ providerCheckoutId }) => [
        [
          fixture.asaasStub.subscription({
            id: 'sub_card_000001',
            checkoutSession: providerCheckoutId,
            deleted: true,
          }),
        ],
      ])

      await expect(findAttempt(attempt.id)).resolves.toEqual(attempt)
    })
  })

  it('activates a trial shop after a confirmed card payment and publishes the activation', async () => {
    const subscription = await seedTrialShop()
    const attempt = await seedAttempt()
    readBackCardPayment(attempt.providerCheckoutId)

    const run = await receive(attempt, BillingProviderEventType.CheckoutPaid)

    expect(run.status.toLowerCase()).toBe('completed')
    expect(run.function?.id).toBe(ApplyBillingProviderEventJob.ID)
    await expect(fixture.subscriptions.findByEstablishmentId(shopId)).resolves.toEqual({
      ...subscription,
      status: SubscriptionStatus.Active,
      providerCustomerId: PROVIDER_CUSTOMER_ID,
      providerSubscriptionId: 'sub_card_000001',
      currentPeriodStartedAt: CONFIRMED_AT,
      currentPeriodEndsAt: NEXT_DUE_DATE,
      paymentMethod: {
        type: PaymentMethodType.Card,
        status: PaymentMethodStatus.Active,
        brand: 'VISA',
        lastFourDigits: '4242',
        expirationMonth: 8,
        expirationYear: 2029,
      },
      updatedAt: expect.any(Date),
    })
    await expect(findAttempt(attempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Paid,
      providerPaymentId: 'pay_card_000001',
      providerSubscriptionId: 'sub_card_000001',
    })
    const events = await fixture.findOutboxEvents(SubscriptionActivatedEvent._NAME)
    expect(events.map((event) => event.payload)).toEqual([
      {
        subscriptionId: subscription.id,
        establishmentId: shopId,
        currentPeriodEndsAt: NEXT_DUE_DATE.toISOString(),
      },
    ])
    await expect(
      fixture.findOutboxEvents(SubscriptionReactivatedEvent._NAME),
    ).resolves.toHaveLength(0)
  })

  it('records the run without identifiers or payloads in telemetry', async () => {
    await seedTrialShop()
    const attempt = await seedAttempt()
    readBackCardPayment(attempt.providerCheckoutId)

    await receive(attempt)

    expect(recordJobRun).toHaveBeenCalledTimes(1)
    expect(recordJobRun).toHaveBeenCalledWith({
      functionId: ApplyBillingProviderEventJob.ID,
      outcome: 'success',
      durationMs: expect.any(Number),
    })
    const recorded = JSON.stringify(recordJobRun.mock.calls)
    for (const secret of [shopId, attempt.id, 'pay_card_000001', 'VISA', '4242']) {
      expect(recorded).not.toContain(secret)
    }
  })

  it('reactivates a blocked shop after a received Pix payment and restores its access', async () => {
    const subscription = await seedBlockedShop()
    const attempt = await seedPixAttempt()
    readBackPixPayment('RECEIVED')
    await expect(getAccessLevel(shopId)).resolves.toBe(BillingAccessLevel.Restricted)

    const run = await receive(attempt)

    expect(run.status.toLowerCase()).toBe('completed')
    await expect(
      fixture.subscriptions.findByEstablishmentId(shopId),
    ).resolves.toMatchObject({
      status: SubscriptionStatus.Active,
      providerSubscriptionId: 'sub_pix_000001',
      paymentMethod: {
        type: PaymentMethodType.AutomaticPix,
        status: PaymentMethodStatus.Pending,
      },
    })
    await expect(findAttempt(attempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Paid,
      providerPaymentId: 'pay_pix_000001',
    })
    const events = await fixture.findOutboxEvents(SubscriptionReactivatedEvent._NAME)
    expect(events.map((event) => event.payload)).toEqual([
      {
        subscriptionId: subscription.id,
        establishmentId: shopId,
        status: SubscriptionStatus.Active,
      },
    ])
    await expect(
      fixture.findOutboxEvents(SubscriptionActivatedEvent._NAME),
    ).resolves.toHaveLength(0)
    await expect(getAccessLevel(shopId)).resolves.toBe(BillingAccessLevel.Full)
  })

  it('shows an Automatic Pix subscription as active at once when its authorization was activated before the first payment', async () => {
    await seedBlockedShop()
    const attempt = await seedPixAttempt()
    readBackPixPayment('RECEIVED')
    fixture.asaasStub.respond('GET /pix/automatic/authorizations', {
      body: fixture.asaasStub.list([{ id: 'auth_000001', status: 'ACTIVE' }]),
    })

    const run = await receive(attempt)

    expect(run.status.toLowerCase()).toBe('completed')
    expect(
      fixture.asaasStub.requestsTo('GET /pix/automatic/authorizations'),
    ).toHaveLength(1)
    await expect(
      fixture.subscriptions.findByEstablishmentId(shopId),
    ).resolves.toMatchObject({
      status: SubscriptionStatus.Active,
      providerSubscriptionId: 'sub_pix_000001',
      paymentMethod: {
        type: PaymentMethodType.AutomaticPix,
        status: PaymentMethodStatus.Active,
      },
    })
    await expect(findAttempt(attempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Paid,
    })
  })

  it('keeps a trial shop with full access and a blocked shop restricted while the payment is under analysis, then activates both', async () => {
    const trialSubscription = await seedTrialShop()
    await seedBlockedShop(otherShopId)
    const trialAttempt = await seedAttempt({ providerPaymentId: 'pay_card_000001' })
    const blockedAttempt = await seedAttempt({
      establishmentId: otherShopId,
      previousSubscriptionStatus: SubscriptionStatus.Blocked,
      providerPaymentId: 'pay_card_000002',
    })
    const trialPayment = { id: 'pay_card_000001', subscription: 'sub_card_000001' }
    const blockedPayment = { id: 'pay_card_000002', subscription: 'sub_card_000002' }
    const underAnalysis = { status: 'AWAITING_RISK_ANALYSIS' }

    readBackCardPayment(trialAttempt.providerCheckoutId, {
      ...trialPayment,
      ...underAnalysis,
    })
    await receive(trialAttempt, BillingProviderEventType.PaymentUnderRiskAnalysis)
    readBackCardPayment(blockedAttempt.providerCheckoutId, {
      ...blockedPayment,
      ...underAnalysis,
    })
    await receive(blockedAttempt, BillingProviderEventType.PaymentUnderRiskAnalysis)

    await expect(
      fixture.subscriptions.findByEstablishmentId(shopId),
    ).resolves.toMatchObject({
      status: SubscriptionStatus.InitialPaymentPending,
      trialStartedAt: trialSubscription.trialStartedAt,
      trialEndsAt: trialSubscription.trialEndsAt,
    })
    await expect(
      fixture.subscriptions.findByEstablishmentId(otherShopId),
    ).resolves.toMatchObject({ status: SubscriptionStatus.InitialPaymentPending })
    await expect(findAttempt(trialAttempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Open,
    })
    await expect(findAttempt(blockedAttempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Open,
    })
    await expect(getAccessLevel(shopId)).resolves.toBe(BillingAccessLevel.Full)
    await expect(getAccessLevel(otherShopId)).resolves.toBe(BillingAccessLevel.Restricted)
    await expect(
      fixture.findOutboxEvents(SubscriptionActivatedEvent._NAME),
    ).resolves.toHaveLength(0)

    readBackCardPayment(trialAttempt.providerCheckoutId, trialPayment)
    await receive(trialAttempt)
    readBackCardPayment(blockedAttempt.providerCheckoutId, blockedPayment)
    await receive(blockedAttempt)

    await expect(
      fixture.subscriptions.findByEstablishmentId(shopId),
    ).resolves.toMatchObject({ status: SubscriptionStatus.Active })
    await expect(
      fixture.subscriptions.findByEstablishmentId(otherShopId),
    ).resolves.toMatchObject({ status: SubscriptionStatus.Active })
    await expect(
      fixture.findOutboxEvents(SubscriptionActivatedEvent._NAME),
    ).resolves.toHaveLength(1)
    await expect(
      fixture.findOutboxEvents(SubscriptionReactivatedEvent._NAME),
    ).resolves.toHaveLength(1)
    await expect(getAccessLevel(otherShopId)).resolves.toBe(BillingAccessLevel.Full)
  })

  it('restores the previous status on a decline and deletes the Pix subscription at Asaas', async () => {
    const trialSubscription = await seedTrialShop()
    await fixture.subscriptions.replace(shopId, {
      status: SubscriptionStatus.InitialPaymentPending,
    })
    await seedBlockedShop(otherShopId)
    const cardAttempt = await seedAttempt({ providerPaymentId: 'pay_card_000001' })
    const pixAttempt = await seedPixAttempt({ establishmentId: otherShopId })
    fixture.asaasStub.respond(PAYMENT_READ_BACK, {
      body: fixture.asaasStub.payment({ id: 'pay_pix_000001', deleted: true }),
    })

    await receive(cardAttempt, BillingProviderEventType.PaymentDeclined)
    expect(fixture.asaasStub.requestsTo('DELETE /subscriptions/:id')).toHaveLength(0)
    await receive(pixAttempt, BillingProviderEventType.PaymentDeclined)

    await expect(findAttempt(cardAttempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Declined,
    })
    await expect(findAttempt(pixAttempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Declined,
    })
    await expect(
      fixture.subscriptions.findByEstablishmentId(shopId),
    ).resolves.toMatchObject({
      status: SubscriptionStatus.Trial,
      trialStartedAt: trialSubscription.trialStartedAt,
      trialEndsAt: trialSubscription.trialEndsAt,
    })
    await expect(
      fixture.subscriptions.findByEstablishmentId(otherShopId),
    ).resolves.toMatchObject({ status: SubscriptionStatus.Blocked })
    expect(
      fixture.asaasStub.requestsTo('DELETE /subscriptions/:id').map(({ path }) => path),
    ).toEqual(['/subscriptions/sub_pix_000001'])
    await expect(
      fixture.findOutboxEvents(SubscriptionActivatedEvent._NAME),
    ).resolves.toHaveLength(0)
  })

  it('changes nothing for a paid attempt, a renewal charge and an attempt Asaas still reports pending', async () => {
    await seedTrialShop()
    await fixture.subscriptions.replace(shopId, { status: SubscriptionStatus.Active })
    const paidAttempt = await seedAttempt({
      status: BillingCheckoutStatus.Paid,
      settledAt: fixture.datetimeProvider.now(),
    })
    await seedTrialShop(otherShopId)
    const openAttempt = await seedAttempt({
      establishmentId: otherShopId,
      providerPaymentId: 'pay_card_000001',
    })
    const activeBefore = await fixture.subscriptions.findByEstablishmentId(shopId)
    const trialBefore = await fixture.subscriptions.findByEstablishmentId(otherShopId)
    readBackCardPayment(paidAttempt.providerCheckoutId)

    const paidRun = await receive(paidAttempt)
    const renewalRun = await receiveForShop(shopId)

    expect(paidRun.status.toLowerCase()).toBe('completed')
    expect(renewalRun.status.toLowerCase()).toBe('completed')
    expect(fixture.asaasStub.requests).toHaveLength(0)

    readBackCardPayment(openAttempt.providerCheckoutId, { status: 'PENDING' })
    const pendingRun = await receive(openAttempt)

    expect(pendingRun.status.toLowerCase()).toBe('completed')
    expect(fixture.asaasStub.requestsTo(PAYMENT_READ_BACK)).toHaveLength(1)
    await expect(fixture.subscriptions.findByEstablishmentId(shopId)).resolves.toEqual(
      activeBefore,
    )
    await expect(
      fixture.subscriptions.findByEstablishmentId(otherShopId),
    ).resolves.toEqual(trialBefore)
    await expect(findAttempt(paidAttempt.id)).resolves.toEqual(paidAttempt)
    await expect(findAttempt(openAttempt.id)).resolves.toEqual(openAttempt)
    await expect(
      fixture.findOutboxEvents(SubscriptionActivatedEvent._NAME),
    ).resolves.toHaveLength(0)
    await expect(
      fixture.findOutboxEvents(SubscriptionReactivatedEvent._NAME),
    ).resolves.toHaveLength(0)
  })

  it('applies a confirmation once when two events arrive for the same shop at the same time', async () => {
    await seedTrialShop()
    const attempt = await seedAttempt()
    readBackCardPayment(attempt.providerCheckoutId)

    const runs = await Promise.all([receive(attempt), receive(attempt)])

    for (const run of runs) expect(run.status.toLowerCase()).toBe('completed')
    expect(fixture.asaasStub.requestsTo(PAYMENT_READ_BACK)).toHaveLength(0)
    expect(fixture.asaasStub.requestsTo('GET /subscriptions')).toHaveLength(1)
    await expect(
      fixture.findOutboxEvents(SubscriptionActivatedEvent._NAME),
    ).resolves.toHaveLength(1)
    await expect(findAttempt(attempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Paid,
    })
  })

  it('fails the run without a change when Asaas is unavailable, then retries and activates once', async () => {
    await seedTrialShop()
    const attempt = await seedAttempt({ providerPaymentId: 'pay_card_000001' })
    readBackCardPayment(attempt.providerCheckoutId)
    fixture.asaasStub.respondOnce(PAYMENT_READ_BACK, {
      status: 503,
      body: { errors: [{ code: 'unavailable', description: 'Indisponível.' }] },
    })

    const run = await receive(attempt)

    expect(run.status.toLowerCase()).toBe('completed')
    expect(fixture.asaasStub.requestsTo(PAYMENT_READ_BACK)).toHaveLength(2)
    await expect(findAttempt(attempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Paid,
    })
    await expect(
      fixture.findOutboxEvents(SubscriptionActivatedEvent._NAME),
    ).resolves.toHaveLength(1)
    expect(recordJobRun).toHaveBeenCalledTimes(1)
    expect(recordJobRun).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: 'success' }),
    )
  })

  it('ends the run without a retry or a change when Asaas refuses the read-back', async () => {
    const subscription = await seedTrialShop()
    const attempt = await seedAttempt({ providerPaymentId: 'pay_card_000001' })
    fixture.asaasStub.reject(PAYMENT_READ_BACK)

    const run = await receive(attempt)

    expect(run.status.toLowerCase()).toBe('failed')
    expect(fixture.asaasStub.requestsTo(PAYMENT_READ_BACK)).toHaveLength(1)
    await expect(fixture.subscriptions.findByEstablishmentId(shopId)).resolves.toEqual(
      subscription,
    )
    await expect(findAttempt(attempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Open,
    })
    await expect(
      fixture.findOutboxEvents(SubscriptionActivatedEvent._NAME),
    ).resolves.toHaveLength(0)
    await vi.waitFor(
      () =>
        expect(recordJobRun).toHaveBeenCalledWith({
          functionId: ApplyBillingProviderEventJob.ID,
          outcome: 'failure',
          durationMs: expect.any(Number),
        }),
      { timeout: 30_000 },
    )
    expect(recordJobRun).toHaveBeenCalledTimes(1)
  })

  it('ends the run without a retry when the attempt has no subscription to settle', async () => {
    const attempt = await seedAttempt({ providerPaymentId: 'pay_card_000001' })
    readBackCardPayment(attempt.providerCheckoutId)

    const run = await receive(attempt)

    expect(run.status.toLowerCase()).toBe('failed')
    expect(fixture.asaasStub.requests).toHaveLength(0)
    await expect(findAttempt(attempt.id)).resolves.toMatchObject({
      status: BillingCheckoutStatus.Open,
    })
  })

  it('applies an event only to the shop it resolves to', async () => {
    await seedTrialShop()
    const otherSubscription = await seedTrialShop(otherShopId)
    const attempt = await seedAttempt()
    const otherAttempt = await seedAttempt({ establishmentId: otherShopId })
    readBackCardPayment(attempt.providerCheckoutId)

    const run = await receive(attempt)

    expect(run.status.toLowerCase()).toBe('completed')
    await expect(
      fixture.subscriptions.findByEstablishmentId(shopId),
    ).resolves.toMatchObject({ status: SubscriptionStatus.Active })
    await expect(
      fixture.subscriptions.findByEstablishmentId(otherShopId),
    ).resolves.toEqual(otherSubscription)
    await expect(findAttempt(otherAttempt.id)).resolves.toEqual(otherAttempt)
    const events = await fixture.findOutboxEvents(SubscriptionActivatedEvent._NAME)
    expect(events.map((event) => event.payload)).toEqual([
      expect.objectContaining({ establishmentId: shopId }),
    ])
  })
})
