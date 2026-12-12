import type { Subscription } from '@scoops/core/billing/domain/entities'
import { BillingCheckoutFaker } from '@scoops/core/billing/domain/entities/fakers'
import {
  BillingCheckoutStatus,
  PaymentMethodStatus,
  PaymentMethodType,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'
import type { BillingCheckoutsRepository } from '@scoops/core/billing/interfaces'
import { subscriptionSummaryResponseSchema } from '@scoops/validation'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { BILLING_REPOSITORIES } from '@/billing/constants'
import { BillingModuleFixture } from '@/billing/fixtures/billing-module-fixture'
import { BetterAuthFixture } from '@/identity/fixtures/better-auth-fixture'

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000

const PLAN = {
  planCode: 'scoops-complete',
  planName: 'Scoops Completo',
  monthlyPrice: 99.9,
}

describe('Get Current Subscription Controller [GET /subscriptions/current]', () => {
  const accounts = BillingModuleFixture.accounts
  let fixture: BillingModuleFixture
  let auth: BetterAuthFixture
  let checkouts: BillingCheckoutsRepository

  beforeAll(async () => {
    auth = new BetterAuthFixture()
    fixture = await BillingModuleFixture.register(auth)
    checkouts = fixture.get<BillingCheckoutsRepository>(BILLING_REPOSITORIES.checkouts)
  })

  beforeEach(async () => {
    vi.restoreAllMocks()
    await fixture.reset(auth)
  })
  afterAll(async () => fixture?.close())

  function getCurrentSubscription(sessionToken: string) {
    return request(fixture.app.getHttpServer())
      .get('/subscriptions/current')
      .set('Cookie', auth.cookieFor(sessionToken))
  }

  function fromNow(days: number) {
    return new Date(fixture.datetimeProvider.now().getTime() + days * DAY_IN_MILLISECONDS)
  }

  it("returns only the Manager's own shop summary with the current plan price", async () => {
    const trialStartedAt = fromNow(-4)
    const trialEndsAt = fromNow(10)
    const foreignTrialStartedAt = fromNow(-20)
    const foreignTrialEndsAt = fromNow(-6)
    await fixture.seedSubscription({ trialStartedAt, trialEndsAt })
    await fixture.seedSubscription({
      establishmentId: accounts.foreignEstablishmentId,
      status: SubscriptionStatus.Blocked,
      trialStartedAt: foreignTrialStartedAt,
      trialEndsAt: foreignTrialEndsAt,
    })

    const response = await getCurrentSubscription(accounts.managerToken)
    const foreignResponse = await getCurrentSubscription(accounts.foreignManagerToken)

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      ...PLAN,
      status: 'trial',
      trialStartedAt: trialStartedAt.toISOString(),
      trialEndsAt: trialEndsAt.toISOString(),
      trialUsedByEmail: false,
      canCancel: false,
    })
    expect(subscriptionSummaryResponseSchema.safeParse(response.body).success).toBe(true)
    expect(foreignResponse.status).toBe(200)
    expect(foreignResponse.body).toEqual({
      ...PLAN,
      status: 'blocked',
      trialStartedAt: foreignTrialStartedAt.toISOString(),
      trialEndsAt: foreignTrialEndsAt.toISOString(),
      trialUsedByEmail: false,
      canCancel: false,
    })
  })

  it('omits the trial dates of a shop whose email already used a trial', async () => {
    await fixture.seedSubscription({
      status: SubscriptionStatus.Blocked,
      trialStartedAt: undefined,
      trialEndsAt: undefined,
    })

    const response = await getCurrentSubscription(accounts.managerToken)

    expect(response.status).toBe(200)
    expect(response.body).toStrictEqual({
      ...PLAN,
      status: 'blocked',
      trialUsedByEmail: true,
      canCancel: false,
    })
    expect(subscriptionSummaryResponseSchema.safeParse(response.body).success).toBe(true)
  })

  it('reports a shop without a subscription as pending', async () => {
    const response = await getCurrentSubscription(accounts.managerToken)

    expect(response.status).toBe(200)
    expect(response.body).toStrictEqual({
      ...PLAN,
      status: 'pending',
      trialUsedByEmail: false,
      canCancel: false,
    })
  })

  it('forbids an Operator and rejects anonymous access', async () => {
    await fixture.seedSubscription({ trialEndsAt: fromNow(10) })

    const operatorResponse = await getCurrentSubscription(accounts.operatorToken)
    const anonymousResponse = await request(fixture.app.getHttpServer()).get(
      '/subscriptions/current',
    )

    expect(operatorResponse.status).toBe(403)
    expect(operatorResponse.body).not.toHaveProperty('monthlyPrice')
    expect(anonymousResponse.status).toBe(401)
  })

  it('reports the latest checkout attempt with its address only while it is open', async () => {
    const expiresAt = fromNow(1)
    await fixture.seedSubscription({ trialEndsAt: fromNow(10) })
    const attempt = await checkouts.add({
      ...BillingCheckoutFaker.fake({
        establishmentId: accounts.establishmentId,
        paymentMethod: PaymentMethodType.Card,
        status: BillingCheckoutStatus.Open,
        url: 'https://sandbox.asaas.com/checkoutSession/show?id=chk_open',
        expiresAt,
      }),
    })
    await checkouts.add(
      BillingCheckoutFaker.fake({
        establishmentId: accounts.foreignEstablishmentId,
        url: 'https://sandbox.asaas.com/checkoutSession/show?id=chk_foreign',
      }),
    )

    const openResponse = await getCurrentSubscription(accounts.managerToken)
    await checkouts.replace(attempt.id, {
      status: BillingCheckoutStatus.Cancelled,
      settledAt: fixture.datetimeProvider.now(),
    })
    const cancelledResponse = await getCurrentSubscription(accounts.managerToken)

    expect(openResponse.status).toBe(200)
    expect(openResponse.body.latestCheckout).toStrictEqual({
      status: 'open',
      paymentMethod: 'card',
      expiresAt: expiresAt.toISOString(),
      url: 'https://sandbox.asaas.com/checkoutSession/show?id=chk_open',
    })
    expect(subscriptionSummaryResponseSchema.safeParse(openResponse.body).success).toBe(
      true,
    )
    expect(cancelledResponse.status).toBe(200)
    expect(cancelledResponse.body.latestCheckout).toStrictEqual({
      status: 'cancelled',
      paymentMethod: 'card',
      expiresAt: expiresAt.toISOString(),
    })
    expect(JSON.stringify(cancelledResponse.body)).not.toContain('chk_foreign')
  })

  it.each([
    'javascript:alert(document.cookie)',
    'data:text/html,<script>alert(1)</script>',
    'ftp://files.example.com/pay',
    '',
  ])('refuses %j as the address of the latest checkout', (url) => {
    const summary = {
      ...PLAN,
      status: 'trial',
      trialUsedByEmail: false,
      canCancel: false,
      latestCheckout: {
        status: 'open',
        paymentMethod: 'card',
        expiresAt: fromNow(1).toISOString(),
        url,
      },
    }

    expect(subscriptionSummaryResponseSchema.safeParse(summary).success).toBe(false)
    expect(
      subscriptionSummaryResponseSchema.safeParse({
        ...summary,
        latestCheckout: { ...summary.latestCheckout, url: 'http://127.0.0.1:4010/i/pay' },
      }).success,
    ).toBe(true)
  })

  it('reports the paid period and the payment method of an active shop', async () => {
    const currentPeriodStartedAt = fromNow(-2)
    const currentPeriodEndsAt = fromNow(28)
    await fixture.seedSubscription({
      status: SubscriptionStatus.Active,
      currentPeriodStartedAt,
      currentPeriodEndsAt,
      paymentMethod: {
        type: PaymentMethodType.Card,
        status: PaymentMethodStatus.Active,
        brand: 'VISA',
        lastFourDigits: '4242',
        expirationMonth: 8,
        expirationYear: 2029,
      },
    })

    const response = await getCurrentSubscription(accounts.managerToken)

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({
      status: 'active',
      currentPeriodStartedAt: currentPeriodStartedAt.toISOString(),
      currentPeriodEndsAt: currentPeriodEndsAt.toISOString(),
      paymentMethod: {
        type: 'card',
        status: 'active',
        brand: 'VISA',
        lastFourDigits: '4242',
        expirationMonth: 8,
        expirationYear: 2029,
      },
    })
    expect(response.body).not.toHaveProperty('latestCheckout')
    expect(subscriptionSummaryResponseSchema.safeParse(response.body).success).toBe(true)
  })

  it('reports an Automatic Pix method without card fields', async () => {
    await fixture.seedSubscription({
      status: SubscriptionStatus.Active,
      currentPeriodStartedAt: fromNow(-2),
      currentPeriodEndsAt: fromNow(28),
      paymentMethod: {
        type: PaymentMethodType.AutomaticPix,
        status: PaymentMethodStatus.Pending,
      },
    })

    const response = await getCurrentSubscription(accounts.managerToken)

    expect(response.status).toBe(200)
    expect(response.body.paymentMethod).toStrictEqual({
      type: 'automatic-pix',
      status: 'pending',
    })
  })

  describe('cancellation', () => {
    const requestedAt = new Date('2026-07-02T12:00:00.000Z')
    const accessEndsAt = new Date('2026-07-16T03:00:00.000Z')
    const cancellation = {
      requestedAt: requestedAt.toISOString(),
      requestedByName: 'Carlo Mendes',
      accessEndsAt: accessEndsAt.toISOString(),
    }

    function setNow(instant: string) {
      vi.spyOn(fixture.datetimeProvider, 'now').mockReturnValue(new Date(instant))
    }

    // An older resumed row proves the summary reads only the latest one.
    async function seedHistory(subscription: Subscription) {
      await fixture.seedSubscriptionCancellation(subscription, {
        requestedByName: 'Ana Souza',
        requestedAt: new Date('2026-06-20T12:00:00.000Z'),
        resumedAt: new Date('2026-06-21T12:00:00.000Z'),
      })
      await fixture.seedSubscriptionCancellation(subscription, {
        requestedByName: 'Carlo Mendes',
        requestedAt,
        accessEndsAt,
      })
    }

    it('offers cancelling to an active shop and omits any past cancellation', async () => {
      setNow('2026-07-02T12:00:00.000Z')
      const subscription = await fixture.seedActiveSubscription()
      await fixture.seedSubscriptionCancellation(subscription, {
        resumedAt: new Date('2026-06-21T12:00:00.000Z'),
      })

      const response = await getCurrentSubscription(accounts.managerToken)

      expect(response.status).toBe(200)
      expect(response.body).toMatchObject({ status: 'active', canCancel: true })
      expect(response.body).not.toHaveProperty('cancellation')
      expect(subscriptionSummaryResponseSchema.safeParse(response.body).success).toBe(
        true,
      )
    })

    it.each([
      ['2026-07-10T12:00:00.000Z', 'cancellation-scheduled'],
      ['2026-07-16T03:00:00.000Z', 'blocked'],
    ])('reports the latest cancellation at %s as %s', async (now, status) => {
      setNow(now)
      await seedHistory(
        await fixture.seedActiveSubscription({
          status: SubscriptionStatus.CancellationScheduled,
          cancellationScheduledAt: accessEndsAt,
        }),
      )

      const response = await getCurrentSubscription(accounts.managerToken)

      expect(response.status).toBe(200)
      expect(response.body).toMatchObject({ status, canCancel: false })
      expect(response.body.cancellation).toStrictEqual(cancellation)
      expect(subscriptionSummaryResponseSchema.safeParse(response.body).success).toBe(
        true,
      )
    })

    it('keeps the cancellation after a declined re-subscription', async () => {
      setNow('2026-07-20T12:00:00.000Z')
      await seedHistory(
        await fixture.seedActiveSubscription({
          status: SubscriptionStatus.Blocked,
          cancellationScheduledAt: accessEndsAt,
        }),
      )
      await checkouts.add(
        BillingCheckoutFaker.fake({
          establishmentId: accounts.establishmentId,
          status: BillingCheckoutStatus.Declined,
          previousSubscriptionStatus: SubscriptionStatus.Blocked,
        }),
      )

      const response = await getCurrentSubscription(accounts.managerToken)

      expect(response.status).toBe(200)
      expect(response.body).toMatchObject({
        status: 'blocked',
        canCancel: false,
        latestCheckout: { status: 'declined' },
      })
      expect(response.body.cancellation).toStrictEqual(cancellation)
    })
  })
})
