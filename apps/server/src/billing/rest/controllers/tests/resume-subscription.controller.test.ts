import type { Subscription } from '@scoops/core/billing/domain/entities'
import { SubscriptionStatus } from '@scoops/core/billing/domain/structures'
import type { BillingProvider } from '@scoops/core/billing/interfaces'
import { ServiceUnavailableError } from '@scoops/core/shared/domain/errors'
import { subscriptionSummaryResponseSchema } from '@scoops/validation'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { BILLING_PROVIDERS } from '@/billing/constants'
import { BillingModuleFixture } from '@/billing/fixtures/billing-module-fixture'
import { BetterAuthFixture } from '@/identity/fixtures/better-auth-fixture'

const NOW = new Date('2026-07-10T12:00:00.000Z')
const ACCESS_ENDS_AT = new Date('2026-07-16T03:00:00.000Z')
const RESUMED_EVENT = 'billing/subscription.resumed'
const CANNOT_RESUME_MESSAGE = 'Esta assinatura não pode ser mantida agora.'
const CHARGE_DUE_DATES = ['2026-07-15', '2026-08-15']
const IN_PROGRESS_MESSAGE =
  'Já existe uma alteração desta assinatura em andamento. Aguarde um instante e tente novamente.'

describe('Resume Subscription Controller [DELETE /subscriptions/cancellation]', () => {
  const accounts = BillingModuleFixture.accounts
  let fixture: BillingModuleFixture
  let auth: BetterAuthFixture

  beforeAll(async () => {
    auth = new BetterAuthFixture()
    fixture = await BillingModuleFixture.register(auth)
  })

  beforeEach(async () => {
    vi.restoreAllMocks()
    setNow(NOW)
    fixture.asaasStub.reset()
    await fixture.reset(auth)
  })
  afterAll(async () => fixture?.close())

  const stub = () => fixture.asaasStub

  function setNow(now: Date) {
    vi.spyOn(fixture.datetimeProvider, 'now').mockReturnValue(now)
  }

  function resume(sessionToken: string = accounts.managerToken) {
    return request(fixture.app.getHttpServer())
      .delete('/subscriptions/cancellation')
      .set('Cookie', auth.cookieFor(sessionToken))
  }

  async function seedCancelledShop(overrides: Partial<Subscription> = {}) {
    const subscription = await fixture.seedActiveSubscription({
      status: SubscriptionStatus.CancellationScheduled,
      cancellationScheduledAt: ACCESS_ENDS_AT,
      ...overrides,
    })
    const chargeIds = CHARGE_DUE_DATES.map((dueDate) =>
      String(
        stub().storePayment({
          subscription: subscription.providerSubscriptionId,
          dueDate,
          deleted: true,
        }).id,
      ),
    )
    await fixture.seedSubscriptionCancellation(subscription, {
      requestedByName: 'Carlo Mendes',
      removedProviderPaymentIds: chargeIds,
    })

    return { subscription, chargeIds }
  }

  // Keeps the first request inside the provider call, with the lock still held.
  function holdFirstCall(method: 'cancelSubscription' | 'resumeSubscription') {
    const provider = fixture.get<BillingProvider>(BILLING_PROVIDERS.billing)
    const callAsaas = provider[method].bind(provider) as (input: never) => Promise<never>
    let letGo = () => {}
    let arrived = () => {}
    const gate = new Promise<void>((resolve) => {
      letGo = resolve
    })
    const held = new Promise<void>((resolve) => {
      arrived = resolve
    })
    vi.spyOn(provider, method).mockImplementationOnce(async (input: unknown) => {
      arrived()
      await gate
      return callAsaas(input as never)
    })

    return { held, letGo: () => letGo() }
  }

  function stubbedRoutes() {
    return stub().requests.map((recorded) => `${recorded.method} ${recorded.path}`)
  }

  function findSubscription(establishmentId: string = accounts.establishmentId) {
    return fixture.subscriptions.findByEstablishmentId(establishmentId)
  }

  async function expectStillScheduled(stored: Subscription | undefined) {
    expect(await findSubscription()).toStrictEqual(stored)
    expect(await fixture.findSubscriptionCancellationRows()).toStrictEqual([
      expect.objectContaining({ resumedAt: null }),
    ])
    expect(await fixture.findOutboxEvents(RESUMED_EVENT)).toHaveLength(0)
  }

  it('restores the charges at Asaas and returns the subscription to active, even with a future trial end', async () => {
    const { subscription, chargeIds } = await seedCancelledShop({
      trialStartedAt: new Date('2026-07-06T00:00:00.000Z'),
      trialEndsAt: new Date('2026-07-20T00:00:00.000Z'),
    })

    const response = await resume()

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({ status: 'active', canCancel: true })
    expect(response.body).not.toHaveProperty('cancellation')
    expect(subscriptionSummaryResponseSchema.safeParse(response.body).success).toBe(true)
    expect(stubbedRoutes()).toStrictEqual([
      `POST /payments/${chargeIds[0]}/restore`,
      `POST /payments/${chargeIds[1]}/restore`,
      `PUT /subscriptions/${subscription.providerSubscriptionId}`,
    ])
    expect(stub().requestsTo('PUT /subscriptions/:id')[0]?.body).toStrictEqual({
      endDate: null,
    })
    const stored = await findSubscription()
    expect(stored?.status).toBe(SubscriptionStatus.Active)
    expect(stored?.cancellationScheduledAt).toBeUndefined()
    expect(await fixture.findSubscriptionCancellationRows()).toStrictEqual([
      expect.objectContaining({ resumedAt: NOW }),
    ])
    expect(await fixture.findOutboxEvents(RESUMED_EVENT)).toHaveLength(1)
  })

  it('refuses another resume while one waits for Asaas', async () => {
    const { chargeIds } = await seedCancelledShop()
    const { held, letGo } = holdFirstCall('resumeSubscription')
    const first = resume().then((response) => response)
    await held

    const second = await resume()

    expect(second.status).toBe(409)
    expect(second.body.message).toBe(IN_PROGRESS_MESSAGE)
    expect(stub().requests).toHaveLength(0)
    letGo()
    expect((await first).status).toBe(200)
    expect(stub().requestsTo('DELETE /payments/:id')).toHaveLength(0)
    for (const chargeId of chargeIds)
      expect(stub().findStoredPayment(chargeId)?.deleted).toBe(false)
    expect(await fixture.findOutboxEvents(RESUMED_EVENT)).toHaveLength(1)
  })

  it('releases the lock after a failure, so the next request runs', async () => {
    await seedCancelledShop()
    const provider = fixture.get<BillingProvider>(BILLING_PROVIDERS.billing)
    vi.spyOn(provider, 'resumeSubscription').mockRejectedValueOnce(
      new ServiceUnavailableError(),
    )
    const failed = await resume()

    const retried = await resume()

    expect(failed.status).toBe(503)
    expect(retried.status).toBe(200)
  })

  it('keeps the lock of the running request when an overtaken one releases late', async () => {
    await seedCancelledShop()
    const overtaken = await fixture.subscriptionChangeLock.acquire(
      accounts.establishmentId,
      -1_000,
    )
    const { held, letGo } = holdFirstCall('resumeSubscription')
    const running = resume().then((response) => response)
    await held

    await overtaken?.release()
    const another = await resume()

    expect(another.status).toBe(409)
    expect(another.body.message).toBe(IN_PROGRESS_MESSAGE)
    letGo()
    expect((await running).status).toBe(200)
  })

  it('takes over a lock that has expired', async () => {
    await seedCancelledShop()
    await fixture.subscriptionChangeLock.acquire(accounts.establishmentId, -1_000)

    const response = await resume()

    expect(response.status).toBe(200)
  })

  it('removes the restored charges again when the status changes before the write', async () => {
    const { chargeIds } = await seedCancelledShop()
    const provider = fixture.get<BillingProvider>(BILLING_PROVIDERS.billing)
    const resumeAtAsaas = provider.resumeSubscription.bind(provider)
    vi.spyOn(provider, 'resumeSubscription').mockImplementation(async (input) => {
      await resumeAtAsaas(input)
      await fixture.subscriptions.replace(accounts.establishmentId, {
        status: SubscriptionStatus.Blocked,
      })
    })

    const response = await resume()

    expect(response.status).toBe(409)
    expect((await findSubscription())?.status).toBe(SubscriptionStatus.Blocked)
    for (const chargeId of chargeIds)
      expect(stub().findStoredPayment(chargeId)?.deleted).toBe(true)
    expect(await fixture.findSubscriptionCancellationRows()).toStrictEqual([
      expect.objectContaining({ resumedAt: null }),
    ])
    expect(await fixture.findOutboxEvents(RESUMED_EVENT)).toHaveLength(0)
  })

  it.each(['2026-07-16T03:00:00.000Z', '2026-07-16T03:30:00.000Z'])(
    'answers 409 at %s, after the access end',
    async (at) => {
      setNow(new Date(at))
      await seedCancelledShop()
      const stored = await findSubscription()

      const response = await resume()

      expect(response.status).toBe(409)
      expect(response.body.message).toBe(CANNOT_RESUME_MESSAGE)
      expect(stub().requests).toHaveLength(0)
      await expectStillScheduled(stored)
    },
  )

  it('answers a request on an active shop with its summary and calls nothing', async () => {
    await fixture.seedActiveSubscription()

    const response = await resume()

    expect(response.status).toBe(200)
    expect(response.body.status).toBe('active')
    expect(stub().requests).toHaveLength(0)
    expect(await fixture.findOutboxEvents(RESUMED_EVENT)).toHaveLength(0)
  })

  it.each([
    [
      'in trial',
      {
        status: SubscriptionStatus.Trial,
        trialEndsAt: new Date('2026-07-20T00:00:00.000Z'),
      },
    ],
    [
      'awaiting the initial payment',
      { status: SubscriptionStatus.InitialPaymentPending },
    ],
    ['blocked', { status: SubscriptionStatus.Blocked }],
  ])('answers 409 for a shop %s', async (_description, overrides) => {
    await fixture.seedActiveSubscription(overrides)
    const stored = await findSubscription()

    const response = await resume()

    expect(response.status).toBe(409)
    expect(response.body.message).toBe(CANNOT_RESUME_MESSAGE)
    expect(stub().requests).toHaveLength(0)
    expect(await findSubscription()).toStrictEqual(stored)
    expect(await fixture.findOutboxEvents(RESUMED_EVENT)).toHaveLength(0)
  })

  it('answers 404 for a shop without a subscription', async () => {
    const response = await resume()

    expect(response.status).toBe(404)
    expect(response.body.message).toBe('Assinatura não encontrada.')
    expect(stub().requests).toHaveLength(0)
  })

  it('answers 503 and keeps the cancellation scheduled when Asaas fails', async () => {
    const { chargeIds } = await seedCancelledShop()
    const stored = await findSubscription()
    const recordProviderCall = vi.spyOn(fixture.telemetry, 'recordProviderCall')
    stub().fail('PUT /subscriptions/:id')

    const response = await resume()

    expect(response.status).toBe(503)
    expect(stubbedRoutes()).toEqual(
      expect.arrayContaining(chargeIds.map((chargeId) => `DELETE /payments/${chargeId}`)),
    )
    expect(
      stub()
        .requestsTo('PUT /subscriptions/:id')
        .map(({ body }) => body),
    ).toContainEqual({ endDate: '2026-07-14' })
    for (const chargeId of chargeIds)
      expect(stub().findStoredPayment(chargeId)?.deleted).toBe(true)
    await expectStillScheduled(stored)
    expect(recordProviderCall).toHaveBeenCalledWith(
      expect.objectContaining({
        dependency: 'billing-provider',
        operation: 'resumeSubscription',
        outcome: 'failure',
        errorClass: 'ServiceUnavailableError',
        durationMs: expect.any(Number),
      }),
    )
    for (const [call] of recordProviderCall.mock.calls)
      expect(call).toMatchObject({ operation: 'resumeSubscription', outcome: 'failure' })
  })

  it('puts the end date back when no charge was stored and Asaas does not answer the clear', async () => {
    const subscription = await fixture.seedActiveSubscription({
      status: SubscriptionStatus.CancellationScheduled,
      cancellationScheduledAt: ACCESS_ENDS_AT,
    })
    await fixture.seedSubscriptionCancellation(subscription, {
      removedProviderPaymentIds: [],
    })
    const stored = await findSubscription()
    stub().respondOnce('GET /subscriptions/:id', {
      body: stub().subscription({
        id: subscription.providerSubscriptionId,
        endDate: '2026-07-14',
      }),
    })
    stub().hangOnceAfterApplying('PUT /subscriptions/:id')

    const response = await resume()

    expect(response.status).toBe(503)
    expect(
      stub()
        .requestsTo('PUT /subscriptions/:id')
        .map(({ body }) => body),
    ).toStrictEqual([{ endDate: null }, { endDate: '2026-07-14' }])
    await expectStillScheduled(stored)
  })

  it('removes again a charge whose restore Asaas applied without answering', async () => {
    const { chargeIds } = await seedCancelledShop()
    const stored = await findSubscription()
    stub().hangOnceAfterApplying(`POST /payments/${chargeIds[0]}/restore`)

    const response = await resume()

    expect(response.status).toBe(503)
    expect(stubbedRoutes()).toContain(`DELETE /payments/${chargeIds[0]}`)
    expect(stub().requestsTo('PUT /subscriptions/:id')).toHaveLength(0)
    for (const chargeId of chargeIds)
      expect(stub().findStoredPayment(chargeId)?.deleted).toBe(true)
    await expectStillScheduled(stored)
  })

  it('counts a charge as restored when Asaas refuses because it is already restored', async () => {
    const { chargeIds } = await seedCancelledShop()
    const [alreadyRestoredId = ''] = chargeIds
    stub().respondOnce(`POST /payments/${alreadyRestoredId}/restore`, () => {
      stub().storePayment({
        ...stub().findStoredPayment(alreadyRestoredId),
        deleted: false,
      })

      return {
        status: 400,
        body: { errors: [{ code: 'invalid_action', description: 'Já restaurada.' }] },
      }
    })

    const response = await resume()

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({ status: 'active' })
    for (const chargeId of chargeIds)
      expect(stub().findStoredPayment(chargeId)?.deleted).toBe(false)
  })

  it('answers 503 and keeps the cancellation scheduled when Asaas refuses a charge that is still removed', async () => {
    const { chargeIds } = await seedCancelledShop()
    const stored = await findSubscription()
    stub().reject(`POST /payments/${chargeIds[0]}/restore`)

    const response = await resume()

    expect(response.status).toBe(503)
    expect(stubbedRoutes()).not.toContain(`DELETE /payments/${chargeIds[0]}`)
    expect(stub().requestsTo('PUT /subscriptions/:id')).toHaveLength(0)
    for (const chargeId of chargeIds)
      expect(stub().findStoredPayment(chargeId)?.deleted).toBe(true)
    await expectStillScheduled(stored)
  })

  it.each([
    ['an Operator of the shop', accounts.operatorToken, 403],
    ['an Operator of another shop', accounts.foreignOperatorToken, 403],
    ['an anonymous caller', undefined, 401],
  ])('rejects %s', async (_who, token, status) => {
    await seedCancelledShop()
    const stored = await findSubscription()

    const response = await (token
      ? resume(token)
      : request(fixture.app.getHttpServer()).delete('/subscriptions/cancellation'))

    expect(response.status).toBe(status)
    expect(stub().requests).toHaveLength(0)
    await expectStillScheduled(stored)
  })

  it("resumes only the shop of the Manager's session", async () => {
    await seedCancelledShop()
    const foreign = await seedCancelledShop({
      establishmentId: accounts.foreignEstablishmentId,
    })
    const foreignStored = await findSubscription(accounts.foreignEstablishmentId)

    const response = await resume()

    expect(response.status).toBe(200)
    expect(await findSubscription(accounts.foreignEstablishmentId)).toStrictEqual(
      foreignStored,
    )
    expect(
      await fixture.subscriptionCancellations.findLatestBySubscriptionId(
        foreign.subscription.id,
      ),
    ).not.toHaveProperty('resumedAt', NOW)
    for (const chargeId of foreign.chargeIds) {
      expect(stub().findStoredPayment(chargeId)?.deleted).toBe(true)
      expect(stubbedRoutes()).not.toContain(`POST /payments/${chargeId}/restore`)
    }
    expect(stubbedRoutes()).not.toContain(
      `PUT /subscriptions/${foreign.subscription.providerSubscriptionId}`,
    )
  })
})
