import { BillingProfileFaker } from '@scoops/core/billing/domain/entities/fakers'
import {
  BillingCheckoutStatus,
  BillingHolderType,
  BrazilianState,
  PaymentMethodType,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'
import type {
  BillingAcceptancesRepository,
  BillingCheckoutsRepository,
  BillingProfilesRepository,
} from '@scoops/core/billing/interfaces'
import { billingCheckoutResponseSchema } from '@scoops/validation'
import { eq } from 'drizzle-orm'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { BILLING_REPOSITORIES } from '@/billing/constants'
import { DrizzleBillingCheckoutsRepository } from '@/billing/database/drizzle/repositories/drizzle-billing-checkouts-repository'
import { BillingModuleFixture } from '@/billing/fixtures/billing-module-fixture'
import { BetterAuthFixture } from '@/identity/fixtures/better-auth-fixture'
import { DrizzleClient } from '@/shared/database/drizzle/drizzle-client'
import { eventModel } from '@/shared/database/drizzle/models/event-model'
import { EnvProvider } from '@/shared/provision/env/env-provider'

const NOW = new Date('2026-06-05T13:00:00.000Z')
const CANCELLED_CYCLE_END = new Date('2026-07-16T03:00:00.000Z')
const HOUR_IN_MILLISECONDS = 60 * 60 * 1000
const DAY_IN_MILLISECONDS = 24 * HOUR_IN_MILLISECONDS
const TRIAL_STARTED_AT = new Date(NOW.getTime() - 4 * DAY_IN_MILLISECONDS)
const TRIAL_ENDS_AT = new Date(NOW.getTime() + 10 * DAY_IN_MILLISECONDS)
const CARD_CHECKOUT_LINK =
  'https://sandbox.asaas.com/checkoutSession/show?id=chk_card_0001'
const CANNOT_START_MESSAGE = 'Esta loja não pode iniciar uma assinatura agora.'
const PREPARING_MESSAGE =
  'Um pagamento já está sendo preparado. Tente novamente em instantes.'
const PROCESSING_MESSAGE =
  'Seu pagamento anterior já está sendo processado. Aguarde a confirmação.'
const ASAAS_REFUSED_MESSAGE =
  'O Asaas não aceitou esses dados. Confira e tente novamente.'

const CARD = { paymentMethod: 'card', termsAccepted: true }
const AUTOMATIC_PIX = { paymentMethod: 'automatic-pix', termsAccepted: true }

describe('Start Billing Checkout Controller [POST /subscriptions/checkout]', () => {
  const accounts = BillingModuleFixture.accounts
  let fixture: BillingModuleFixture
  let auth: BetterAuthFixture
  let profiles: BillingProfilesRepository
  let checkouts: BillingCheckoutsRepository
  let acceptances: BillingAcceptancesRepository
  let webAppUrl: string

  beforeAll(async () => {
    auth = new BetterAuthFixture()
    fixture = await BillingModuleFixture.register(auth)
    profiles = fixture.get<BillingProfilesRepository>(BILLING_REPOSITORIES.profiles)
    checkouts = fixture.get<BillingCheckoutsRepository>(BILLING_REPOSITORIES.checkouts)
    acceptances = fixture.get<BillingAcceptancesRepository>(
      BILLING_REPOSITORIES.acceptances,
    )
    webAppUrl = fixture.get(EnvProvider).get('SCOOPS_WEB_APP_URL')
  })

  beforeEach(async () => {
    vi.restoreAllMocks()
    vi.spyOn(fixture.datetimeProvider, 'now').mockReturnValue(NOW)
    fixture.asaasStub.reset()
    await fixture.reset(auth)
  })
  afterAll(async () => fixture?.close())

  const stub = () => fixture.asaasStub

  function startCheckout(sessionToken: string, body: unknown = CARD) {
    return request(fixture.app.getHttpServer())
      .post('/subscriptions/checkout')
      .set('Cookie', auth.cookieFor(sessionToken))
      .send(body as object)
  }

  function startAsManager(body: unknown = CARD) {
    return startCheckout(accounts.managerToken, body)
  }

  function seedProfile(establishmentId: string = accounts.establishmentId) {
    return profiles.add(
      BillingProfileFaker.fake({
        establishmentId,
        holderType: BillingHolderType.Company,
        holderName: 'Gelateria Centro Ltda',
        taxId: '11222333000181',
        billingEmail: 'financeiro@gelateria.example.com',
        phone: '11987654321',
        address: {
          postalCode: '01310100',
          street: 'Avenida Paulista',
          number: '1578',
          neighborhood: 'Bela Vista',
          city: 'São Paulo',
          state: BrazilianState.SP,
          country: 'BR',
        },
      }),
    )
  }

  async function seedTrialShop(establishmentId: string = accounts.establishmentId) {
    await seedProfile(establishmentId)

    return fixture.seedSubscription({
      establishmentId,
      status: SubscriptionStatus.Trial,
      trialStartedAt: TRIAL_STARTED_AT,
      trialEndsAt: TRIAL_ENDS_AT,
    })
  }

  async function seedBlockedShop(providerCustomerId?: string) {
    await seedProfile()

    return fixture.seedSubscription({
      status: SubscriptionStatus.Blocked,
      trialStartedAt: new Date(NOW.getTime() - 30 * DAY_IN_MILLISECONDS),
      trialEndsAt: new Date(NOW.getTime() - 16 * DAY_IN_MILLISECONDS),
      providerCustomerId,
    })
  }

  async function seedCancelledShop() {
    await seedProfile()

    return fixture.seedActiveSubscription({
      status: SubscriptionStatus.CancellationScheduled,
      cancellationScheduledAt: CANCELLED_CYCLE_END,
    })
  }

  async function findOpenAttempt(establishmentId = accounts.establishmentId) {
    const attempt = await checkouts.findOpenByEstablishmentId(establishmentId)

    if (!attempt) throw new Error('Expected an open checkout attempt.')

    return attempt
  }

  async function findCheckoutStartedEvents() {
    return fixture.app
      .get(DrizzleClient)
      .requireDatabase()
      .select()
      .from(eventModel)
      .where(eq(eventModel.eventName, 'billing/checkout.started'))
  }

  function stubbedRoutes() {
    return stub().requests.map((recorded) => `${recorded.method} ${recorded.path}`)
  }

  function openCardCheckoutAtAsaas() {
    stub().respond('POST /checkouts', {
      body: { id: 'chk_card_0001', link: CARD_CHECKOUT_LINK },
    })
  }

  describe('acceptance evidence', () => {
    it('records the acceptance with the shop, the Manager, the current versions, the proxied client IP and the time', async () => {
      await seedTrialShop()
      openCardCheckoutAtAsaas()

      const response = await startAsManager({
        ...CARD,
        termsVersion: '9.9',
        privacyVersion: '9.9',
      }).set('X-Forwarded-For', '198.51.100.9, 203.0.113.7, 10.0.0.2')

      expect(response.status).toBe(201)
      expect(
        await acceptances.findLatestByEstablishmentId(accounts.establishmentId),
      ).toMatchObject({
        establishmentId: accounts.establishmentId,
        userId: accounts.managerId,
        termsVersion: '0.3 — minuta',
        privacyVersion: '0.2 — minuta',
        ipAddress: '203.0.113.7',
        acceptedAt: NOW,
      })
    })

    it.each([
      ['one trusted proxy', '198.51.100.9, 203.0.113.7', '203.0.113.7'],
      [
        'forged entries before the last untrusted address',
        '10.0.0.9, 198.51.100.9, 192.0.2.50',
        '192.0.2.50',
      ],
    ])(
      'records the last untrusted forwarded address with %s',
      async (_description, forwardedFor, expectedIp) => {
        await seedTrialShop()
        openCardCheckoutAtAsaas()

        const response = await startAsManager(CARD).set('X-Forwarded-For', forwardedFor)

        expect(response.status).toBe(201)
        expect(
          await acceptances.findLatestByEstablishmentId(accounts.establishmentId),
        ).toMatchObject({ ipAddress: expectedIp })
      },
    )

    it('records the socket address when no forwarded address is sent', async () => {
      await seedTrialShop()
      openCardCheckoutAtAsaas()

      const response = await startAsManager(CARD)

      expect(response.status).toBe(201)
      expect(
        (await acceptances.findLatestByEstablishmentId(accounts.establishmentId))
          ?.ipAddress,
      ).toMatch(/^(::ffff:)?127\.0\.0\.1$|^::1$/)
    })

    it.each([
      ['missing', { paymentMethod: 'card' }],
      ['false', { paymentMethod: 'card', termsAccepted: false }],
      ['not a boolean', { paymentMethod: 'card', termsAccepted: 'true' }],
    ])(
      'answers 422 when the acceptance is %s and writes nothing',
      async (_description, body) => {
        await seedTrialShop()

        const response = await startAsManager(body)

        expect(response.status).toBe(422)
        expect(
          await acceptances.findLatestByEstablishmentId(accounts.establishmentId),
        ).toBeUndefined()
        expect(
          await checkouts.findLatestByEstablishmentId(accounts.establishmentId),
        ).toBeUndefined()
        expect(stub().requests).toHaveLength(0)
      },
    )

    it('answers 422 for an unknown payment method', async () => {
      await seedTrialShop()

      const response = await startAsManager({
        paymentMethod: 'boleto',
        termsAccepted: true,
      })

      expect(response.status).toBe(422)
      expect(stub().requests).toHaveLength(0)
    })
  })

  describe('card checkout', () => {
    it('creates the Asaas customer and the hosted Checkout and opens one attempt', async () => {
      const subscription = await seedTrialShop()
      openCardCheckoutAtAsaas()
      const recordProviderCall = vi.spyOn(fixture.telemetry, 'recordProviderCall')

      const response = await startAsManager()

      expect(response.status).toBe(201)
      expect(response.body).toStrictEqual({ checkoutUrl: CARD_CHECKOUT_LINK })
      expect(billingCheckoutResponseSchema.safeParse(response.body).success).toBe(true)

      const attempt = await findOpenAttempt()
      expect(stub().requestsTo('GET /customers')[0].query).toStrictEqual({
        externalReference: accounts.establishmentId,
      })
      expect(stub().requestsTo('POST /customers')).toHaveLength(1)
      expect(stub().requestsTo('POST /customers')[0].body).toStrictEqual({
        name: 'Gelateria Centro Ltda',
        cpfCnpj: '11222333000181',
        email: 'financeiro@gelateria.example.com',
        mobilePhone: '11987654321',
        postalCode: '01310100',
        address: 'Avenida Paulista',
        addressNumber: '1578',
        province: 'Bela Vista',
        externalReference: accounts.establishmentId,
      })
      expect(stub().requestsTo('POST /checkouts')).toHaveLength(1)
      expect(stub().requestsTo('POST /checkouts')[0].body).toStrictEqual({
        billingTypes: ['CREDIT_CARD'],
        chargeTypes: ['RECURRENT'],
        minutesToExpire: 60,
        externalReference: attempt.id,
        customer: 'cus_stub_000001',
        callback: {
          successUrl: `${webAppUrl}/subscription?checkout=success`,
          cancelUrl: `${webAppUrl}/subscription?checkout=cancelled`,
          expiredUrl: `${webAppUrl}/subscription?checkout=expired`,
        },
        items: [{ name: 'Scoops Completo', quantity: 1, value: 99.9 }],
        subscription: { cycle: 'MONTHLY', nextDueDate: '2026-06-05' },
      })
      expect(attempt).toMatchObject({
        establishmentId: accounts.establishmentId,
        paymentMethod: PaymentMethodType.Card,
        status: BillingCheckoutStatus.Open,
        previousSubscriptionStatus: SubscriptionStatus.Trial,
        providerCheckoutId: 'chk_card_0001',
        url: CARD_CHECKOUT_LINK,
        expiresAt: new Date(NOW.getTime() + HOUR_IN_MILLISECONDS),
      })
      expect(attempt.settledAt).toBeUndefined()
      expect(
        await fixture.subscriptions.findByEstablishmentId(accounts.establishmentId),
      ).toMatchObject({
        status: SubscriptionStatus.Trial,
        trialStartedAt: subscription.trialStartedAt,
        trialEndsAt: subscription.trialEndsAt,
        providerCustomerId: 'cus_stub_000001',
      })
      const outbox = await findCheckoutStartedEvents()
      expect(outbox).toHaveLength(1)
      expect(outbox[0].payload).toMatchObject({
        checkoutId: attempt.id,
        establishmentId: accounts.establishmentId,
      })
      expect(recordProviderCall).toHaveBeenCalledWith({
        dependency: 'billing-provider',
        operation: 'saveCustomer',
        outcome: 'success',
        durationMs: expect.any(Number),
      })
      expect(recordProviderCall).toHaveBeenCalledWith({
        dependency: 'billing-provider',
        operation: 'createCheckout',
        outcome: 'success',
        durationMs: expect.any(Number),
      })
      expect(JSON.stringify(response.body)).not.toContain(
        BillingModuleFixture.asaas.apiKey,
      )
    })

    it.each([
      'https://sandbox.asaas.com/checkoutSession/show?id=chk_card_0001',
      'http://127.0.0.1:4010/i/pay_stub_000001',
    ])('documents %s as an address the browser may open', (checkoutUrl) => {
      expect(billingCheckoutResponseSchema.safeParse({ checkoutUrl }).success).toBe(true)
    })

    it.each([
      'javascript:alert(document.cookie)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'ftp://files.example.com/pay',
      'blob:https://sandbox.asaas.com/1b2c',
      'sandbox.asaas.com/checkoutSession/show',
      '',
    ])('refuses %j as the address of the response', (checkoutUrl) => {
      expect(billingCheckoutResponseSchema.safeParse({ checkoutUrl }).success).toBe(false)
    })

    it('sends the API key to Asaas only in the access_token header', async () => {
      await seedTrialShop()

      await startAsManager()

      const [customerRequest] = stub().requests
      expect(customerRequest.headers.access_token).toBe(BillingModuleFixture.asaas.apiKey)
      expect(JSON.stringify(stub().requests.map(({ body }) => body))).not.toContain(
        BillingModuleFixture.asaas.apiKey,
      )
    })
  })

  describe('Automatic Pix checkout', () => {
    it('still returns the first charge payment page when Asaas refuses the automatic return', async () => {
      await seedBlockedShop('cus_existing_0001')
      stub().reject('PUT /payments/:id', 400, 'Nenhum domínio configurado.')

      const response = await startAsManager(AUTOMATIC_PIX)

      expect(response.status).toBe(201)
      const attempt = await findOpenAttempt()
      expect(response.body).toStrictEqual({
        checkoutUrl: `${stub().origin}/i/${attempt.providerPaymentId}`,
      })
      expect(stub().requestsTo('PUT /payments/:id')).toHaveLength(1)
      expect(attempt).toMatchObject({
        paymentMethod: PaymentMethodType.AutomaticPix,
        status: BillingCheckoutStatus.Open,
        providerSubscriptionId: 'sub_stub_000001',
        providerPaymentId: 'pay_stub_000001',
      })
    })

    it('updates the existing customer and returns the first charge payment page', async () => {
      await seedBlockedShop('cus_existing_0001')

      const response = await startAsManager(AUTOMATIC_PIX)

      expect(response.status).toBe(201)
      const attempt = await findOpenAttempt()
      expect(response.body).toStrictEqual({
        checkoutUrl: `${stub().origin}/i/${attempt.providerPaymentId}`,
      })
      expect(stub().requestsTo('PUT /customers/:id')).toHaveLength(1)
      expect(stub().requestsTo('PUT /customers/:id')[0].path).toBe(
        '/customers/cus_existing_0001',
      )
      expect(stub().requestsTo('POST /customers')).toHaveLength(0)
      expect(stub().requestsTo('POST /subscriptions')[0].body).toMatchObject({
        customer: 'cus_existing_0001',
        billingType: 'PIX',
        cycle: 'MONTHLY',
        value: 99.9,
        nextDueDate: '2026-06-05',
        externalReference: attempt.id,
      })
      expect(stub().requestsTo('GET /subscriptions/:id/payments')).toHaveLength(1)
      expect(stub().requestsTo('PUT /payments/:id')[0]).toMatchObject({
        path: `/payments/${attempt.providerPaymentId}`,
        body: {
          callback: {
            successUrl: `${webAppUrl}/subscription?checkout=success`,
            autoRedirect: true,
          },
        },
      })
      expect(attempt).toMatchObject({
        paymentMethod: PaymentMethodType.AutomaticPix,
        status: BillingCheckoutStatus.Open,
        previousSubscriptionStatus: SubscriptionStatus.Blocked,
        providerSubscriptionId: 'sub_stub_000001',
        providerPaymentId: 'pay_stub_000001',
      })
      expect(
        (await fixture.subscriptions.findByEstablishmentId(accounts.establishmentId))
          ?.status,
      ).toBe(SubscriptionStatus.Blocked)
    })

    it('lets a trial shop whose trial has ended start, with no 402', async () => {
      await seedProfile()
      await fixture.seedSubscription({
        status: SubscriptionStatus.Trial,
        trialStartedAt: new Date(NOW.getTime() - 20 * DAY_IN_MILLISECONDS),
        trialEndsAt: new Date(NOW.getTime() - DAY_IN_MILLISECONDS),
      })

      const response = await startAsManager(AUTOMATIC_PIX)

      expect(response.status).toBe(201)
      expect(response.status).not.toBe(402)
      expect((await findOpenAttempt()).previousSubscriptionStatus).toBe(
        SubscriptionStatus.Blocked,
      )
    })

    it('lets a shop blocked by a cancelled cycle start and records it as blocked', async () => {
      vi.spyOn(fixture.datetimeProvider, 'now').mockReturnValue(CANCELLED_CYCLE_END)
      await seedCancelledShop()
      openCardCheckoutAtAsaas()

      const response = await startAsManager()

      expect(response.status).toBe(201)
      expect((await findOpenAttempt()).previousSubscriptionStatus).toBe(
        SubscriptionStatus.Blocked,
      )
    })
  })

  describe('who may start', () => {
    it('answers 409 for a cancelled shop that still has access', async () => {
      vi.spyOn(fixture.datetimeProvider, 'now').mockReturnValue(
        new Date(CANCELLED_CYCLE_END.getTime() - 1),
      )
      await seedCancelledShop()

      const response = await startAsManager()

      expect(response.status).toBe(409)
      expect(response.body.message).toBe(CANNOT_START_MESSAGE)
      expect(stub().requests).toHaveLength(0)
      expect(
        await checkouts.findLatestByEstablishmentId(accounts.establishmentId),
      ).toBeUndefined()
    })

    it.each([
      SubscriptionStatus.InitialPaymentPending,
      SubscriptionStatus.Active,
      SubscriptionStatus.CancellationScheduled,
    ])('answers 409 for a %s shop and sends nothing to Asaas', async (status) => {
      await seedProfile()
      await fixture.seedSubscription({
        status,
        trialStartedAt: TRIAL_STARTED_AT,
        trialEndsAt: TRIAL_ENDS_AT,
      })

      const response = await startAsManager()

      expect(response.status).toBe(409)
      expect(response.body.message).toBe(CANNOT_START_MESSAGE)
      expect(stub().requests).toHaveLength(0)
      expect(
        await checkouts.findLatestByEstablishmentId(accounts.establishmentId),
      ).toBeUndefined()
      expect(
        await acceptances.findLatestByEstablishmentId(accounts.establishmentId),
      ).toBeUndefined()
    })

    it('answers 409 for a shop with no subscription', async () => {
      await seedProfile()

      const response = await startAsManager()

      expect(response.status).toBe(409)
      expect(response.body.message).toBe(CANNOT_START_MESSAGE)
      expect(stub().requests).toHaveLength(0)
    })

    it('answers 409 for a shop without billing data', async () => {
      await fixture.seedSubscription({ trialEndsAt: TRIAL_ENDS_AT })

      const response = await startAsManager()

      expect(response.status).toBe(409)
      expect(response.body.message).toBe(CANNOT_START_MESSAGE)
      expect(stub().requests).toHaveLength(0)
    })
  })

  describe('Asaas failures', () => {
    it.each([
      [
        'answers 500 on the Checkout',
        'POST /checkouts',
        'fail',
        503,
        'createCheckout',
        'ServiceUnavailableError',
      ],
      [
        'does not answer in time on the Checkout',
        'POST /checkouts',
        'hang',
        503,
        'createCheckout',
        'ServiceUnavailableError',
      ],
      [
        'refuses the Checkout',
        'POST /checkouts',
        'reject',
        400,
        'createCheckout',
        'BadRequestError',
      ],
      [
        'refuses the customer',
        'POST /customers',
        'reject',
        400,
        'saveCustomer',
        'BadRequestError',
      ],
      [
        'is down for the customer',
        'POST /customers',
        'fail',
        503,
        'saveCustomer',
        'ServiceUnavailableError',
      ],
    ] as const)(
      'leaves nothing open when Asaas %s',
      async (_description, route, failure, status, operation, errorClass) => {
        const subscription = await seedTrialShop()
        stub()[failure](route)
        const recordProviderCall = vi.spyOn(fixture.telemetry, 'recordProviderCall')

        const response = await startAsManager()

        expect(response.status).toBe(status)
        expect(
          await checkouts.findOpenByEstablishmentId(accounts.establishmentId),
        ).toBeUndefined()
        expect(
          await checkouts.findLatestByEstablishmentId(accounts.establishmentId),
        ).toMatchObject({
          status: BillingCheckoutStatus.Cancelled,
          settledAt: NOW,
        })
        expect(
          await fixture.subscriptions.findByEstablishmentId(accounts.establishmentId),
        ).toStrictEqual(subscription)
        expect(JSON.stringify(response.body)).not.toContain(
          BillingModuleFixture.asaas.apiKey,
        )
        expect(recordProviderCall).toHaveBeenCalledWith({
          dependency: 'billing-provider',
          operation,
          outcome: 'failure',
          durationMs: expect.any(Number),
          errorClass,
        })
        expect(JSON.stringify(recordProviderCall.mock.calls)).not.toContain(
          BillingModuleFixture.asaas.apiKey,
        )
      },
    )

    it('uses the refusal message of the adapter for a 400', async () => {
      await seedTrialShop()
      stub().reject('POST /checkouts')

      const response = await startAsManager()

      expect(response.status).toBe(400)
      expect(response.body.message).toBe(ASAAS_REFUSED_MESSAGE)
    })

    it('lets the next request succeed after a failure', async () => {
      await seedTrialShop()
      stub().fail('POST /checkouts')
      const failed = await startAsManager()
      openCardCheckoutAtAsaas()

      const response = await startAsManager()

      expect(failed.status).toBe(503)
      expect(response.status).toBe(201)
      expect(response.body).toStrictEqual({ checkoutUrl: CARD_CHECKOUT_LINK })
      expect((await findOpenAttempt()).status).toBe(BillingCheckoutStatus.Open)
    })
  })

  describe('Pix subscription left behind at Asaas', () => {
    const ORPHAN_ID = 'sub_orphan_000001'
    const CLEANUP_FAILED = {
      dependency: 'billing-provider',
      operation: 'cancelCheckout',
      outcome: 'failure',
      durationMs: expect.any(Number),
    }

    function holdSubscriptionsReferencing(reference: (checkoutId: string) => string) {
      stub().respond('GET /subscriptions', ({ query }) => ({
        body: stub().list([
          stub().subscription({
            id: ORPHAN_ID,
            externalReference: reference(query.externalReference),
          }),
        ]),
      }))
    }

    function holdOrphanSubscription() {
      holdSubscriptionsReferencing((checkoutId) => checkoutId)
    }

    async function findLatestAttempt() {
      const attempt = await checkouts.findLatestByEstablishmentId(
        accounts.establishmentId,
      )

      if (!attempt) throw new Error('Expected a checkout attempt.')

      return attempt
    }

    it.each([
      ['does not answer in time', 'hang'],
      ['answers 500', 'fail'],
    ] as const)(
      'looks the subscription up by the checkout reference and deletes it when Asaas %s on the creation',
      async (_description, failure) => {
        await seedBlockedShop('cus_existing_0001')
        stub()[failure]('POST /subscriptions')
        holdOrphanSubscription()

        const response = await startAsManager(AUTOMATIC_PIX)

        const attempt = await findLatestAttempt()
        expect(response.status).toBe(503)
        expect(attempt.status).toBe(BillingCheckoutStatus.Cancelled)
        expect(
          stub()
            .requestsTo('GET /subscriptions')
            .map(({ query }) => query),
        ).toEqual([{ externalReference: attempt.id }])
        expect(
          stub()
            .requestsTo('DELETE /subscriptions/:id')
            .map(({ path }) => path),
        ).toEqual([`/subscriptions/${ORPHAN_ID}`])
      },
    )

    it('deletes nothing when no subscription carries the checkout reference', async () => {
      await seedBlockedShop('cus_existing_0001')
      stub().hang('POST /subscriptions')
      holdSubscriptionsReferencing(() => 'another-reference')
      const recordProviderCall = vi.spyOn(fixture.telemetry, 'recordProviderCall')

      const response = await startAsManager(AUTOMATIC_PIX)

      expect(response.status).toBe(503)
      expect(stub().requestsTo('GET /subscriptions')).toHaveLength(1)
      expect(stub().requestsTo('DELETE /subscriptions/:id')).toHaveLength(0)
      expect(recordProviderCall).not.toHaveBeenCalledWith(
        expect.objectContaining({ operation: 'cancelCheckout' }),
      )
    })

    it('looks nothing up when Asaas refuses the subscription outright', async () => {
      await seedBlockedShop('cus_existing_0001')
      stub().reject('POST /subscriptions')
      holdOrphanSubscription()

      const response = await startAsManager(AUTOMATIC_PIX)

      expect(response.status).toBe(400)
      expect(response.body.message).toBe(ASAAS_REFUSED_MESSAGE)
      expect(stub().requestsTo('GET /subscriptions')).toHaveLength(0)
      expect(stub().requestsTo('DELETE /subscriptions/:id')).toHaveLength(0)
    })

    it('records the failed cleanup and keeps the 503 when the lookup fails', async () => {
      await seedBlockedShop('cus_existing_0001')
      stub().hang('POST /subscriptions')
      stub().fail('GET /subscriptions')
      const recordProviderCall = vi.spyOn(fixture.telemetry, 'recordProviderCall')

      const response = await startAsManager(AUTOMATIC_PIX)

      expect(response.status).toBe(503)
      expect(recordProviderCall).toHaveBeenCalledWith({
        ...CLEANUP_FAILED,
        errorClass: 'ServiceUnavailableError',
      })
      expect(JSON.stringify(recordProviderCall.mock.calls)).not.toContain(
        BillingModuleFixture.asaas.apiKey,
      )
      expect(stub().requestsTo('DELETE /subscriptions/:id')).toHaveLength(0)
    })

    it('records the failed cleanup and keeps the 503 when the deletion fails', async () => {
      await seedBlockedShop('cus_existing_0001')
      stub().hang('POST /subscriptions')
      holdOrphanSubscription()
      stub().fail('DELETE /subscriptions/:id')
      const recordProviderCall = vi.spyOn(fixture.telemetry, 'recordProviderCall')

      const response = await startAsManager(AUTOMATIC_PIX)

      expect(response.status).toBe(503)
      expect(stub().requestsTo('DELETE /subscriptions/:id')).toHaveLength(1)
      expect(recordProviderCall).toHaveBeenCalledWith({
        ...CLEANUP_FAILED,
        errorClass: 'ServiceUnavailableError',
      })
    })

    it('deletes the subscription it created when the first charge cannot be opened', async () => {
      await seedBlockedShop('cus_existing_0001')
      stub().respond('GET /subscriptions/:id/payments', { body: stub().list([]) })
      const recordProviderCall = vi.spyOn(fixture.telemetry, 'recordProviderCall')

      const response = await startAsManager(AUTOMATIC_PIX)

      expect(response.status).toBe(503)
      expect(
        stub()
          .requestsTo('DELETE /subscriptions/:id')
          .map(({ path }) => path),
      ).toEqual(['/subscriptions/sub_stub_000001'])
      expect(recordProviderCall).not.toHaveBeenCalledWith(
        expect.objectContaining({ operation: 'cancelCheckout' }),
      )
    })

    it('records the failed cleanup when that subscription cannot be deleted', async () => {
      await seedBlockedShop('cus_existing_0001')
      stub().respond('GET /subscriptions/:id/payments', { body: stub().list([]) })
      stub().fail('DELETE /subscriptions/:id')
      const recordProviderCall = vi.spyOn(fixture.telemetry, 'recordProviderCall')

      const response = await startAsManager(AUTOMATIC_PIX)

      expect(response.status).toBe(503)
      expect(recordProviderCall).toHaveBeenCalledWith({
        ...CLEANUP_FAILED,
        errorClass: 'ServiceUnavailableError',
      })
    })
  })

  describe('Asaas customer that no longer exists', () => {
    const MISSING_CUSTOMER_ID = 'cus_missing_000001'
    const NOT_FOUND = {
      status: 404,
      body: { errors: [{ code: 'invalid_object', description: 'Não encontrado.' }] },
    }

    it('creates the customer again and uses its id for the Checkout', async () => {
      await seedBlockedShop(MISSING_CUSTOMER_ID)
      stub().respondOnce('PUT /customers/:id', NOT_FOUND)
      openCardCheckoutAtAsaas()

      const response = await startAsManager()

      expect(response.status).toBe(201)
      expect(
        stub()
          .requestsTo('PUT /customers/:id')
          .map(({ path }) => path),
      ).toEqual([`/customers/${MISSING_CUSTOMER_ID}`])
      expect(stub().requestsTo('GET /customers')[0].query).toStrictEqual({
        externalReference: accounts.establishmentId,
      })
      expect(stub().requestsTo('POST /customers')).toHaveLength(1)
      expect(stub().requestsTo('POST /checkouts')[0].body).toMatchObject({
        customer: 'cus_stub_000001',
      })
      expect(
        (await fixture.subscriptions.findByEstablishmentId(accounts.establishmentId))
          ?.providerCustomerId,
      ).toBe('cus_stub_000001')
    })

    it('updates the customer that Asaas still holds under the shop reference instead of creating another', async () => {
      await seedBlockedShop(MISSING_CUSTOMER_ID)
      stub().respondOnce('PUT /customers/:id', NOT_FOUND)
      stub().respond('GET /customers', {
        body: stub().list([
          { id: 'cus_current_000002', externalReference: accounts.establishmentId },
        ]),
      })
      openCardCheckoutAtAsaas()

      const response = await startAsManager()

      expect(response.status).toBe(201)
      expect(
        stub()
          .requestsTo('PUT /customers/:id')
          .map(({ path }) => path),
      ).toEqual([`/customers/${MISSING_CUSTOMER_ID}`, '/customers/cus_current_000002'])
      expect(stub().requestsTo('POST /customers')).toHaveLength(0)
      expect(stub().requestsTo('POST /checkouts')[0].body).toMatchObject({
        customer: 'cus_current_000002',
      })
      expect(
        (await fixture.subscriptions.findByEstablishmentId(accounts.establishmentId))
          ?.providerCustomerId,
      ).toBe('cus_current_000002')
    })

    it('answers 400 and leaves nothing open when Asaas refuses the new customer', async () => {
      await seedBlockedShop(MISSING_CUSTOMER_ID)
      stub().respondOnce('PUT /customers/:id', NOT_FOUND)
      stub().reject('POST /customers')

      const response = await startAsManager()

      expect(response.status).toBe(400)
      expect(response.body.message).toBe(ASAAS_REFUSED_MESSAGE)
      expect(
        await checkouts.findOpenByEstablishmentId(accounts.establishmentId),
      ).toBeUndefined()
    })
  })

  describe('one open attempt per shop', () => {
    it('returns the same address for the same method without a new Asaas session', async () => {
      await seedTrialShop()
      openCardCheckoutAtAsaas()
      const first = await startAsManager()
      const attempt = await findOpenAttempt()

      const second = await startAsManager()

      expect(first.status).toBe(201)
      expect(second.status).toBe(201)
      expect(second.body).toStrictEqual(first.body)
      expect(stub().requestsTo('POST /checkouts')).toHaveLength(1)
      expect(await findOpenAttempt()).toStrictEqual(attempt)
    })

    it('cancels an unpaid open card attempt at Asaas before opening the Pix one', async () => {
      await seedTrialShop()
      openCardCheckoutAtAsaas()
      await startAsManager()
      const cardAttempt = await findOpenAttempt()

      const response = await startAsManager(AUTOMATIC_PIX)

      const routes = stubbedRoutes()
      expect(response.status).toBe(201)
      expect(routes).toContain('POST /checkouts/chk_card_0001/cancel')
      expect(routes.indexOf('POST /checkouts/chk_card_0001/cancel')).toBeLessThan(
        routes.indexOf('POST /subscriptions'),
      )
      expect(await checkouts.findById(cardAttempt.id)).toMatchObject({
        status: BillingCheckoutStatus.Cancelled,
        settledAt: NOW,
      })
      const pixAttempt = await findOpenAttempt()
      expect(pixAttempt.id).not.toBe(cardAttempt.id)
      expect(pixAttempt.paymentMethod).toBe(PaymentMethodType.AutomaticPix)
    })

    it('deletes an unpaid open Pix subscription at Asaas before opening the card attempt', async () => {
      await seedTrialShop()
      await startAsManager(AUTOMATIC_PIX)
      const pixAttempt = await findOpenAttempt()
      openCardCheckoutAtAsaas()

      const response = await startAsManager()

      const routes = stubbedRoutes()
      expect(response.status).toBe(201)
      expect(routes).toContain(
        `DELETE /subscriptions/${pixAttempt.providerSubscriptionId}`,
      )
      expect(
        routes.indexOf(`DELETE /subscriptions/${pixAttempt.providerSubscriptionId}`),
      ).toBeLessThan(routes.indexOf('POST /checkouts'))
      expect(await checkouts.findById(pixAttempt.id)).toMatchObject({
        status: BillingCheckoutStatus.Cancelled,
      })
      expect((await findOpenAttempt()).paymentMethod).toBe(PaymentMethodType.Card)
    })

    it('answers 503 and keeps the old attempt open when the cancellation fails', async () => {
      await seedTrialShop()
      openCardCheckoutAtAsaas()
      await startAsManager()
      const cardAttempt = await findOpenAttempt()
      stub().fail('POST /checkouts/:id/cancel')

      const response = await startAsManager(AUTOMATIC_PIX)

      expect(response.status).toBe(503)
      expect(await findOpenAttempt()).toStrictEqual(cardAttempt)
      expect(stub().requestsTo('POST /subscriptions')).toHaveLength(0)
    })

    it('treats an Asaas refusal of the cancellation as an already closed Checkout and opens the new attempt', async () => {
      await seedTrialShop()
      openCardCheckoutAtAsaas()
      await startAsManager()
      const cardAttempt = await findOpenAttempt()
      stub().reject('POST /checkouts/:id/cancel')

      const response = await startAsManager(AUTOMATIC_PIX)

      expect(response.status).toBe(201)
      expect(stub().requestsTo('POST /checkouts/:id/cancel')).toHaveLength(1)
      expect(await checkouts.findById(cardAttempt.id)).toMatchObject({
        status: BillingCheckoutStatus.Cancelled,
        settledAt: NOW,
      })
      expect((await findOpenAttempt()).paymentMethod).toBe(PaymentMethodType.AutomaticPix)
    })

    it.each(['CONFIRMED', 'AWAITING_RISK_ANALYSIS'])(
      'answers 409 and cancels nothing while the open payment is %s at Asaas',
      async (paymentStatus) => {
        await seedTrialShop()
        openCardCheckoutAtAsaas()
        await startAsManager()
        const cardAttempt = await findOpenAttempt()
        stub().respondWithPayment(
          {
            id: 'pay_processing_0001',
            subscription: 'sub_processing_0001',
            status: paymentStatus,
            billingType: 'CREDIT_CARD',
            confirmedDate: '2026-06-05',
          },
          { checkoutSession: cardAttempt.providerCheckoutId, nextDueDate: '2026-07-05' },
        )

        const response = await startAsManager(AUTOMATIC_PIX)

        const routes = stubbedRoutes()
        expect(response.status).toBe(409)
        expect(response.body.message).toBe(PROCESSING_MESSAGE)
        expect(routes.some((route) => route.includes('/cancel'))).toBe(false)
        expect(routes.some((route) => route.startsWith('DELETE'))).toBe(false)
        expect(stub().requestsTo('POST /subscriptions')).toHaveLength(0)
        expect(await findOpenAttempt()).toStrictEqual(cardAttempt)
      },
    )

    it('answers 409 while an open attempt still has no address', async () => {
      await seedTrialShop()
      const preparing = await checkouts.add({
        establishmentId: accounts.establishmentId,
        paymentMethod: PaymentMethodType.Card,
        status: BillingCheckoutStatus.Open,
        previousSubscriptionStatus: SubscriptionStatus.Trial,
        expiresAt: new Date(NOW.getTime() + HOUR_IN_MILLISECONDS),
      })

      const sameMethod = await startAsManager()
      const otherMethod = await startAsManager(AUTOMATIC_PIX)

      expect(sameMethod.status).toBe(409)
      expect(sameMethod.body.message).toBe(PREPARING_MESSAGE)
      expect(otherMethod.status).toBe(409)
      expect(otherMethod.body.message).toBe(PREPARING_MESSAGE)
      expect(stub().requests).toHaveLength(0)
      expect(await findOpenAttempt()).toStrictEqual(preparing)
    })

    it('answers the preparing message, never the database conflict, when the open-attempt index rejects a racing insert', async () => {
      await seedTrialShop()
      const preparing = await checkouts.add({
        establishmentId: accounts.establishmentId,
        paymentMethod: PaymentMethodType.Card,
        status: BillingCheckoutStatus.Open,
        previousSubscriptionStatus: SubscriptionStatus.Trial,
        expiresAt: new Date(NOW.getTime() + HOUR_IN_MILLISECONDS),
      })
      vi.spyOn(
        DrizzleBillingCheckoutsRepository.prototype,
        'findOpenByEstablishmentId',
      ).mockResolvedValueOnce(undefined)

      const response = await startAsManager()

      expect(response.status).toBe(409)
      expect(response.body.message).toBe(PREPARING_MESSAGE)
      expect(stub().requests).toHaveLength(0)
      expect(await findOpenAttempt()).toStrictEqual(preparing)
    })

    it('answers 409 with the preparing message to a request that arrives while another is in flight', async () => {
      await seedTrialShop()
      stub().hang('POST /checkouts')

      const responses = await Promise.all([startAsManager(), startAsManager()])

      const statuses = responses.map(({ status }) => status).sort()
      const conflict = responses.find(({ status }) => status === 409)
      expect(statuses).toStrictEqual([409, 503])
      expect(conflict?.body.message).toBe(PREPARING_MESSAGE)
      expect(
        await checkouts.findOpenByEstablishmentId(accounts.establishmentId),
      ).toBeUndefined()
    })
  })

  describe('authorization and tenancy', () => {
    it.each([
      ['an Operator', accounts.operatorToken, 403],
      ['an anonymous caller', undefined, 401],
    ])(
      'rejects %s without recording or calling anything',
      async (_who, token, status) => {
        await seedTrialShop()
        const call = request(fixture.app.getHttpServer()).post('/subscriptions/checkout')

        const response = await (token
          ? call.set('Cookie', auth.cookieFor(token))
          : call
        ).send(CARD)

        expect(response.status).toBe(status)
        expect(response.body).not.toHaveProperty('checkoutUrl')
        expect(stub().requests).toHaveLength(0)
        expect(
          await acceptances.findLatestByEstablishmentId(accounts.establishmentId),
        ).toBeUndefined()
        expect(
          await checkouts.findLatestByEstablishmentId(accounts.establishmentId),
        ).toBeUndefined()
      },
    )

    it("opens the attempt only for the session's shop", async () => {
      await seedTrialShop()
      await seedTrialShop(accounts.foreignEstablishmentId)
      openCardCheckoutAtAsaas()

      const response = await startAsManager()

      expect(response.status).toBe(201)
      expect((await findOpenAttempt()).establishmentId).toBe(accounts.establishmentId)
      expect(
        await checkouts.findLatestByEstablishmentId(accounts.foreignEstablishmentId),
      ).toBeUndefined()
      expect(
        await acceptances.findLatestByEstablishmentId(accounts.foreignEstablishmentId),
      ).toBeUndefined()
      expect(
        (
          await fixture.subscriptions.findByEstablishmentId(
            accounts.foreignEstablishmentId,
          )
        )?.providerCustomerId,
      ).toBeUndefined()
    })
  })
})
