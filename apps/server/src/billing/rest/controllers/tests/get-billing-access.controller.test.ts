import { SubscriptionStatus } from '@scoops/core/billing/domain/structures'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { BillingModuleFixture } from '@/billing/fixtures/billing-module-fixture'
import { BetterAuthFixture } from '@/identity/fixtures/better-auth-fixture'

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000

describe('Get Billing Access Controller [GET /subscriptions/access]', () => {
  const accounts = BillingModuleFixture.accounts
  let fixture: BillingModuleFixture
  let auth: BetterAuthFixture

  beforeAll(async () => {
    auth = new BetterAuthFixture()
    fixture = await BillingModuleFixture.register(auth)
  })

  beforeEach(async () => {
    vi.restoreAllMocks()
    await fixture.reset(auth)
  })
  afterAll(async () => fixture?.close())

  function getAccess(sessionToken: string) {
    return request(fixture.app.getHttpServer())
      .get('/subscriptions/access')
      .set('Cookie', auth.cookieFor(sessionToken))
  }

  function fromNow(days: number) {
    return new Date(fixture.datetimeProvider.now().getTime() + days * DAY_IN_MILLISECONDS)
  }

  it("answers every profile with only its own shop's level and status", async () => {
    await fixture.seedSubscription({ trialEndsAt: fromNow(10) })
    await fixture.seedSubscription({
      establishmentId: accounts.foreignEstablishmentId,
      status: SubscriptionStatus.Blocked,
    })

    for (const sessionToken of [accounts.managerToken, accounts.operatorToken]) {
      const response = await getAccess(sessionToken)

      expect(response.status).toBe(200)
      expect(response.body).toEqual({ level: 'full', status: 'trial' })
    }

    for (const sessionToken of [
      accounts.foreignManagerToken,
      accounts.foreignOperatorToken,
    ]) {
      const response = await getAccess(sessionToken)

      expect(response.status).toBe(200)
      expect(response.body).toEqual({ level: 'restricted', status: 'blocked' })
    }
  })

  it('restricts a trial that has already ended as blocked', async () => {
    await fixture.seedSubscription({ trialEndsAt: fromNow(-1) })

    const response = await getAccess(accounts.managerToken)

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ level: 'restricted', status: 'blocked' })
  })

  it.each([
    ['2026-07-16T02:59:59.999Z', { level: 'full', status: 'cancellation-scheduled' }],
    ['2026-07-16T03:00:00.000Z', { level: 'restricted', status: 'blocked' }],
  ])('reads a cancelled cycle at %s', async (now, access) => {
    vi.spyOn(fixture.datetimeProvider, 'now').mockReturnValue(new Date(now))
    await fixture.seedActiveSubscription({
      status: SubscriptionStatus.CancellationScheduled,
      cancellationScheduledAt: new Date('2026-07-16T03:00:00.000Z'),
    })

    for (const sessionToken of [accounts.managerToken, accounts.operatorToken]) {
      const response = await getAccess(sessionToken)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(access)
    }
  })

  it('reports a shop without a subscription as pending', async () => {
    const response = await getAccess(accounts.operatorToken)

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ level: 'restricted', status: 'pending' })
  })

  it('rejects anonymous access', async () => {
    const response = await request(fixture.app.getHttpServer()).get(
      '/subscriptions/access',
    )

    expect(response.status).toBe(401)
  })
})
