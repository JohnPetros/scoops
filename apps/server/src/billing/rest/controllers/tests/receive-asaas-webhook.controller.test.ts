import {
  BillingCheckoutStatus,
  PaymentMethodType,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'
import type { BillingCheckoutsRepository } from '@scoops/core/billing/interfaces'
import { eq } from 'drizzle-orm'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { BILLING_REPOSITORIES } from '@/billing/constants'
import { billingProviderEventModel } from '@/billing/database/drizzle/models/billing-provider-event-model'
import { DrizzleBillingCheckoutsRepository } from '@/billing/database/drizzle/repositories/drizzle-billing-checkouts-repository'
import { BillingModuleFixture } from '@/billing/fixtures/billing-module-fixture'
import { BetterAuthFixture } from '@/identity/fixtures/better-auth-fixture'
import { DrizzleClient } from '@/shared/database/drizzle/drizzle-client'
import { eventModel } from '@/shared/database/drizzle/models/event-model'

const WEBHOOK_TOKEN = BillingModuleFixture.asaas.webhookToken
const RECEIVED_EVENT = 'billing/provider-event.received'
const EVENT_TIME = new Date('2026-06-05T13:00:00.000Z')

describe('Receive Asaas Webhook Controller [POST /billing/webhooks/asaas]', () => {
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
    fixture.asaasStub.reset()
    await fixture.reset(auth)
  })
  afterAll(async () => fixture?.close())

  function postWebhook(body: unknown, token?: string) {
    const webhook = request(fixture.app.getHttpServer()).post('/billing/webhooks/asaas')

    return (
      token === undefined ? webhook : webhook.set('asaas-access-token', token)
    ).send(body as object)
  }

  function authorizedWebhook(body: unknown) {
    return postWebhook(body, WEBHOOK_TOKEN)
  }

  function database() {
    return fixture.app.get(DrizzleClient).requireDatabase()
  }

  function findProviderEvents() {
    return database().select().from(billingProviderEventModel)
  }

  function findReceivedOutboxEvents() {
    return database()
      .select()
      .from(eventModel)
      .where(eq(eventModel.eventName, RECEIVED_EVENT))
  }

  async function expectNothingStored() {
    expect(await findProviderEvents()).toHaveLength(0)
    expect(await findReceivedOutboxEvents()).toHaveLength(0)
  }

  function openAttempt(establishmentId: string = accounts.establishmentId) {
    return checkouts.add({
      establishmentId,
      paymentMethod: PaymentMethodType.Card,
      status: BillingCheckoutStatus.Open,
      previousSubscriptionStatus: SubscriptionStatus.Trial,
      providerCheckoutId: `chk_${establishmentId.slice(0, 8)}`,
      url: 'https://sandbox.asaas.com/checkoutSession/show?id=chk',
      expiresAt: new Date(EVENT_TIME.getTime() + 60 * 60 * 1000),
    })
  }

  function paymentConfirmed(attemptId: string, id = 'evt_payment_confirmed_0001') {
    return {
      id,
      event: 'PAYMENT_CONFIRMED',
      dateCreated: '2026-06-05 10:00:00',
      payment: {
        object: 'payment',
        id: 'pay_000001',
        customer: 'cus_000001',
        subscription: 'sub_000001',
        externalReference: attemptId,
        status: 'CONFIRMED',
        value: 99.9,
        customerName: 'Maria Silva',
        customerEmail: 'maria@example.com',
      },
    }
  }

  describe('token', () => {
    const body = {
      id: 'evt_token_0001',
      event: 'PAYMENT_CONFIRMED',
      payment: { id: 'pay_token' },
    }
    const wrongToken = `${WEBHOOK_TOKEN.slice(0, -1)}!`

    it.each([
      ['without the token header', undefined],
      ['with a wrong token of the same length', wrongToken],
      ['with a shorter token', WEBHOOK_TOKEN.slice(0, 8)],
      ['with an empty token', ''],
    ])('answers 401 %s and stores nothing', async (_description, token) => {
      expect(wrongToken).toHaveLength(WEBHOOK_TOKEN.length)

      const response = await postWebhook(body, token)

      expect(response.status).toBe(401)
      expect(JSON.stringify(response.body)).not.toContain(WEBHOOK_TOKEN)
      await expectNothingStored()
    })

    it('needs no session', async () => {
      const response = await authorizedWebhook(body)

      expect(response.status).toBe(200)
      expect(response.text).toBe('')
    })
  })

  describe('envelope', () => {
    it.each([
      ['without id', { event: 'PAYMENT_CONFIRMED' }],
      ['without event', { id: 'evt_envelope_0001' }],
      ['with a numeric event', { id: 'evt_envelope_0002', event: 42 }],
      ['with an empty id', { id: '', event: 'PAYMENT_CONFIRMED' }],
      ['with an empty body', {}],
    ])('answers 422 for a body %s and stores nothing', async (_description, body) => {
      const response = await authorizedWebhook(body)

      expect(response.status).toBe(422)
      await expectNothingStored()
    })

    it.each(['payment', 'checkout', 'subscription', 'pixAutomaticAuthorization'])(
      'accepts a null %s object, stores the known event without a shop and starts nothing',
      async (key) => {
        const response = await authorizedWebhook({
          id: `evt_null_${key}_0001`,
          event: 'PAYMENT_CONFIRMED',
          dateCreated: '2026-06-05 10:00:00',
          [key]: null,
        })

        expect(response.status).toBe(200)
        expect(await findProviderEvents()).toEqual([
          expect.objectContaining({
            providerEventId: `evt_null_${key}_0001`,
            establishmentId: null,
          }),
        ])
        expect(await findReceivedOutboxEvents()).toHaveLength(0)
      },
    )

    it('accepts a null object on an event type that is not stored and stores nothing', async () => {
      const response = await authorizedWebhook({
        id: 'evt_null_unknown_0001',
        event: 'PAYMENT_CREATED',
        payment: null,
      })

      expect(response.status).toBe(200)
      await expectNothingStored()
    })

    it('accepts a real-shaped CHECKOUT_PAID event whose checkout subscription is an object', async () => {
      const attempt = await openAttempt()
      const body = {
        id: 'evt_checkout_paid_0001',
        event: 'CHECKOUT_PAID',
        dateCreated: '2026-06-05 10:12:41',
        checkout: {
          id: attempt.providerCheckoutId,
          link: null,
          status: 'PAID',
          minutesToExpire: 60,
          billingTypes: ['CREDIT_CARD'],
          chargeTypes: ['RECURRENT'],
          callback: {
            successUrl: 'http://127.0.0.1:4000/subscription?checkout=success',
            cancelUrl: 'http://127.0.0.1:4000/subscription?checkout=cancelled',
            expiredUrl: 'http://127.0.0.1:4000/subscription?checkout=expired',
          },
          items: [{ name: 'Scoops Completo', quantity: 1, value: 99.9 }],
          customer: 'cus_000001',
          subscription: { cycle: 'MONTHLY', endDate: null, nextDueDate: '2026-07-05' },
          externalReference: attempt.id,
        },
      }

      const response = await authorizedWebhook(body)

      expect(response.status).toBe(200)
      expect(await findProviderEvents()).toEqual([
        expect.objectContaining({
          providerEventId: 'evt_checkout_paid_0001',
          providerEventType: 'CHECKOUT_PAID',
          type: 'checkout-paid',
          establishmentId: accounts.establishmentId,
          providerCheckoutId: attempt.providerCheckoutId,
          providerCustomerId: 'cus_000001',
        }),
      ])
      expect(await findReceivedOutboxEvents()).toHaveLength(1)
    })
  })

  describe('stored events', () => {
    it('stores a known event with identifiers only and starts its processing', async () => {
      await fixture.seedSubscription()
      const attempt = await openAttempt()
      const foreignAttempt = await openAttempt(accounts.foreignEstablishmentId)

      const response = await authorizedWebhook(paymentConfirmed(attempt.id))

      expect(response.status).toBe(200)
      expect(response.text).toBe('')
      const rows = await findProviderEvents()
      expect(rows).toEqual([
        expect.objectContaining({
          providerEventId: 'evt_payment_confirmed_0001',
          providerEventType: 'PAYMENT_CONFIRMED',
          type: 'payment-confirmed',
          establishmentId: accounts.establishmentId,
          providerPaymentId: 'pay_000001',
          providerSubscriptionId: 'sub_000001',
          providerCustomerId: 'cus_000001',
          occurredAt: EVENT_TIME,
        }),
      ])
      expect(JSON.stringify(rows)).not.toContain('Maria Silva')
      expect(JSON.stringify(rows)).not.toContain('maria@example.com')
      const outbox = await findReceivedOutboxEvents()
      expect(outbox).toHaveLength(1)
      expect(outbox[0].payload).toMatchObject({
        establishmentId: accounts.establishmentId,
        providerEventId: 'evt_payment_confirmed_0001',
        type: 'payment-confirmed',
        checkoutId: attempt.id,
        providerSubscriptionId: 'sub_000001',
      })
      expect(JSON.stringify(outbox)).not.toContain('Maria Silva')
      expect(JSON.stringify(outbox)).not.toContain('maria@example.com')
      expect(fixture.asaasStub.requests).toHaveLength(0)
      expect(
        await checkouts.findOpenByEstablishmentId(accounts.foreignEstablishmentId),
      ).toStrictEqual(foreignAttempt)
      expect(
        (await fixture.subscriptions.findByEstablishmentId(accounts.establishmentId))
          ?.status,
      ).toBe(SubscriptionStatus.Trial)
    })

    it('resolves the shop from the stored Asaas subscription when the reference is absent', async () => {
      await fixture.seedSubscription({ providerSubscriptionId: 'sub_known_0001' })
      const body = {
        id: 'evt_by_subscription_0001',
        event: 'PAYMENT_RECEIVED',
        dateCreated: '2026-06-05 10:00:00',
        payment: { id: 'pay_by_subscription', subscription: 'sub_known_0001' },
      }

      const response = await authorizedWebhook(body)

      expect(response.status).toBe(200)
      expect(await findProviderEvents()).toEqual([
        expect.objectContaining({ establishmentId: accounts.establishmentId }),
      ])
      expect(await findReceivedOutboxEvents()).toHaveLength(1)
    })

    it('answers 200 for a repeated Asaas event id and changes nothing', async () => {
      const attempt = await openAttempt()
      const body = paymentConfirmed(attempt.id)

      const first = await authorizedWebhook(body)
      const second = await authorizedWebhook(body)

      expect(first.status).toBe(200)
      expect(second.status).toBe(200)
      expect(await findProviderEvents()).toHaveLength(1)
      expect(await findReceivedOutboxEvents()).toHaveLength(1)
    })
  })

  describe('Pix Automatic authorization events', () => {
    const PIX_SUBSCRIPTION_ID = 'sub_pix_authorization_0001'
    const PIX_CUSTOMER_ID = 'cus_pix_authorization_0001'

    function authorizationEvent(
      eventName: string,
      envelopeKey: 'pixAutomaticAuthorization' | 'authorization',
      identifiers: Record<string, string>,
    ) {
      return {
        id: `evt_${eventName.toLowerCase()}_0001`,
        event: eventName,
        dateCreated: '2026-06-05 10:00:00',
        [envelopeKey]: { id: 'auth_000001', status: 'ACTIVE', ...identifiers },
      }
    }

    it.each([
      [
        'PIX_AUTOMATIC_RECURRING_AUTHORIZATION_ACTIVATED',
        'pixAutomaticAuthorization',
        { subscription: PIX_SUBSCRIPTION_ID, customer: PIX_CUSTOMER_ID },
      ],
      [
        'PIX_AUTOMATIC_RECURRING_AUTHORIZATION_CANCELLED',
        'pixAutomaticAuthorization',
        { subscriptionId: PIX_SUBSCRIPTION_ID, customerId: PIX_CUSTOMER_ID },
      ],
      [
        'PIX_AUTOMATIC_RECURRING_AUTHORIZATION_EXPIRED',
        'authorization',
        { subscription: PIX_SUBSCRIPTION_ID, customerId: PIX_CUSTOMER_ID },
      ],
      [
        'PIX_AUTOMATIC_RECURRING_AUTHORIZATION_REFUSED',
        'authorization',
        { subscriptionId: PIX_SUBSCRIPTION_ID, customer: PIX_CUSTOMER_ID },
      ],
      [
        'PIX_AUTOMATIC_RECURRING_AUTHORIZATION_CREATED',
        'pixAutomaticAuthorization',
        { subscription: PIX_SUBSCRIPTION_ID, customer: PIX_CUSTOMER_ID },
      ],
    ] as const)(
      'stores %s with the authorization identifiers and starts its processing',
      async (eventName, envelopeKey, identifiers) => {
        await fixture.seedSubscription({
          providerSubscriptionId: PIX_SUBSCRIPTION_ID,
          providerCustomerId: PIX_CUSTOMER_ID,
        })
        const body = authorizationEvent(eventName, envelopeKey, identifiers)

        const response = await authorizedWebhook(body)

        expect(response.status).toBe(200)
        expect(await findProviderEvents()).toEqual([
          expect.objectContaining({
            providerEventId: body.id,
            providerEventType: eventName,
            type: 'pix-authorization-changed',
            establishmentId: accounts.establishmentId,
            providerSubscriptionId: PIX_SUBSCRIPTION_ID,
            providerCustomerId: PIX_CUSTOMER_ID,
            providerPaymentId: null,
            occurredAt: EVENT_TIME,
          }),
        ])
        const outbox = await findReceivedOutboxEvents()
        expect(outbox).toHaveLength(1)
        expect(outbox[0].payload).toMatchObject({
          establishmentId: accounts.establishmentId,
          providerEventId: body.id,
          type: 'pix-authorization-changed',
          providerSubscriptionId: PIX_SUBSCRIPTION_ID,
        })
        expect(outbox[0].payload).not.toHaveProperty('checkoutId')
      },
    )

    it.each([
      ['pixAutomaticAuthorization', 'customer'],
      ['authorization', 'customerId'],
    ] as const)(
      'resolves the shop from the %s %s when the authorization names no subscription',
      async (envelopeKey, customerKey) => {
        await fixture.seedSubscription({ providerCustomerId: PIX_CUSTOMER_ID })
        const body = authorizationEvent(
          'PIX_AUTOMATIC_RECURRING_AUTHORIZATION_ACTIVATED',
          envelopeKey,
          { [customerKey]: PIX_CUSTOMER_ID },
        )

        const response = await authorizedWebhook(body)

        expect(response.status).toBe(200)
        expect(await findProviderEvents()).toEqual([
          expect.objectContaining({
            establishmentId: accounts.establishmentId,
            providerSubscriptionId: null,
            providerCustomerId: PIX_CUSTOMER_ID,
          }),
        ])
        expect(await findReceivedOutboxEvents()).toHaveLength(1)
      },
    )

    it.each([
      ['subscription', 'pixAutomaticAuthorization'],
      ['subscriptionId', 'authorization'],
    ] as const)(
      'ties the open Pix attempt to the event through the %s of the %s',
      async (subscriptionKey, envelopeKey) => {
        const attempt = await checkouts.add({
          establishmentId: accounts.establishmentId,
          paymentMethod: PaymentMethodType.AutomaticPix,
          status: BillingCheckoutStatus.Open,
          previousSubscriptionStatus: SubscriptionStatus.Trial,
          providerSubscriptionId: PIX_SUBSCRIPTION_ID,
          providerPaymentId: 'pay_pix_authorization_0001',
          url: 'https://sandbox.asaas.com/i/pay_pix_authorization_0001',
          expiresAt: new Date(EVENT_TIME.getTime() + 60 * 60 * 1000),
        })
        const body = authorizationEvent(
          'PIX_AUTOMATIC_RECURRING_AUTHORIZATION_ACTIVATED',
          envelopeKey,
          { [subscriptionKey]: PIX_SUBSCRIPTION_ID },
        )

        const response = await authorizedWebhook(body)

        expect(response.status).toBe(200)
        expect(await findProviderEvents()).toEqual([
          expect.objectContaining({
            establishmentId: accounts.establishmentId,
            providerSubscriptionId: PIX_SUBSCRIPTION_ID,
          }),
        ])
        const outbox = await findReceivedOutboxEvents()
        expect(outbox).toHaveLength(1)
        expect(outbox[0].payload).toMatchObject({
          establishmentId: accounts.establishmentId,
          checkoutId: attempt.id,
          providerSubscriptionId: PIX_SUBSCRIPTION_ID,
        })
      },
    )
  })

  describe('events that are not applied', () => {
    it('answers 200 and stores nothing for an event type outside the list', async () => {
      const response = await authorizedWebhook({
        id: 'evt_unlisted_0001',
        event: 'PAYMENT_CREATED',
        payment: { id: 'pay_unlisted', externalReference: 'pedido-123' },
      })

      expect(response.status).toBe(200)
      await expectNothingStored()
    })

    it('stores an event that resolves to no shop without an outbox event', async () => {
      const response = await authorizedWebhook({
        id: 'evt_unresolved_0001',
        event: 'PAYMENT_CONFIRMED',
        dateCreated: '2026-06-05 10:00:00',
        payment: {
          id: 'pay_unresolved',
          subscription: 'sub_unknown',
          customer: 'cus_unknown',
          externalReference: '5b7c3b0e-3b5e-4c1c-9d4f-6f2f7a1a9e11',
        },
      })

      expect(response.status).toBe(200)
      expect(await findProviderEvents()).toEqual([
        expect.objectContaining({
          providerEventId: 'evt_unresolved_0001',
          establishmentId: null,
        }),
      ])
      expect(await findReceivedOutboxEvents()).toHaveLength(0)
    })

    it('never looks up a reference that is not a UUID', async () => {
      const findById = vi.spyOn(DrizzleBillingCheckoutsRepository.prototype, 'findById')

      const response = await authorizedWebhook({
        id: 'evt_foreign_reference_0001',
        event: 'PAYMENT_CONFIRMED',
        dateCreated: '2026-06-05 10:00:00',
        payment: { id: 'pay_foreign', externalReference: 'pedido-123' },
      })

      expect(response.status).toBe(200)
      expect(findById).not.toHaveBeenCalled()
      expect(await findProviderEvents()).toEqual([
        expect.objectContaining({
          providerEventId: 'evt_foreign_reference_0001',
          establishmentId: null,
        }),
      ])
      expect(await findReceivedOutboxEvents()).toHaveLength(0)
    })
  })
})
