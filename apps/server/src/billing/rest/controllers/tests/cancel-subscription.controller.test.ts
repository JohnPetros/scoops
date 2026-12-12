import type { Subscription } from '@scoops/core/billing/domain/entities'
import {
  PaymentMethodStatus,
  PaymentMethodType,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'
import type { BillingProvider } from '@scoops/core/billing/interfaces'
import { ServiceUnavailableError } from '@scoops/core/shared/domain/errors'
import type { UsersRepository } from '@scoops/core/identity/interfaces'
import { subscriptionSummaryResponseSchema } from '@scoops/validation'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { BILLING_PROVIDERS } from '@/billing/constants'
import { BillingModuleFixture } from '@/billing/fixtures/billing-module-fixture'
import { IDENTITY_REPOSITORIES } from '@/identity/constants'
import { BetterAuthFixture } from '@/identity/fixtures/better-auth-fixture'

const NOW = new Date('2026-07-02T12:00:00.000Z')
const ACCESS_ENDS_AT = new Date('2026-07-16T03:00:00.000Z')
const SCHEDULED_EVENT = 'billing/subscription.cancellation-scheduled'
const CANNOT_CANCEL_MESSAGE = 'Esta assinatura não pode ser cancelada agora.'

type Shop = {
  readonly at?: string
  readonly subscription: Partial<Subscription>
}

const INELIGIBLE_SHOPS: readonly (readonly [string, Shop])[] = [
  ['active on the due date', { at: '2026-07-15T03:00:00.000Z', subscription: {} }],
  ['active without a period end', { subscription: { currentPeriodEndsAt: undefined } }],
  [
    'active without an Asaas subscription',
    { subscription: { providerSubscriptionId: undefined } },
  ],
  [
    'in trial',
    {
      subscription: {
        status: SubscriptionStatus.Trial,
        trialEndsAt: new Date('2026-07-10T00:00:00.000Z'),
      },
    },
  ],
  [
    'awaiting the initial payment',
    { subscription: { status: SubscriptionStatus.InitialPaymentPending } },
  ],
  [
    'blocked by a cancelled cycle',
    {
      at: ACCESS_ENDS_AT.toISOString(),
      subscription: {
        status: SubscriptionStatus.CancellationScheduled,
        cancellationScheduledAt: ACCESS_ENDS_AT,
      },
    },
  ],
  ['blocked', { subscription: { status: SubscriptionStatus.Blocked } }],
]
const IN_PROGRESS_MESSAGE =
  'Já existe uma alteração desta assinatura em andamento. Aguarde um instante e tente novamente.'

describe('Cancel Subscription Controller [POST /subscriptions/cancellation]', () => {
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

  function cancel(sessionToken: string = accounts.managerToken) {
    return request(fixture.app.getHttpServer())
      .post('/subscriptions/cancellation')
      .set('Cookie', auth.cookieFor(sessionToken))
  }

  async function seedPayingShop(overrides: Partial<Subscription> = {}) {
    const subscription = await fixture.seedActiveSubscription(overrides)
    const chargeIds = fixture.seedPendingCharges(subscription)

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

  async function expectNothingRecorded() {
    expect(await fixture.findSubscriptionCancellationRows()).toHaveLength(0)
    expect(await fixture.findOutboxEvents(SCHEDULED_EVENT)).toHaveLength(0)
  }

  it('removes the pending charges at Asaas and then schedules the cancellation with its history and event', async () => {
    await fixture
      .get<UsersRepository>(IDENTITY_REPOSITORIES.users)
      .replace(accounts.establishmentId, accounts.managerId, { name: 'Carlo Mendes' })
    const { subscription, chargeIds } = await seedPayingShop()

    const response = await cancel().send({ reason: 'other-system' })

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({
      status: 'cancellation-scheduled',
      canCancel: false,
      cancellation: {
        requestedAt: NOW.toISOString(),
        requestedByName: 'Carlo Mendes',
        accessEndsAt: ACCESS_ENDS_AT.toISOString(),
      },
    })
    expect(subscriptionSummaryResponseSchema.safeParse(response.body).success).toBe(true)
    expect(stubbedRoutes()).toStrictEqual([
      'GET /payments',
      `DELETE /payments/${chargeIds[0]}`,
      `DELETE /payments/${chargeIds[1]}`,
      `PUT /subscriptions/${subscription.providerSubscriptionId}`,
    ])
    expect(stub().requestsTo('GET /payments')[0]?.query).toMatchObject({
      subscription: subscription.providerSubscriptionId,
      status: 'PENDING',
    })
    expect(stub().requestsTo('PUT /subscriptions/:id')[0]?.body).toStrictEqual({
      endDate: '2026-07-14',
    })
    expect(await findSubscription()).toMatchObject({
      status: SubscriptionStatus.CancellationScheduled,
      cancellationScheduledAt: ACCESS_ENDS_AT,
    })
    expect(await fixture.findSubscriptionCancellationRows()).toStrictEqual([
      expect.objectContaining({
        establishmentId: accounts.establishmentId,
        subscriptionId: subscription.id,
        requestedByUserId: accounts.managerId,
        requestedByName: 'Carlo Mendes',
        reason: 'other-system',
        requestedAt: NOW,
        accessEndsAt: ACCESS_ENDS_AT,
        removedProviderPaymentIds: chargeIds,
        resumedAt: null,
      }),
    ])
    expect(await fixture.findOutboxEvents(SCHEDULED_EVENT)).toHaveLength(1)
  })

  it('cancels an Automatic Pix subscription and marks its authorization cancelled', async () => {
    const { chargeIds } = await seedPayingShop({
      paymentMethod: {
        type: PaymentMethodType.AutomaticPix,
        status: PaymentMethodStatus.Active,
      },
    })

    const response = await cancel()

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({
      status: 'cancellation-scheduled',
      paymentMethod: { type: 'automatic-pix', status: 'cancelled' },
    })
    for (const chargeId of chargeIds)
      expect(stub().findStoredPayment(chargeId)?.deleted).toBe(true)
    expect(stubbedRoutes()).not.toContain('GET /pix/automatic/authorizations')
    expect((await findSubscription())?.paymentMethod).toStrictEqual({
      type: PaymentMethodType.AutomaticPix,
      status: PaymentMethodStatus.Cancelled,
    })
  })

  it.each([
    ['no body', undefined],
    ['an empty body', {}],
  ])(
    'schedules the cancellation without a reason with %s',
    async (_description, body) => {
      await seedPayingShop()

      const response = await (body ? cancel().send(body) : cancel())

      expect(response.status).toBe(200)
      expect(response.body.status).toBe('cancellation-scheduled')
      expect(await fixture.findSubscriptionCancellationRows()).toStrictEqual([
        expect.objectContaining({ reason: null }),
      ])
    },
  )

  it('answers 422 for an unknown reason and sends nothing to Asaas', async () => {
    await seedPayingShop()

    const response = await cancel().send({ reason: 'unknown' })

    expect(response.status).toBe(422)
    expect(stub().requests).toHaveLength(0)
    expect((await findSubscription())?.status).toBe(SubscriptionStatus.Active)
    await expectNothingRecorded()
  })

  it.each(INELIGIBLE_SHOPS)(
    'answers 409 for a shop %s and changes nothing',
    async (_description, shop) => {
      if (shop.at) setNow(new Date(shop.at))
      await seedPayingShop(shop.subscription)
      const stored = await findSubscription()

      const response = await cancel()

      expect(response.status).toBe(409)
      expect(response.body.message).toBe(CANNOT_CANCEL_MESSAGE)
      expect(stub().requests).toHaveLength(0)
      expect(await findSubscription()).toStrictEqual(stored)
      await expectNothingRecorded()
    },
  )

  it('answers 404 for a shop without a subscription', async () => {
    const response = await cancel()

    expect(response.status).toBe(404)
    expect(response.body.message).toBe('Assinatura não encontrada.')
    expect(stub().requests).toHaveLength(0)
    await expectNothingRecorded()
  })

  it('answers a repeated request with the same summary without calling Asaas again', async () => {
    await seedPayingShop()
    const first = await cancel().send({ reason: 'low-usage' })
    stub().reset()

    const second = await cancel().send({ reason: 'other' })

    expect(second.status).toBe(200)
    expect(second.body).toStrictEqual(first.body)
    expect(stub().requests).toHaveLength(0)
    expect(await fixture.findSubscriptionCancellationRows()).toStrictEqual([
      expect.objectContaining({ reason: 'low-usage' }),
    ])
    expect(await fixture.findOutboxEvents(SCHEDULED_EVENT)).toHaveLength(1)
  })

  it('refuses another change while one waits for Asaas and still serves another shop', async () => {
    await seedPayingShop()
    await seedPayingShop({ establishmentId: accounts.foreignEstablishmentId })
    const { held, letGo } = holdFirstCall('cancelSubscription')
    const first = cancel().then((response) => response)
    await held

    const secondCancel = await cancel()
    const resumeAttempt = await request(fixture.app.getHttpServer())
      .delete('/subscriptions/cancellation')
      .set('Cookie', auth.cookieFor(accounts.managerToken))

    for (const refused of [secondCancel, resumeAttempt]) {
      expect(refused.status).toBe(409)
      expect(refused.body.message).toBe(IN_PROGRESS_MESSAGE)
    }
    expect(stub().requests).toHaveLength(0)
    await expectNothingRecorded()

    const otherShop = await cancel(accounts.foreignManagerToken)
    letGo()

    expect(otherShop.status).toBe(200)
    expect((await first).status).toBe(200)
    expect(stub().requestsTo('POST /payments/:id/restore')).toHaveLength(0)
    expect(await fixture.findSubscriptionCancellationRows()).toHaveLength(2)
    expect(await fixture.findOutboxEvents(SCHEDULED_EVENT)).toHaveLength(2)
  })

  it('releases the lock after a failure, so the next request runs', async () => {
    await seedPayingShop()
    const provider = fixture.get<BillingProvider>(BILLING_PROVIDERS.billing)
    vi.spyOn(provider, 'cancelSubscription').mockRejectedValueOnce(
      new ServiceUnavailableError(),
    )
    const failed = await cancel()

    const retried = await cancel()

    expect(failed.status).toBe(503)
    expect(retried.status).toBe(200)
  })

  it.each([
    ['takes over a lock that has expired', -1_000, 200],
    ['keeps refusing while the lock has not expired', 60_000, 409],
  ])('%s', async (_description, duration, status) => {
    await seedPayingShop()
    await fixture.subscriptionChangeLock.acquire(accounts.establishmentId, duration)

    const response = await cancel()

    expect(response.status).toBe(status)
  })

  it.each([
    [
      'answers 500 to the second charge removal',
      (chargeIds: string[]) => stub().fail(`DELETE /payments/${chargeIds[1]}`),
      1,
      [],
    ],
    [
      'hangs past the timeout on the subscription update',
      () => stub().hang('PUT /subscriptions/:id'),
      2,
      [{ endDate: '2026-07-14' }, { endDate: null }],
    ],
  ])(
    'answers 503 and leaves nothing changed when Asaas %s',
    async (_description, breakAsaas, removedCount, endDateUpdates) => {
      const { chargeIds } = await seedPayingShop()
      const stored = await findSubscription()
      const recordProviderCall = vi.spyOn(fixture.telemetry, 'recordProviderCall')
      breakAsaas(chargeIds)

      const response = await cancel()

      expect(response.status).toBe(503)
      expect(stubbedRoutes()).toEqual(
        expect.arrayContaining(
          chargeIds
            .slice(0, removedCount)
            .map((chargeId) => `POST /payments/${chargeId}/restore`),
        ),
      )
      expect(
        stub()
          .requestsTo('PUT /subscriptions/:id')
          .map(({ body }) => body),
      ).toEqual(endDateUpdates)
      for (const chargeId of chargeIds)
        expect(stub().findStoredPayment(chargeId)?.deleted).toBe(false)
      expect(await findSubscription()).toStrictEqual(stored)
      await expectNothingRecorded()
      expect(recordProviderCall).toHaveBeenCalledWith(
        expect.objectContaining({
          dependency: 'billing-provider',
          operation: 'cancelSubscription',
          outcome: 'failure',
          errorClass: 'ServiceUnavailableError',
          durationMs: expect.any(Number),
        }),
      )
      for (const [call] of recordProviderCall.mock.calls)
        expect(call).toMatchObject({
          operation: 'cancelSubscription',
          outcome: 'failure',
        })
    },
  )

  it('keeps a pending charge due before the last day of access', async () => {
    const { chargeIds, subscription } = await seedPayingShop()
    const [earlierChargeId = ''] = fixture.seedPendingCharges(subscription, [
      '2026-06-15',
    ])

    const response = await cancel()

    expect(response.status).toBe(200)
    expect(stubbedRoutes()).not.toContain(`DELETE /payments/${earlierChargeId}`)
    expect(stub().findStoredPayment(earlierChargeId)?.deleted).toBe(false)
    expect(await fixture.findSubscriptionCancellationRows()).toStrictEqual([
      expect.objectContaining({ removedProviderPaymentIds: chargeIds }),
    ])
  })

  it('restores a charge whose removal Asaas applied without answering', async () => {
    const { chargeIds } = await seedPayingShop()
    const stored = await findSubscription()
    stub().hangOnceAfterApplying(`DELETE /payments/${chargeIds[0]}`)

    const response = await cancel()

    expect(response.status).toBe(503)
    expect(stubbedRoutes()).toContain(`POST /payments/${chargeIds[0]}/restore`)
    expect(stub().requestsTo('PUT /subscriptions/:id')).toHaveLength(0)
    for (const chargeId of chargeIds)
      expect(stub().findStoredPayment(chargeId)?.deleted).toBe(false)
    expect(await findSubscription()).toStrictEqual(stored)
    await expectNothingRecorded()
  })

  it('counts a charge as removed when Asaas refuses because it is already removed', async () => {
    const { chargeIds } = await seedPayingShop()
    const [alreadyRemovedId = ''] = chargeIds
    stub().respondOnce(`DELETE /payments/${alreadyRemovedId}`, () => {
      stub().storePayment({
        ...stub().findStoredPayment(alreadyRemovedId),
        deleted: true,
      })

      return {
        status: 400,
        body: { errors: [{ code: 'invalid_action', description: 'Já removida.' }] },
      }
    })

    const response = await cancel()

    expect(response.status).toBe(200)
    expect(await fixture.findSubscriptionCancellationRows()).toStrictEqual([
      expect.objectContaining({ removedProviderPaymentIds: chargeIds }),
    ])
  })

  it('answers 503 and changes nothing when Asaas refuses a charge that is still pending', async () => {
    const { chargeIds } = await seedPayingShop()
    const stored = await findSubscription()
    stub().reject(`DELETE /payments/${chargeIds[0]}`)

    const response = await cancel()

    expect(response.status).toBe(503)
    expect(stubbedRoutes()).not.toContain(`POST /payments/${chargeIds[0]}/restore`)
    expect(stub().requestsTo('PUT /subscriptions/:id')).toHaveLength(0)
    for (const chargeId of chargeIds)
      expect(stub().findStoredPayment(chargeId)?.deleted).toBe(false)
    expect(await findSubscription()).toStrictEqual(stored)
    await expectNothingRecorded()
  })

  it.each([
    ['an Operator of the shop', accounts.operatorToken, 403],
    ['an Operator of another shop', accounts.foreignOperatorToken, 403],
    ['an anonymous caller', undefined, 401],
  ])('rejects %s', async (_who, token, status) => {
    await seedPayingShop()
    await seedPayingShop({ establishmentId: accounts.foreignEstablishmentId })

    const response = await (token
      ? cancel(token)
      : request(fixture.app.getHttpServer()).post('/subscriptions/cancellation'))

    expect(response.status).toBe(status)
    expect(stub().requests).toHaveLength(0)
    await expectNothingRecorded()
  })

  it("cancels only the shop of the Manager's session", async () => {
    await seedPayingShop()
    const foreign = await seedPayingShop({
      establishmentId: accounts.foreignEstablishmentId,
    })
    const foreignStored = await findSubscription(accounts.foreignEstablishmentId)

    const response = await cancel().send({ reason: 'other' })

    expect(response.status).toBe(200)
    expect(await findSubscription(accounts.foreignEstablishmentId)).toStrictEqual(
      foreignStored,
    )
    expect(await fixture.findSubscriptionCancellationRows()).toStrictEqual([
      expect.objectContaining({ establishmentId: accounts.establishmentId }),
    ])
    for (const chargeId of foreign.chargeIds) {
      expect(stub().findStoredPayment(chargeId)?.deleted).toBe(false)
      expect(stubbedRoutes()).not.toContain(`DELETE /payments/${chargeId}`)
    }
    expect(stubbedRoutes()).not.toContain(
      `PUT /subscriptions/${foreign.subscription.providerSubscriptionId}`,
    )
  })
})
