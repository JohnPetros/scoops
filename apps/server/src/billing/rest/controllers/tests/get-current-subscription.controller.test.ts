import { SubscriptionStatus } from '@scoops/core/billing/domain/structures'
import { subscriptionSummaryResponseSchema } from '@scoops/validation'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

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

  beforeAll(async () => {
    auth = new BetterAuthFixture()
    fixture = await BillingModuleFixture.register(auth)
  })

  beforeEach(async () => fixture.reset(auth))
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
    })
    expect(subscriptionSummaryResponseSchema.safeParse(response.body).success).toBe(true)
    expect(foreignResponse.status).toBe(200)
    expect(foreignResponse.body).toEqual({
      ...PLAN,
      status: 'blocked',
      trialStartedAt: foreignTrialStartedAt.toISOString(),
      trialEndsAt: foreignTrialEndsAt.toISOString(),
      trialUsedByEmail: false,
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
})
