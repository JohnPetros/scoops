import { beforeEach, describe, expect, it } from 'vitest'
import { mock, type MockProxy } from 'vitest-mock-extended'
import {
  BillingCheckoutFaker,
  BillingProfileFaker,
  SubscriptionFaker,
} from '#billing/domain/entities/fakers/index.ts'
import { BillingCheckoutStartedEvent } from '#billing/domain/events/billing-checkout-started-event.ts'
import { BillingLegalDocumentVersions } from '#billing/domain/structures/billing-legal-document-versions.ts'
import type { BillingAcceptancesRepository } from '#billing/interfaces/billing-acceptances-repository.ts'
import type { BillingCheckoutsRepository } from '#billing/interfaces/billing-checkouts-repository.ts'
import type {
  BillingDatabase,
  BillingDatabaseRepositories,
} from '#billing/interfaces/billing-database.ts'
import type { BillingProfilesRepository } from '#billing/interfaces/billing-profiles-repository.ts'
import type { BillingProvider } from '#billing/interfaces/billing-provider.ts'
import type { SubscriptionsRepository } from '#billing/interfaces/subscriptions-repository.ts'
import { StartBillingCheckoutUseCase } from '#billing/use-cases/start-billing-checkout-use-case.ts'
import {
  BadRequestError,
  ConflictError,
  ServiceUnavailableError,
} from '#shared/domain/errors/index.ts'
import type { DatetimeProvider } from '#shared/interfaces/datetime-provider.ts'
import type { EventsRepository } from '#shared/interfaces/events-repository.ts'

const NOW = new Date('2026-06-05T13:00:00.000Z')
const IN_AN_HOUR = new Date('2026-06-05T14:00:00.000Z')
const TRIAL_ENDS_AT = new Date('2026-06-15T13:00:00.000Z')
const CANNOT_START = 'Esta loja não pode iniciar uma assinatura agora.'
const PREPARING = 'Um pagamento já está sendo preparado. Tente novamente em instantes.'
const PROCESSING =
  'Seu pagamento anterior já está sendo processado. Aguarde a confirmação.'
const returnUrls = {
  success: 'https://scoops.example/subscription?checkout=success',
  cancelled: 'https://scoops.example/subscription?checkout=cancelled',
  expired: 'https://scoops.example/subscription?checkout=expired',
}
const request = {
  establishmentId: 'establishment-id',
  userId: 'user-id',
  ipAddress: '203.0.113.7',
  paymentMethod: 'card' as const,
  termsAccepted: true as const,
  returnUrls,
}
const acceptance = {
  establishmentId: 'establishment-id',
  userId: 'user-id',
  termsVersion: '0.3 — minuta',
  privacyVersion: '0.2 — minuta',
  ipAddress: '203.0.113.7',
  acceptedAt: NOW,
}
const profile = BillingProfileFaker.fake({ establishmentId: 'establishment-id' })
const providerCustomer = {
  establishmentId: 'establishment-id',
  holderType: profile.holderType,
  name: profile.holderName,
  taxId: profile.taxId,
  email: profile.billingEmail,
  phone: profile.phone,
  address: profile.address,
}
const cancelledAtNow = { status: 'cancelled', settledAt: NOW }

function trialSubscription(overrides = {}) {
  return SubscriptionFaker.fake({
    establishmentId: 'establishment-id',
    status: 'trial',
    trialStartedAt: new Date('2026-06-01T13:00:00.000Z'),
    trialEndsAt: TRIAL_ENDS_AT,
    ...overrides,
  })
}

function openCheckout(overrides = {}) {
  return BillingCheckoutFaker.fake({
    id: 'open-checkout-id',
    establishmentId: 'establishment-id',
    paymentMethod: 'card',
    url: 'https://asaas.example/checkout/open',
    providerCheckoutId: 'chk_open',
    providerSubscriptionId: undefined,
    providerPaymentId: undefined,
    expiresAt: IN_AN_HOUR,
    ...overrides,
  })
}

