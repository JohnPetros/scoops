import { beforeEach, describe, expect, it } from 'vitest'
import { mock, type MockProxy } from 'vitest-mock-extended'
import type { BillingCheckout } from '#billing/domain/entities/billing-checkout.ts'
import {
  BillingCheckoutFaker,
  SubscriptionFaker,
} from '#billing/domain/entities/fakers/index.ts'
import type { Subscription } from '#billing/domain/entities/subscription.ts'
import type { BillingProviderEventReceivedEvent } from '#billing/domain/events/billing-provider-event-received-event.ts'
import { SubscriptionActivatedEvent } from '#billing/domain/events/subscription-activated-event.ts'
import { SubscriptionReactivatedEvent } from '#billing/domain/events/subscription-reactivated-event.ts'
import type { BillingProviderPayment } from '#billing/domain/structures/billing-provider-payment.ts'
import type { PaymentMethodSnapshot } from '#billing/domain/structures/payment-method-snapshot.ts'
import type { BillingCheckoutsRepository } from '#billing/interfaces/billing-checkouts-repository.ts'
import type {
  BillingDatabase,
  BillingDatabaseRepositories,
} from '#billing/interfaces/billing-database.ts'
import type { BillingProvider } from '#billing/interfaces/billing-provider.ts'
import type { SubscriptionsRepository } from '#billing/interfaces/subscriptions-repository.ts'
import { ApplyBillingProviderEventUseCase } from '#billing/use-cases/apply-billing-provider-event-use-case.ts'
import {
  BadRequestError,
  NotFoundError,
  ServiceUnavailableError,
} from '#shared/domain/errors/index.ts'
import type { DatetimeProvider } from '#shared/interfaces/datetime-provider.ts'
import type { EventsRepository } from '#shared/interfaces/events-repository.ts'

type Request = BillingProviderEventReceivedEvent['payload']

const NOW = new Date('2026-06-05T13:00:00.000Z')
const CONFIRMED_AT = new Date('2026-06-05T12:58:00.000Z')
const NEXT_DUE_DATE = new Date('2026-07-05T00:00:00.000Z')
const TRIAL_STARTED_AT = new Date('2026-06-01T13:00:00.000Z')
const TRIAL_ENDS_AT = new Date('2026-06-15T13:00:00.000Z')
const visa: PaymentMethodSnapshot = {
  type: 'card',
  status: 'active',
  brand: 'VISA',
  lastFourDigits: '4242',
  expirationMonth: 8,
  expirationYear: 2029,
}
const confirmed: BillingProviderPayment = {
  status: 'confirmed',
  providerPaymentId: 'pay_1',
  providerSubscriptionId: 'sub_1',
  confirmedAt: CONFIRMED_AT,
  nextDueDate: NEXT_DUE_DATE,
  paymentMethod: visa,
}

function receivedEvent(overrides: Partial<Request> = {}): Request {
  return {
    establishmentId: 'establishment-id',
    providerEventId: 'evt_1',
    type: 'payment-confirmed',
    checkoutId: 'checkout-id',
    ...overrides,
  }
}

function checkoutOf(overrides: Partial<BillingCheckout> = {}): BillingCheckout {
  return BillingCheckoutFaker.fake({
    id: 'checkout-id',
    establishmentId: 'establishment-id',
    ...overrides,
  })
}

function subscriptionOf(overrides: Partial<Subscription> = {}): Subscription {
  return SubscriptionFaker.fake({
    id: 'subscription-id',
    establishmentId: 'establishment-id',
    status: 'trial',
    trialStartedAt: TRIAL_STARTED_AT,
    trialEndsAt: TRIAL_ENDS_AT,
    ...overrides,
  })
}

describe('Apply Billing Provider Event Use Case', () => {
  let database: MockProxy<BillingDatabase>
  let checkouts: MockProxy<BillingCheckoutsRepository>
  let subscriptions: MockProxy<SubscriptionsRepository>
  let events: MockProxy<Pick<EventsRepository, 'add'>>
  let billingProvider: MockProxy<BillingProvider>
  let datetimeProvider: MockProxy<DatetimeProvider>
  let providerCallsInsideTransaction: string[]
  let isInsideTransaction: boolean
  let useCase: ApplyBillingProviderEventUseCase

  function recordProviderCall(name: string) {
    if (isInsideTransaction) providerCallsInsideTransaction.push(name)
  }

  function givenOpenCheckout(
    checkout: BillingCheckout,
    subscription: Subscription,
    payment: BillingProviderPayment,
  ) {
    checkouts.findById.mockResolvedValue(checkout)
    checkouts.findOpenByEstablishmentId.mockResolvedValue(checkout)
    subscriptions.findByEstablishmentId.mockResolvedValue(subscription)
    billingProvider.findCheckoutPayment.mockResolvedValue(payment)
  }

  beforeEach(() => {
    database = mock<BillingDatabase>()
    checkouts = mock<BillingCheckoutsRepository>()
    subscriptions = mock<SubscriptionsRepository>()
    events = mock<Pick<EventsRepository, 'add'>>()
    billingProvider = mock<BillingProvider>()
    datetimeProvider = mock<DatetimeProvider>()
    const repositories = mock<BillingDatabaseRepositories>({
      billingCheckoutsRepository: checkouts,
      subscriptionsRepository: subscriptions,
      eventsRepository: events,
    })
    providerCallsInsideTransaction = []
    isInsideTransaction = false
    database.run.mockImplementation(async (operation) => {
      isInsideTransaction = true
      try {
        return await operation(repositories)
      } finally {
        isInsideTransaction = false
      }
    })
    billingProvider.findCheckoutPayment.mockImplementation(async () => {
      recordProviderCall('findCheckoutPayment')
      return { status: 'pending' }
    })
    billingProvider.cancelCheckout.mockImplementation(async () => {
      recordProviderCall('cancelCheckout')
    })
    billingProvider.findPaymentMethod.mockImplementation(async () => {
      recordProviderCall('findPaymentMethod')
      return undefined
    })
    datetimeProvider.now.mockReturnValue(NOW)
    useCase = new ApplyBillingProviderEventUseCase(
      database,
      billingProvider,
      datetimeProvider,
    )
  })

  describe('activation', () => {
    it('activates a trial shop from a confirmed card payment and keeps its trial dates', async () => {
      const checkout = checkoutOf()
      givenOpenCheckout(checkout, subscriptionOf(), confirmed)

      await useCase.execute(receivedEvent({ type: 'checkout-paid' }))

      expect(billingProvider.findCheckoutPayment).toHaveBeenCalledExactlyOnceWith(
        checkout,
      )
      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith('checkout-id', {
        status: 'paid',
        settledAt: NOW,
        providerPaymentId: 'pay_1',
        providerSubscriptionId: 'sub_1',
      })
      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        status: 'active',
        cancellationScheduledAt: null,
        currentPeriodStartedAt: CONFIRMED_AT,
        currentPeriodEndsAt: NEXT_DUE_DATE,
        paymentMethod: visa,
        providerSubscriptionId: 'sub_1',
      })
      expect(events.add).toHaveBeenCalledExactlyOnceWith(
        new SubscriptionActivatedEvent({
          subscriptionId: 'subscription-id',
          establishmentId: 'establishment-id',
          currentPeriodEndsAt: NEXT_DUE_DATE,
        }),
      )
      expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
    })

    describe('Automatic Pix activation', () => {
      const pixAttempt = () =>
        checkoutOf({
          paymentMethod: 'automatic-pix',
          previousSubscriptionStatus: 'blocked',
          providerSubscriptionId: 'sub_1',
          providerPaymentId: 'pay_1',
        })
      const blockedShop = () =>
        subscriptionOf({ status: 'blocked', trialEndsAt: undefined })
      const pixPayment: BillingProviderPayment = {
        status: 'confirmed',
        providerPaymentId: 'pay_1',
        providerSubscriptionId: 'sub_1',
        confirmedAt: CONFIRMED_AT,
        nextDueDate: NEXT_DUE_DATE,
        paymentMethod: { type: 'automatic-pix', status: 'pending' },
      }

      function expectActivatedWith(paymentMethod: PaymentMethodSnapshot) {
        expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith(
          'establishment-id',
          {
            status: 'active',
            cancellationScheduledAt: null,
            currentPeriodStartedAt: CONFIRMED_AT,
            currentPeriodEndsAt: NEXT_DUE_DATE,
            paymentMethod,
            providerSubscriptionId: 'sub_1',
          },
        )
        expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith(
          'checkout-id',
          expect.objectContaining({ status: 'paid' }),
        )
      }

      it('reactivates a blocked shop from a confirmed payment with a pending authorization', async () => {
        givenOpenCheckout(pixAttempt(), blockedShop(), pixPayment)
        billingProvider.findPaymentMethod.mockResolvedValue({
          type: 'automatic-pix',
          status: 'pending',
        })

        await useCase.execute(receivedEvent())

        expect(billingProvider.findPaymentMethod).toHaveBeenCalledExactlyOnceWith('sub_1')
        expectActivatedWith({ type: 'automatic-pix', status: 'pending' })
        expect(events.add).toHaveBeenCalledExactlyOnceWith(
          new SubscriptionReactivatedEvent({
            subscriptionId: 'subscription-id',
            establishmentId: 'establishment-id',
            status: 'active',
          }),
        )
      })

      it('stores an authorization that was already active when the first payment is confirmed', async () => {
        givenOpenCheckout(pixAttempt(), blockedShop(), pixPayment)
        billingProvider.findPaymentMethod.mockResolvedValue({
          type: 'automatic-pix',
          status: 'active',
        })

        await useCase.execute(receivedEvent())

        expectActivatedWith({ type: 'automatic-pix', status: 'active' })
        expect(events.add).toHaveBeenCalledExactlyOnceWith(
          expect.any(SubscriptionReactivatedEvent),
        )
      })

      it('reads the authorization with the Asaas subscription stored on the attempt', async () => {
        givenOpenCheckout(pixAttempt(), blockedShop(), {
          status: 'confirmed',
          confirmedAt: CONFIRMED_AT,
          nextDueDate: NEXT_DUE_DATE,
        })
        billingProvider.findPaymentMethod.mockResolvedValue({
          type: 'automatic-pix',
          status: 'active',
        })

        await useCase.execute(receivedEvent())

        expect(billingProvider.findPaymentMethod).toHaveBeenCalledExactlyOnceWith('sub_1')
      })

      it('reads the authorization outside any transaction and after the payment read-back', async () => {
        givenOpenCheckout(pixAttempt(), blockedShop(), pixPayment)
        billingProvider.findPaymentMethod.mockResolvedValue({
          type: 'automatic-pix',
          status: 'active',
        })

        await useCase.execute(receivedEvent())

        expect(providerCallsInsideTransaction).toEqual([])
        expect(
          billingProvider.findCheckoutPayment.mock.invocationCallOrder[0],
        ).toBeLessThan(billingProvider.findPaymentMethod.mock.invocationCallOrder[0])
        expect(
          billingProvider.findPaymentMethod.mock.invocationCallOrder[0],
        ).toBeLessThan(subscriptions.replace.mock.invocationCallOrder[0])
      })

      it('keeps the method pending and activates when Asaas has no authorization yet', async () => {
        givenOpenCheckout(pixAttempt(), blockedShop(), pixPayment)
        billingProvider.findPaymentMethod.mockResolvedValue(undefined)

        await useCase.execute(receivedEvent())

        expectActivatedWith({ type: 'automatic-pix', status: 'pending' })
        expect(events.add).toHaveBeenCalledOnce()
      })

      it('keeps the method pending and activates when Asaas refuses the authorization read', async () => {
        givenOpenCheckout(pixAttempt(), blockedShop(), pixPayment)
        billingProvider.findPaymentMethod.mockRejectedValue(
          new BadRequestError('O Asaas não aceitou esses dados.'),
        )

        await useCase.execute(receivedEvent())

        expectActivatedWith({ type: 'automatic-pix', status: 'pending' })
        expect(events.add).toHaveBeenCalledOnce()
      })

      it('fails without changes while Asaas is unavailable and activates with the authorization on the retry', async () => {
        const failure = new ServiceUnavailableError()
        givenOpenCheckout(pixAttempt(), blockedShop(), pixPayment)
        billingProvider.findPaymentMethod
          .mockRejectedValueOnce(failure)
          .mockResolvedValueOnce({ type: 'automatic-pix', status: 'active' })

        await expect(useCase.execute(receivedEvent())).rejects.toBe(failure)

        expect(checkouts.replace).not.toHaveBeenCalled()
        expect(subscriptions.replace).not.toHaveBeenCalled()
        expect(events.add).not.toHaveBeenCalled()

        await useCase.execute(receivedEvent())

        expectActivatedWith({ type: 'automatic-pix', status: 'active' })
        expect(events.add).toHaveBeenCalledOnce()
      })

      it('fails without changes when the authorization read breaks unexpectedly', async () => {
        const failure = new Error('connection reset')
        givenOpenCheckout(pixAttempt(), blockedShop(), pixPayment)
        billingProvider.findPaymentMethod.mockRejectedValue(failure)

        await expect(useCase.execute(receivedEvent())).rejects.toBe(failure)

        expect(checkouts.replace).not.toHaveBeenCalled()
        expect(subscriptions.replace).not.toHaveBeenCalled()
        expect(events.add).not.toHaveBeenCalled()
      })

      it('does not read the authorization when no Asaas subscription is known', async () => {
        givenOpenCheckout(
          checkoutOf({
            paymentMethod: 'automatic-pix',
            providerSubscriptionId: undefined,
          }),
          blockedShop(),
          { status: 'confirmed', confirmedAt: CONFIRMED_AT },
        )

        await useCase.execute(receivedEvent())

        expect(billingProvider.findPaymentMethod).not.toHaveBeenCalled()
        expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith(
          'establishment-id',
          expect.objectContaining({
            paymentMethod: { type: 'automatic-pix', status: 'pending' },
          }),
        )
      })

      it.each([
        ['under risk analysis', { status: 'under-risk-analysis' }],
        ['declined', { status: 'declined' }],
        ['still pending', { status: 'pending' }],
      ] as const)(
        'does not read the authorization while the payment is %s',
        async (_, payment) => {
          givenOpenCheckout(pixAttempt(), blockedShop(), payment)

          await useCase.execute(receivedEvent())

          expect(billingProvider.findPaymentMethod).not.toHaveBeenCalled()
        },
      )
    })

    it('does not read an Automatic Pix authorization for a card activation', async () => {
      givenOpenCheckout(
        checkoutOf({ providerSubscriptionId: 'sub_1' }),
        subscriptionOf(),
        confirmed,
      )

      await useCase.execute(receivedEvent())

      expect(billingProvider.findPaymentMethod).not.toHaveBeenCalled()
    })

    it('stores a card payment method as active when Asaas gives no card data', async () => {
      givenOpenCheckout(checkoutOf(), subscriptionOf(), {
        status: 'confirmed',
        providerPaymentId: 'pay_1',
        confirmedAt: CONFIRMED_AT,
        nextDueDate: NEXT_DUE_DATE,
      })

      await useCase.execute(receivedEvent())

      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith(
        'establishment-id',
        expect.objectContaining({ paymentMethod: { type: 'card', status: 'active' } }),
      )
    })

    it('uses the confirmation time of the application when Asaas gives none', async () => {
      givenOpenCheckout(checkoutOf(), subscriptionOf(), { status: 'confirmed' })

      await useCase.execute(receivedEvent())

      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        status: 'active',
        cancellationScheduledAt: null,
        currentPeriodStartedAt: NOW,
        paymentMethod: { type: 'card', status: 'active' },
      })
    })

    it('keeps the Asaas ids stored on the attempt when the read-back carries none', async () => {
      givenOpenCheckout(
        checkoutOf({
          providerPaymentId: 'pay_stored',
          providerSubscriptionId: 'sub_stored',
        }),
        subscriptionOf(),
        { status: 'confirmed', confirmedAt: CONFIRMED_AT, nextDueDate: NEXT_DUE_DATE },
      )

      await useCase.execute(receivedEvent())

      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith('checkout-id', {
        status: 'paid',
        settledAt: NOW,
        providerPaymentId: 'pay_stored',
        providerSubscriptionId: 'sub_stored',
      })
      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith(
        'establishment-id',
        expect.objectContaining({ providerSubscriptionId: 'sub_stored' }),
      )
    })

    it.each([
      [
        'a trial whose time ran out',
        subscriptionOf({ trialEndsAt: new Date('2026-06-05T13:00:00.000Z') }),
      ],
      ['a shop stored as blocked', subscriptionOf({ status: 'blocked' })],
      [
        'a shop waiting for the first payment after a trial that ended',
        subscriptionOf({
          status: 'initial-payment-pending',
          trialEndsAt: new Date('2026-06-04T13:00:00.000Z'),
        }),
      ],
      [
        'a shop waiting for the first payment that came from blocked',
        subscriptionOf({
          status: 'initial-payment-pending',
          trialStartedAt: undefined,
          trialEndsAt: undefined,
        }),
      ],
    ])('publishes the reactivation for %s', async (_, subscription) => {
      givenOpenCheckout(checkoutOf(), subscription, confirmed)

      await useCase.execute(receivedEvent())

      expect(events.add).toHaveBeenCalledExactlyOnceWith(
        new SubscriptionReactivatedEvent({
          subscriptionId: 'subscription-id',
          establishmentId: 'establishment-id',
          status: 'active',
        }),
      )
    })

    it('publishes the activation for a shop waiting for the first payment inside a valid trial', async () => {
      givenOpenCheckout(
        checkoutOf(),
        subscriptionOf({ status: 'initial-payment-pending' }),
        confirmed,
      )

      await useCase.execute(receivedEvent())

      expect(events.add).toHaveBeenCalledExactlyOnceWith(
        new SubscriptionActivatedEvent({
          subscriptionId: 'subscription-id',
          establishmentId: 'establishment-id',
          currentPeriodEndsAt: NEXT_DUE_DATE,
        }),
      )
    })

    it('activates when a cancelled or expired checkout turns out to be paid', async () => {
      givenOpenCheckout(checkoutOf(), subscriptionOf(), confirmed)

      await useCase.execute(receivedEvent({ type: 'checkout-expired' }))

      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith(
        'checkout-id',
        expect.objectContaining({ status: 'paid' }),
      )
      expect(events.add).toHaveBeenCalledExactlyOnceWith(
        expect.any(SubscriptionActivatedEvent),
      )
    })
  })

  describe('risk analysis', () => {
    it.each([
      ['a trial shop', subscriptionOf()],
      ['a blocked shop', subscriptionOf({ status: 'blocked' })],
    ])(
      'moves %s to initial payment pending and keeps the attempt open',
      async (_, subscription) => {
        givenOpenCheckout(checkoutOf(), subscription, {
          status: 'under-risk-analysis',
          providerPaymentId: 'pay_1',
          providerSubscriptionId: 'sub_1',
        })

        await useCase.execute(receivedEvent({ type: 'payment-under-risk-analysis' }))

        expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith('checkout-id', {
          providerPaymentId: 'pay_1',
          providerSubscriptionId: 'sub_1',
        })
        expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith(
          'establishment-id',
          {
            status: 'initial-payment-pending',
          },
        )
        expect(events.add).not.toHaveBeenCalled()
        expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
      },
    )
  })

  describe('declined payments', () => {
    it('declines a card attempt and restores the trial without cancelling at Asaas', async () => {
      givenOpenCheckout(
        checkoutOf(),
        subscriptionOf({ status: 'initial-payment-pending' }),
        { status: 'declined' },
      )

      await useCase.execute(receivedEvent({ type: 'payment-declined' }))

      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith('checkout-id', {
        status: 'declined',
        settledAt: NOW,
      })
      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        status: 'trial',
      })
      expect(events.add).not.toHaveBeenCalled()
      expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
    })

    it('declines an Automatic Pix attempt, deletes its subscription at Asaas and restores blocked', async () => {
      const checkout = checkoutOf({
        paymentMethod: 'automatic-pix',
        previousSubscriptionStatus: 'blocked',
        providerSubscriptionId: 'sub_1',
      })
      givenOpenCheckout(checkout, subscriptionOf({ status: 'blocked' }), {
        status: 'declined',
      })

      await useCase.execute(receivedEvent({ type: 'payment-declined' }))

      expect(billingProvider.cancelCheckout).toHaveBeenCalledExactlyOnceWith(checkout)
      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith('checkout-id', {
        status: 'declined',
        settledAt: NOW,
      })
      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        status: 'blocked',
      })
    })

    it('restores the recorded status even when the shop was not waiting for the payment', async () => {
      givenOpenCheckout(checkoutOf(), subscriptionOf({ status: 'trial' }), {
        status: 'declined',
      })

      await useCase.execute(receivedEvent({ type: 'payment-declined' }))

      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        status: 'trial',
      })
    })

    it('restores blocked for a card attempt that a blocked shop opened', async () => {
      givenOpenCheckout(
        checkoutOf({ previousSubscriptionStatus: 'blocked' }),
        subscriptionOf({ status: 'initial-payment-pending' }),
        { status: 'declined' },
      )

      await useCase.execute(receivedEvent({ type: 'payment-declined' }))

      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        status: 'blocked',
      })
    })

    it('does not change the attempt when the Asaas deletion fails', async () => {
      const failure = new ServiceUnavailableError()
      givenOpenCheckout(
        checkoutOf({ paymentMethod: 'automatic-pix', providerSubscriptionId: 'sub_1' }),
        subscriptionOf(),
        { status: 'declined' },
      )
      billingProvider.cancelCheckout.mockRejectedValue(failure)

      await expect(useCase.execute(receivedEvent())).rejects.toBe(failure)

      expect(checkouts.replace).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
    })
  })

  describe('subscribing again after a cancelled cycle', () => {
    const newAttempt = () => checkoutOf({ previousSubscriptionStatus: 'blocked' })
    const cancelledShop = (overrides: Partial<Subscription> = {}) =>
      subscriptionOf({
        status: 'cancellation-scheduled',
        cancellationScheduledAt: NOW,
        trialEndsAt: new Date('2026-05-15T13:00:00.000Z'),
        providerSubscriptionId: 'sub_old',
        ...overrides,
      })

    it('keeps the shop blocked when the payment is declined', async () => {
      givenOpenCheckout(newAttempt(), cancelledShop(), { status: 'declined' })

      await useCase.execute(receivedEvent({ type: 'payment-declined' }))

      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        status: 'blocked',
      })
      expect(events.add).not.toHaveBeenCalled()
    })

    it('clears the cancellation date and reactivates when the payment is confirmed', async () => {
      givenOpenCheckout(newAttempt(), cancelledShop(), confirmed)

      await useCase.execute(receivedEvent())

      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        status: 'active',
        cancellationScheduledAt: null,
        currentPeriodStartedAt: CONFIRMED_AT,
        currentPeriodEndsAt: NEXT_DUE_DATE,
        paymentMethod: visa,
        providerSubscriptionId: 'sub_1',
      })
      expect(events.add).toHaveBeenCalledExactlyOnceWith(
        new SubscriptionReactivatedEvent({
          subscriptionId: 'subscription-id',
          establishmentId: 'establishment-id',
          status: 'active',
        }),
      )
    })
  })

  describe('checkout closed at Asaas', () => {
    it.each([
      ['checkout-cancelled', 'cancelled'],
      ['checkout-expired', 'expired'],
    ] as const)(
      'closes the attempt as %s when the payment is unpaid',
      async (type, status) => {
        givenOpenCheckout(checkoutOf(), subscriptionOf(), { status: 'pending' })

        await useCase.execute(receivedEvent({ type }))

        expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith('checkout-id', {
          status,
          settledAt: NOW,
        })
        expect(subscriptions.replace).not.toHaveBeenCalled()
        expect(events.add).not.toHaveBeenCalled()
        expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
      },
    )

    it('restores the recorded status of a shop that was waiting for the payment', async () => {
      givenOpenCheckout(
        checkoutOf({ previousSubscriptionStatus: 'blocked' }),
        subscriptionOf({ status: 'initial-payment-pending' }),
        { status: 'pending' },
      )

      await useCase.execute(receivedEvent({ type: 'checkout-cancelled' }))

      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        status: 'blocked',
      })
    })
  })

  describe('Automatic Pix authorization', () => {
    const authorization = receivedEvent({
      type: 'pix-authorization-changed',
      checkoutId: undefined,
      providerSubscriptionId: 'sub_1',
    })
    const activePix = subscriptionOf({
      status: 'active',
      providerSubscriptionId: 'sub_1',
      paymentMethod: { type: 'automatic-pix', status: 'pending' },
    })

    it.each(['active', 'cancelled', 'failed', 'pending'] as const)(
      'replaces the payment method with the %s authorization read back from Asaas',
      async (status) => {
        const snapshot: PaymentMethodSnapshot = { type: 'automatic-pix', status }
        subscriptions.findByEstablishmentId.mockResolvedValue(activePix)
        billingProvider.findPaymentMethod.mockResolvedValue(snapshot)

        await useCase.execute(authorization)

        expect(billingProvider.findPaymentMethod).toHaveBeenCalledExactlyOnceWith('sub_1')
        expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith(
          'establishment-id',
          {
            paymentMethod: snapshot,
          },
        )
        expect(checkouts.findById).not.toHaveBeenCalled()
        expect(checkouts.findOpenByEstablishmentId).not.toHaveBeenCalled()
        expect(billingProvider.findCheckoutPayment).not.toHaveBeenCalled()
        expect(events.add).not.toHaveBeenCalled()
      },
    )

    it('stores the authorization of a shop with a scheduled cancellation, which stays scheduled', async () => {
      const snapshot: PaymentMethodSnapshot = {
        type: 'automatic-pix',
        status: 'cancelled',
      }
      subscriptions.findByEstablishmentId.mockResolvedValue({
        ...activePix,
        status: 'cancellation-scheduled',
        cancellationScheduledAt: new Date(NOW.getTime() + 1),
      })
      billingProvider.findPaymentMethod.mockResolvedValue(snapshot)

      await useCase.execute(authorization)

      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        paymentMethod: snapshot,
      })
    })

    it('reads the Asaas authorization outside any transaction', async () => {
      subscriptions.findByEstablishmentId.mockResolvedValue(activePix)

      await useCase.execute(authorization)

      expect(providerCallsInsideTransaction).toEqual([])
      expect(billingProvider.findPaymentMethod).toHaveBeenCalledOnce()
    })

    it.each([
      ['has no subscription', undefined],
      ['is not active', { ...activePix, status: 'blocked' as const }],
      [
        'has reached the end of its cancelled access',
        {
          ...activePix,
          status: 'cancellation-scheduled' as const,
          cancellationScheduledAt: NOW,
        },
      ],
      [
        'is paid by card',
        {
          ...activePix,
          paymentMethod: { type: 'card' as const, status: 'active' as const },
        },
      ],
      ['has no payment method', { ...activePix, paymentMethod: undefined }],
      [
        'has another Asaas subscription',
        { ...activePix, providerSubscriptionId: 'sub_2' },
      ],
      ['has no Asaas subscription', { ...activePix, providerSubscriptionId: undefined }],
    ])('changes nothing when the shop %s', async (_, subscription) => {
      subscriptions.findByEstablishmentId.mockResolvedValue(subscription)
      billingProvider.findPaymentMethod.mockResolvedValue({
        type: 'automatic-pix',
        status: 'active',
      })

      await useCase.execute(authorization)

      expect(billingProvider.findPaymentMethod).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
    })

    it('changes nothing when the event carries no Asaas subscription id', async () => {
      subscriptions.findByEstablishmentId.mockResolvedValue(activePix)

      await useCase.execute({ ...authorization, providerSubscriptionId: undefined })

      expect(billingProvider.findPaymentMethod).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
    })

    it('changes nothing when neither the event nor the stored subscription carries an Asaas subscription id', async () => {
      subscriptions.findByEstablishmentId.mockResolvedValue({
        ...activePix,
        providerSubscriptionId: undefined,
      })
      billingProvider.findPaymentMethod.mockResolvedValue({
        type: 'automatic-pix',
        status: 'active',
      })

      await useCase.execute({ ...authorization, providerSubscriptionId: undefined })

      expect(billingProvider.findPaymentMethod).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
    })

    it('changes nothing when Asaas returns no authorization', async () => {
      subscriptions.findByEstablishmentId.mockResolvedValue(activePix)
      billingProvider.findPaymentMethod.mockResolvedValue(undefined)

      await useCase.execute(authorization)

      expect(subscriptions.replace).not.toHaveBeenCalled()
    })

    it('fails without changes when the read-back fails', async () => {
      const failure = new ServiceUnavailableError()
      subscriptions.findByEstablishmentId.mockResolvedValue(activePix)
      billingProvider.findPaymentMethod.mockRejectedValue(failure)

      await expect(useCase.execute(authorization)).rejects.toBe(failure)

      expect(subscriptions.replace).not.toHaveBeenCalled()
    })
  })

  describe('events that change nothing', () => {
    it('ignores an attempt that is already settled', async () => {
      checkouts.findById.mockResolvedValue(
        checkoutOf({ status: 'paid', settledAt: CONFIRMED_AT }),
      )

      await useCase.execute(receivedEvent())

      expect(billingProvider.findCheckoutPayment).not.toHaveBeenCalled()
      expect(checkouts.replace).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
    })

    it('ignores an attempt that no longer exists', async () => {
      checkouts.findById.mockResolvedValue(undefined)

      await useCase.execute(receivedEvent())

      expect(billingProvider.findCheckoutPayment).not.toHaveBeenCalled()
      expect(checkouts.replace).not.toHaveBeenCalled()
    })

    it('ignores a renewal charge of a shop without an open attempt', async () => {
      checkouts.findOpenByEstablishmentId.mockResolvedValue(undefined)

      await useCase.execute(receivedEvent({ checkoutId: undefined }))

      expect(checkouts.findOpenByEstablishmentId).toHaveBeenCalledExactlyOnceWith(
        'establishment-id',
      )
      expect(checkouts.findById).not.toHaveBeenCalled()
      expect(billingProvider.findCheckoutPayment).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
    })

    it('applies an event without an attempt id to the open attempt of the shop', async () => {
      const checkout = checkoutOf()
      givenOpenCheckout(checkout, subscriptionOf(), confirmed)

      await useCase.execute(receivedEvent({ checkoutId: undefined }))

      expect(checkouts.findOpenByEstablishmentId).toHaveBeenCalledExactlyOnceWith(
        'establishment-id',
      )
      expect(checkouts.findById).toHaveBeenCalledExactlyOnceWith('checkout-id')
      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith(
        'checkout-id',
        expect.objectContaining({ status: 'paid' }),
      )
    })

    it('does not fall back to another open attempt when the named attempt is settled', async () => {
      checkouts.findById.mockResolvedValue(checkoutOf({ status: 'cancelled' }))
      checkouts.findOpenByEstablishmentId.mockResolvedValue(
        checkoutOf({ id: 'other-checkout-id' }),
      )

      await useCase.execute(receivedEvent())

      expect(checkouts.findOpenByEstablishmentId).not.toHaveBeenCalled()
      expect(checkouts.replace).not.toHaveBeenCalled()
    })

    it('leaves an open attempt untouched when the read-back is still pending', async () => {
      givenOpenCheckout(checkoutOf(), subscriptionOf(), { status: 'pending' })

      await useCase.execute(receivedEvent())

      expect(billingProvider.findCheckoutPayment).toHaveBeenCalledOnce()
      expect(checkouts.replace).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
      expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
    })

    it('does nothing when the attempt was settled between the read-back and the transaction', async () => {
      const open = checkoutOf({
        paymentMethod: 'automatic-pix',
        providerSubscriptionId: 'sub_1',
      })
      givenOpenCheckout(open, subscriptionOf(), confirmed)
      checkouts.findById
        .mockResolvedValueOnce(open)
        .mockResolvedValueOnce({ ...open, status: 'paid' })

      await useCase.execute(receivedEvent())

      expect(checkouts.findById).toHaveBeenCalledTimes(2)
      expect(checkouts.replace).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
    })

    it('does nothing when the attempt disappeared before the transaction', async () => {
      const open = checkoutOf({ paymentMethod: 'automatic-pix' })
      givenOpenCheckout(open, subscriptionOf(), confirmed)
      checkouts.findById.mockResolvedValueOnce(open).mockResolvedValueOnce(undefined)

      await expect(useCase.execute(receivedEvent())).resolves.toBeUndefined()

      expect(checkouts.findById).toHaveBeenCalledTimes(2)
      expect(checkouts.replace).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
    })

    it('fails when the attempt has no subscription', async () => {
      checkouts.findById.mockResolvedValue(checkoutOf())
      subscriptions.findByEstablishmentId.mockResolvedValue(undefined)

      const failure = await useCase.execute(receivedEvent()).catch((error) => error)

      expect(failure).toBeInstanceOf(NotFoundError)
      expect(failure.message).toBe('Assinatura não encontrada.')
      expect(billingProvider.findCheckoutPayment).not.toHaveBeenCalled()
    })
  })

  describe('Asaas failures', () => {
    it('fails without changes while Asaas is unavailable and activates once on the retry', async () => {
      const failure = new ServiceUnavailableError()
      givenOpenCheckout(checkoutOf(), subscriptionOf(), confirmed)
      billingProvider.findCheckoutPayment
        .mockRejectedValueOnce(failure)
        .mockResolvedValueOnce(confirmed)

      await expect(useCase.execute(receivedEvent())).rejects.toBe(failure)

      expect(checkouts.replace).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()

      await useCase.execute(receivedEvent())

      expect(checkouts.replace).toHaveBeenCalledOnce()
      expect(subscriptions.replace).toHaveBeenCalledOnce()
      expect(events.add).toHaveBeenCalledOnce()
    })

    it('fails without changes when Asaas refuses the read-back', async () => {
      const failure = new BadRequestError('O Asaas não aceitou esses dados.')
      givenOpenCheckout(checkoutOf(), subscriptionOf(), confirmed)
      billingProvider.findCheckoutPayment.mockRejectedValue(failure)

      await expect(useCase.execute(receivedEvent())).rejects.toBe(failure)

      expect(checkouts.replace).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
    })

    it('calls Asaas outside any transaction', async () => {
      givenOpenCheckout(
        checkoutOf({ paymentMethod: 'automatic-pix', providerSubscriptionId: 'sub_1' }),
        subscriptionOf(),
        { status: 'declined' },
      )

      await useCase.execute(receivedEvent())

      expect(billingProvider.findCheckoutPayment).toHaveBeenCalledOnce()
      expect(billingProvider.cancelCheckout).toHaveBeenCalledOnce()
      expect(providerCallsInsideTransaction).toEqual([])
    })
  })

  describe('tenancy', () => {
    it('changes only the shop of the attempt', async () => {
      givenOpenCheckout(
        checkoutOf({ establishmentId: 'shop-a' }),
        subscriptionOf({ establishmentId: 'shop-a' }),
        confirmed,
      )

      await useCase.execute(receivedEvent({ establishmentId: 'shop-a' }))

      expect(subscriptions.findByEstablishmentId).toHaveBeenCalledExactlyOnceWith(
        'shop-a',
      )
      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith(
        'shop-a',
        expect.objectContaining({ status: 'active' }),
      )
    })
  })
})