describe('Start Billing Checkout Use Case', () => {
  let database: MockProxy<BillingDatabase>
  let profiles: MockProxy<BillingProfilesRepository>
  let subscriptions: MockProxy<SubscriptionsRepository>
  let checkouts: MockProxy<BillingCheckoutsRepository>
  let acceptances: MockProxy<BillingAcceptancesRepository>
  let events: MockProxy<Pick<EventsRepository, 'add'>>
  let billingProvider: MockProxy<BillingProvider>
  let datetimeProvider: MockProxy<DatetimeProvider>
  let useCase: StartBillingCheckoutUseCase

  beforeEach(() => {
    database = mock<BillingDatabase>()
    profiles = mock<BillingProfilesRepository>()
    subscriptions = mock<SubscriptionsRepository>()
    checkouts = mock<BillingCheckoutsRepository>()
    acceptances = mock<BillingAcceptancesRepository>()
    events = mock<Pick<EventsRepository, 'add'>>()
    billingProvider = mock<BillingProvider>()
    datetimeProvider = mock<DatetimeProvider>()
    const repositories = mock<BillingDatabaseRepositories>({
      billingProfilesRepository: profiles,
      subscriptionsRepository: subscriptions,
      billingCheckoutsRepository: checkouts,
      billingAcceptancesRepository: acceptances,
      eventsRepository: events,
    })
    database.run.mockImplementation((operation) => operation(repositories))
    datetimeProvider.now.mockReturnValue(NOW)
    profiles.findByEstablishmentId.mockResolvedValue(profile)
    subscriptions.findByEstablishmentId.mockResolvedValue(trialSubscription())
    checkouts.findOpenByEstablishmentId.mockResolvedValue(undefined)
    checkouts.findById.mockImplementation(async (id) => openCheckout({ id }))
    checkouts.add.mockImplementation(async (input) =>
      BillingCheckoutFaker.fake({
        providerCheckoutId: undefined,
        url: undefined,
        ...input,
        id: 'new-checkout-id',
      }),
    )
    billingProvider.saveCustomer.mockResolvedValue('cus_123')
    billingProvider.createCheckout.mockResolvedValue({
      url: 'https://asaas.example/checkout/new',
      providerCheckoutId: 'chk_new',
    })
    useCase = new StartBillingCheckoutUseCase(database, billingProvider, datetimeProvider)
  })

  describe('opening an attempt', () => {
    it('records the acceptance, opens a card attempt and returns the Asaas address', async () => {
      await expect(useCase.execute(request)).resolves.toEqual({
        checkoutUrl: 'https://asaas.example/checkout/new',
      })

      expect(acceptances.add).toHaveBeenCalledExactlyOnceWith(acceptance)
      expect(acceptances.add.mock.calls[0]?.[0]).toMatchObject({
        termsVersion: BillingLegalDocumentVersions.termsOfUse,
        privacyVersion: BillingLegalDocumentVersions.privacyPolicy,
      })
      expect(checkouts.add).toHaveBeenCalledExactlyOnceWith({
        establishmentId: 'establishment-id',
        paymentMethod: 'card',
        status: 'open',
        previousSubscriptionStatus: 'trial',
        expiresAt: IN_AN_HOUR,
      })
      expect(events.add).toHaveBeenCalledExactlyOnceWith(
        new BillingCheckoutStartedEvent({
          checkoutId: 'new-checkout-id',
          establishmentId: 'establishment-id',
          expiresAt: IN_AN_HOUR,
        }),
      )
      expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
    })

    it('sends the customer and the checkout to Asaas, then stores the Asaas ids', async () => {
      await useCase.execute(request)

      expect(billingProvider.saveCustomer).toHaveBeenCalledExactlyOnceWith(
        providerCustomer,
        undefined,
      )
      expect(billingProvider.createCheckout).toHaveBeenCalledExactlyOnceWith({
        checkoutId: 'new-checkout-id',
        paymentMethod: 'card',
        providerCustomerId: 'cus_123',
        amount: 99.9,
        firstDueDate: NOW,
        minutesToExpire: 60,
        returnUrls,
      })
      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith('new-checkout-id', {
        url: 'https://asaas.example/checkout/new',
        providerCheckoutId: 'chk_new',
        providerSubscriptionId: undefined,
        providerPaymentId: undefined,
      })
      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        providerCustomerId: 'cus_123',
      })
    })

    it('opens the attempt before it calls Asaas and stores the result after', async () => {
      await useCase.execute(request)

      const addOrder = checkouts.add.mock.invocationCallOrder[0] as number
      const eventOrder = events.add.mock.invocationCallOrder[0] as number
      const customerOrder = billingProvider.saveCustomer.mock
        .invocationCallOrder[0] as number
      const sessionOrder = billingProvider.createCheckout.mock
        .invocationCallOrder[0] as number
      const storeOrder = checkouts.replace.mock.invocationCallOrder[0] as number

      expect(addOrder).toBeLessThan(eventOrder)
      expect(eventOrder).toBeLessThan(customerOrder)
      expect(customerOrder).toBeLessThan(sessionOrder)
      expect(sessionOrder).toBeLessThan(storeOrder)
    })

    it('updates the existing Asaas customer of the shop', async () => {
      subscriptions.findByEstablishmentId.mockResolvedValue(
        trialSubscription({ providerCustomerId: 'cus_existing' }),
      )
      billingProvider.saveCustomer.mockResolvedValue('cus_existing')

      await useCase.execute(request)

      expect(billingProvider.saveCustomer).toHaveBeenCalledExactlyOnceWith(
        providerCustomer,
        'cus_existing',
      )
      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        providerCustomerId: 'cus_existing',
      })
    })

    it('opens an Automatic Pix attempt for a blocked shop and stores the subscription and payment ids', async () => {
      subscriptions.findByEstablishmentId.mockResolvedValue(
        SubscriptionFaker.fake({
          establishmentId: 'establishment-id',
          status: 'blocked',
          providerCustomerId: 'cus_123',
        }),
      )
      billingProvider.createCheckout.mockResolvedValue({
        url: 'https://asaas.example/invoice/pay_1',
        providerSubscriptionId: 'sub_1',
        providerPaymentId: 'pay_1',
      })

      await expect(
        useCase.execute({ ...request, paymentMethod: 'automatic-pix' }),
      ).resolves.toEqual({ checkoutUrl: 'https://asaas.example/invoice/pay_1' })

      expect(checkouts.add).toHaveBeenCalledExactlyOnceWith({
        establishmentId: 'establishment-id',
        paymentMethod: 'automatic-pix',
        status: 'open',
        previousSubscriptionStatus: 'blocked',
        expiresAt: IN_AN_HOUR,
      })
      expect(billingProvider.createCheckout).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ paymentMethod: 'automatic-pix', firstDueDate: NOW }),
      )
      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith('new-checkout-id', {
        url: 'https://asaas.example/invoice/pay_1',
        providerCheckoutId: undefined,
        providerSubscriptionId: 'sub_1',
        providerPaymentId: 'pay_1',
      })
    })

    it.each([
      ['a trial whose time ran out', trialSubscription({ trialEndsAt: NOW })],
      [
        'a cancelled cycle at its access end',
        trialSubscription({
          status: 'cancellation-scheduled',
          cancellationScheduledAt: NOW,
        }),
      ],
    ])('records blocked as the previous status of %s', async (_, subscription) => {
      subscriptions.findByEstablishmentId.mockResolvedValue(subscription)

      await useCase.execute(request)

      expect(checkouts.add).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ previousSubscriptionStatus: 'blocked' }),
      )
    })
  })

  describe('who may start', () => {
    it.each([
      ['has no subscription', undefined],
      [
        'is waiting for the first payment',
        trialSubscription({ status: 'initial-payment-pending' }),
      ],
      ['is active', trialSubscription({ status: 'active' })],
      [
        'has a scheduled cancellation',
        trialSubscription({
          status: 'cancellation-scheduled',
          cancellationScheduledAt: new Date(NOW.getTime() + 1),
        }),
      ],
      ['is in grace period', trialSubscription({ status: 'grace-period' })],
    ])('refuses a shop that %s', async (_, subscription) => {
      subscriptions.findByEstablishmentId.mockResolvedValue(subscription)

      const failure = await useCase.execute(request).catch((error) => error)

      expect(failure).toBeInstanceOf(ConflictError)
      expect(failure.message).toBe(CANNOT_START)
      expect(acceptances.add).not.toHaveBeenCalled()
      expect(checkouts.add).not.toHaveBeenCalled()
      expect(billingProvider.saveCustomer).not.toHaveBeenCalled()
    })

    it('refuses a shop without billing data', async () => {
      profiles.findByEstablishmentId.mockResolvedValue(undefined)

      const failure = await useCase.execute(request).catch((error) => error)

      expect(failure).toBeInstanceOf(ConflictError)
      expect(failure.message).toBe(CANNOT_START)
      expect(checkouts.add).not.toHaveBeenCalled()
      expect(billingProvider.saveCustomer).not.toHaveBeenCalled()
    })

    it('reads the shop of the request only', async () => {
      await useCase.execute(request)

      expect(profiles.findByEstablishmentId).toHaveBeenCalledExactlyOnceWith(
        'establishment-id',
      )
      expect(subscriptions.findByEstablishmentId).toHaveBeenCalledExactlyOnceWith(
        'establishment-id',
      )
      expect(checkouts.findOpenByEstablishmentId).toHaveBeenCalledExactlyOnceWith(
        'establishment-id',
      )
    })
  })

  describe('an attempt that is already open', () => {
    it('returns the address of an open attempt of the same method and records the acceptance', async () => {
      checkouts.findOpenByEstablishmentId.mockResolvedValue(openCheckout())

      await expect(useCase.execute(request)).resolves.toEqual({
        checkoutUrl: 'https://asaas.example/checkout/open',
      })

      expect(acceptances.add).toHaveBeenCalledExactlyOnceWith(acceptance)
      expect(checkouts.add).not.toHaveBeenCalled()
      expect(billingProvider.findCheckoutPayment).not.toHaveBeenCalled()
      expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
      expect(billingProvider.saveCustomer).not.toHaveBeenCalled()
      expect(billingProvider.createCheckout).not.toHaveBeenCalled()
    })

    it('answers that a payment is being prepared when the open attempt has no address yet', async () => {
      checkouts.findOpenByEstablishmentId.mockResolvedValue(
        openCheckout({ url: undefined }),
      )

      const failure = await useCase.execute(request).catch((error) => error)

      expect(failure).toBeInstanceOf(ConflictError)
      expect(failure.message).toBe(PREPARING)
      expect(acceptances.add).not.toHaveBeenCalled()
      expect(billingProvider.findCheckoutPayment).not.toHaveBeenCalled()
      expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
      expect(checkouts.add).not.toHaveBeenCalled()
    })

    it.each([
      ['card', 'automatic-pix'],
      ['automatic-pix', 'card'],
    ] as const)(
      'cancels an unpaid %s attempt at Asaas, closes it and opens one for %s',
      async (openMethod, requestedMethod) => {
        const open = openCheckout({ paymentMethod: openMethod })
        checkouts.findOpenByEstablishmentId.mockResolvedValue(open)
        billingProvider.findCheckoutPayment.mockResolvedValue({ status: 'pending' })

        await useCase.execute({ ...request, paymentMethod: requestedMethod })

        expect(billingProvider.findCheckoutPayment).toHaveBeenCalledExactlyOnceWith(open)
        expect(billingProvider.cancelCheckout).toHaveBeenCalledExactlyOnceWith(open)
        expect(checkouts.replace).toHaveBeenCalledWith('open-checkout-id', cancelledAtNow)
        expect(checkouts.add).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({ paymentMethod: requestedMethod, status: 'open' }),
        )
        expect(acceptances.add).toHaveBeenCalledExactlyOnceWith(acceptance)
        expect(billingProvider.createCheckout).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({ paymentMethod: requestedMethod }),
        )
      },
    )

    it('cancels at Asaas and closes the old attempt before it opens the new one', async () => {
      checkouts.findOpenByEstablishmentId.mockResolvedValue(openCheckout())
      billingProvider.findCheckoutPayment.mockResolvedValue({ status: 'pending' })

      await useCase.execute({ ...request, paymentMethod: 'automatic-pix' })

      const readBackOrder = billingProvider.findCheckoutPayment.mock
        .invocationCallOrder[0] as number
      const cancelOrder = billingProvider.cancelCheckout.mock
        .invocationCallOrder[0] as number
      const closeOrder = checkouts.replace.mock.invocationCallOrder[0] as number
      const addOrder = checkouts.add.mock.invocationCallOrder[0] as number

      expect(readBackOrder).toBeLessThan(cancelOrder)
      expect(cancelOrder).toBeLessThan(closeOrder)
      expect(closeOrder).toBeLessThan(addOrder)
    })

    it('replaces an attempt of the same method whose time already ran out', async () => {
      checkouts.findOpenByEstablishmentId.mockResolvedValue(
        openCheckout({ expiresAt: NOW }),
      )
      billingProvider.findCheckoutPayment.mockResolvedValue({ status: 'pending' })

      await useCase.execute(request)

      expect(billingProvider.cancelCheckout).toHaveBeenCalledOnce()
      expect(checkouts.replace).toHaveBeenCalledWith('open-checkout-id', cancelledAtNow)
      expect(checkouts.add).toHaveBeenCalledOnce()
    })

    it('replaces an attempt that Asaas has declined', async () => {
      checkouts.findOpenByEstablishmentId.mockResolvedValue(openCheckout())
      billingProvider.findCheckoutPayment.mockResolvedValue({ status: 'declined' })

      await useCase.execute({ ...request, paymentMethod: 'automatic-pix' })

      expect(billingProvider.cancelCheckout).toHaveBeenCalledOnce()
      expect(checkouts.add).toHaveBeenCalledOnce()
    })

    it.each(['confirmed', 'under-risk-analysis'] as const)(
      'refuses to replace an attempt whose payment is %s',
      async (status) => {
        checkouts.findOpenByEstablishmentId.mockResolvedValue(openCheckout())
        billingProvider.findCheckoutPayment.mockResolvedValue({ status })

        const failure = await useCase
          .execute({ ...request, paymentMethod: 'automatic-pix' })
          .catch((error) => error)

        expect(failure).toBeInstanceOf(ConflictError)
        expect(failure.message).toBe(PROCESSING)
        expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
        expect(checkouts.replace).not.toHaveBeenCalled()
        expect(checkouts.add).not.toHaveBeenCalled()
        expect(acceptances.add).not.toHaveBeenCalled()
      },
    )

    it.each([
      ['unavailable', new ServiceUnavailableError()],
      ['refuses the data', new BadRequestError('O Asaas não aceitou esses dados.')],
    ])(
      'keeps the old attempt open when Asaas %s on the cancellation',
      async (_, failure) => {
        checkouts.findOpenByEstablishmentId.mockResolvedValue(openCheckout())
        billingProvider.findCheckoutPayment.mockResolvedValue({ status: 'pending' })
        billingProvider.cancelCheckout.mockRejectedValue(failure)

        await expect(
          useCase.execute({ ...request, paymentMethod: 'automatic-pix' }),
        ).rejects.toBe(failure)

        expect(checkouts.replace).not.toHaveBeenCalled()
        expect(checkouts.add).not.toHaveBeenCalled()
        expect(acceptances.add).not.toHaveBeenCalled()
      },
    )

    it('does not overwrite an attempt that was paid after the read-back and answers that the payment is being processed', async () => {
      checkouts.findOpenByEstablishmentId.mockResolvedValue(openCheckout())
      billingProvider.findCheckoutPayment.mockResolvedValue({ status: 'pending' })
      checkouts.findById.mockResolvedValue(
        openCheckout({ status: 'paid', settledAt: NOW }),
      )

      const failure = await useCase
        .execute({ ...request, paymentMethod: 'automatic-pix' })
        .catch((error) => error)

      expect(failure).toBeInstanceOf(ConflictError)
      expect(failure.message).toBe(PROCESSING)
      expect(checkouts.findById).toHaveBeenCalledExactlyOnceWith('open-checkout-id')
      expect(checkouts.replace).not.toHaveBeenCalled()
      expect(checkouts.add).not.toHaveBeenCalled()
      expect(acceptances.add).not.toHaveBeenCalled()
      expect(billingProvider.createCheckout).not.toHaveBeenCalled()
    })

    it.each(['cancelled', 'expired', 'declined'] as const)(
      'leaves an attempt that another worker already settled as %s and opens the new one',
      async (status) => {
        checkouts.findOpenByEstablishmentId.mockResolvedValue(openCheckout())
        billingProvider.findCheckoutPayment.mockResolvedValue({ status: 'pending' })
        checkouts.findById.mockImplementation(async (id) =>
          openCheckout({ id, status: id === 'open-checkout-id' ? status : 'open' }),
        )

        await useCase.execute({ ...request, paymentMethod: 'automatic-pix' })

        expect(checkouts.replace).not.toHaveBeenCalledWith(
          'open-checkout-id',
          expect.anything(),
        )
        expect(checkouts.add).toHaveBeenCalledOnce()
      },
    )

    it('opens the new attempt without closing an old one that no longer exists', async () => {
      checkouts.findOpenByEstablishmentId.mockResolvedValue(openCheckout())
      billingProvider.findCheckoutPayment.mockResolvedValue({ status: 'pending' })
      checkouts.findById.mockImplementation(async (id) =>
        id === 'open-checkout-id' ? undefined : openCheckout({ id }),
      )

      await expect(
        useCase.execute({ ...request, paymentMethod: 'automatic-pix' }),
      ).resolves.toEqual({ checkoutUrl: 'https://asaas.example/checkout/new' })

      expect(checkouts.replace).not.toHaveBeenCalledWith(
        'open-checkout-id',
        expect.anything(),
      )
      expect(checkouts.add).toHaveBeenCalledOnce()
    })

    it('fails without cancelling when the payment read-back fails', async () => {
      const failure = new ServiceUnavailableError()
      checkouts.findOpenByEstablishmentId.mockResolvedValue(openCheckout())
      billingProvider.findCheckoutPayment.mockRejectedValue(failure)

      await expect(
        useCase.execute({ ...request, paymentMethod: 'automatic-pix' }),
      ).rejects.toBe(failure)

      expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
      expect(checkouts.add).not.toHaveBeenCalled()
    })
  })

  describe('concurrent requests', () => {
    it('hides the database conflict behind the preparing message', async () => {
      checkouts.add.mockRejectedValue(new ConflictError('duplicate key value'))

      const failure = await useCase.execute(request).catch((error) => error)

      expect(failure).toBeInstanceOf(ConflictError)
      expect(failure.message).toBe(PREPARING)
      expect(billingProvider.saveCustomer).not.toHaveBeenCalled()
      expect(billingProvider.createCheckout).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
    })

    it('hides the conflict of an exhausted transaction retry behind the preparing message', async () => {
      acceptances.add.mockRejectedValue(
        new ConflictError('Não foi possível concluir a operação.'),
      )

      const failure = await useCase.execute(request).catch((error) => error)

      expect(failure).toBeInstanceOf(ConflictError)
      expect(failure.message).toBe(PREPARING)
      expect(checkouts.add).not.toHaveBeenCalled()
    })

    it('rethrows any other failure of the opening transaction unchanged', async () => {
      const failure = new Error('connection lost')
      checkouts.add.mockRejectedValue(failure)

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expect(billingProvider.saveCustomer).not.toHaveBeenCalled()
    })
  })

  describe('when Asaas fails', () => {
    it.each([
      ['is unavailable for the customer', new ServiceUnavailableError()],
      [
        'refuses the customer data',
        new BadRequestError('O Asaas não aceitou esses dados.'),
      ],
    ])('closes the new attempt as cancelled when Asaas %s', async (_, failure) => {
      billingProvider.saveCustomer.mockRejectedValue(failure)

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expect(billingProvider.createCheckout).not.toHaveBeenCalled()
      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith(
        'new-checkout-id',
        cancelledAtNow,
      )
      expect(subscriptions.replace).not.toHaveBeenCalled()
    })

    it.each([
      ['is unavailable for the checkout', new ServiceUnavailableError()],
      [
        'refuses the checkout data',
        new BadRequestError('O Asaas não aceitou esses dados.'),
      ],
    ])('closes the new attempt as cancelled when Asaas %s', async (_, failure) => {
      billingProvider.createCheckout.mockRejectedValue(failure)

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith(
        'new-checkout-id',
        cancelledAtNow,
      )
      expect(subscriptions.replace).not.toHaveBeenCalled()
    })

    it('does not close an attempt that is no longer open when Asaas fails', async () => {
      const failure = new ServiceUnavailableError()
      billingProvider.saveCustomer.mockRejectedValue(failure)
      checkouts.findById.mockResolvedValue(
        openCheckout({ id: 'new-checkout-id', status: 'paid', settledAt: NOW }),
      )

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expect(checkouts.findById).toHaveBeenCalledExactlyOnceWith('new-checkout-id')
      expect(checkouts.replace).not.toHaveBeenCalled()
    })

    it('keeps the old attempt closed and the new one cancelled after a switch fails at Asaas', async () => {
      const failure = new ServiceUnavailableError()
      checkouts.findOpenByEstablishmentId.mockResolvedValue(openCheckout())
      billingProvider.findCheckoutPayment.mockResolvedValue({ status: 'pending' })
      billingProvider.createCheckout.mockRejectedValue(failure)

      await expect(
        useCase.execute({ ...request, paymentMethod: 'automatic-pix' }),
      ).rejects.toBe(failure)

      expect(checkouts.replace).toHaveBeenCalledTimes(2)
      expect(checkouts.replace).toHaveBeenNthCalledWith(
        1,
        'open-checkout-id',
        cancelledAtNow,
      )
      expect(checkouts.replace).toHaveBeenNthCalledWith(
        2,
        'new-checkout-id',
        cancelledAtNow,
      )
    })
  })

  describe('when saving the Asaas session fails', () => {
    const session = {
      url: 'https://asaas.example/invoice/pay_1',
      providerCheckoutId: 'chk_new',
      providerSubscriptionId: 'sub_1',
      providerPaymentId: 'pay_1',
    }
    const stored = { ...session }

    beforeEach(() => {
      billingProvider.createCheckout.mockResolvedValue(session)
    })

    it.each([
      ['the attempt', () => checkouts.replace],
      ['the customer of the shop', () => subscriptions.replace],
    ])(
      'closes the attempt as cancelled, cancels the Asaas checkout and rethrows the original error when saving %s fails',
      async (_, failingStep) => {
        const failure = new Error('connection lost')
        failingStep().mockRejectedValueOnce(failure)

        await expect(useCase.execute(request)).rejects.toBe(failure)

        expect(checkouts.replace).toHaveBeenCalledTimes(2)
        expect(checkouts.replace).toHaveBeenNthCalledWith(1, 'new-checkout-id', stored)
        expect(checkouts.replace).toHaveBeenNthCalledWith(
          2,
          'new-checkout-id',
          cancelledAtNow,
        )
        expect(billingProvider.cancelCheckout).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({
            id: 'new-checkout-id',
            establishmentId: 'establishment-id',
            paymentMethod: 'card',
            ...stored,
          }),
        )
      },
    )

    it('cancels an Automatic Pix subscription by the ids Asaas returned', async () => {
      checkouts.replace.mockRejectedValueOnce(new Error('connection lost'))

      await expect(
        useCase.execute({ ...request, paymentMethod: 'automatic-pix' }),
      ).rejects.toThrow('connection lost')

      expect(billingProvider.cancelCheckout).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          paymentMethod: 'automatic-pix',
          providerSubscriptionId: 'sub_1',
          providerPaymentId: 'pay_1',
        }),
      )
    })

    it('rethrows the original error when the Asaas cancellation fails too', async () => {
      const failure = new Error('connection lost')
      checkouts.replace.mockRejectedValueOnce(failure)
      billingProvider.cancelCheckout.mockRejectedValue(new ServiceUnavailableError())

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expect(checkouts.replace).toHaveBeenLastCalledWith(
        'new-checkout-id',
        cancelledAtNow,
      )
    })

    it('still cancels the Asaas checkout and rethrows the original error when closing the attempt fails too', async () => {
      const failure = new Error('connection lost')
      checkouts.replace.mockRejectedValueOnce(failure)
      checkouts.findById.mockRejectedValue(new Error('database down'))

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expect(billingProvider.cancelCheckout).toHaveBeenCalledOnce()
    })

    it('does not cancel at Asaas an attempt that was paid in the meantime', async () => {
      const failure = new Error('connection lost')
      checkouts.replace.mockRejectedValueOnce(failure)
      checkouts.findById.mockResolvedValue(
        openCheckout({ id: 'new-checkout-id', status: 'paid', settledAt: NOW }),
      )

      await expect(useCase.execute(request)).rejects.toBe(failure)

      expect(checkouts.replace).toHaveBeenCalledOnce()
      expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
    })

    it('leaves no open attempt, so the next request opens a new one', async () => {
      const attempts = new Map<string, ReturnType<typeof openCheckout>>()
      checkouts.add.mockImplementation(async (input) => {
        const attempt = openCheckout({
          ...input,
          id: `checkout-${attempts.size + 1}`,
          url: undefined,
        })
        attempts.set(attempt.id, attempt)

        return attempt
      })
      checkouts.findById.mockImplementation(async (id) => attempts.get(id))
      checkouts.findOpenByEstablishmentId.mockImplementation(async () =>
        [...attempts.values()].find(({ status }) => status === 'open'),
      )
      checkouts.replace.mockImplementation(async (id, changes) => {
        const attempt = attempts.get(id)
        if (attempt) attempts.set(id, { ...attempt, ...changes })
        return undefined as never
      })
      subscriptions.replace.mockRejectedValueOnce(new Error('connection lost'))

      await expect(useCase.execute(request)).rejects.toThrow('connection lost')

      expect([...attempts.values()].map(({ status }) => status)).toEqual(['cancelled'])
      expect(
        await checkouts.findOpenByEstablishmentId('establishment-id'),
      ).toBeUndefined()

      await expect(useCase.execute(request)).resolves.toEqual({
        checkoutUrl: session.url,
      })

      expect([...attempts.values()].map(({ status }) => status)).toEqual([
        'cancelled',
        'open',
      ])
      expect(billingProvider.createCheckout).toHaveBeenCalledTimes(2)
    })
  })
})
