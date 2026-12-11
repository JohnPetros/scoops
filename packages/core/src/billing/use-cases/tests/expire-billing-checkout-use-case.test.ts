import { beforeEach, describe, expect, it } from 'vitest'
import { mock, type MockProxy } from 'vitest-mock-extended'
import type { BillingCheckout } from '#billing/domain/entities/billing-checkout.ts'
import {
  BillingCheckoutFaker,
  SubscriptionFaker,
} from '#billing/domain/entities/fakers/index.ts'
import type { Subscription } from '#billing/domain/entities/subscription.ts'
import { SubscriptionActivatedEvent } from '#billing/domain/events/subscription-activated-event.ts'
import type { BillingProviderPayment } from '#billing/domain/structures/billing-provider-payment.ts'
import type { PaymentMethodSnapshot } from '#billing/domain/structures/payment-method-snapshot.ts'
import type { BillingCheckoutsRepository } from '#billing/interfaces/billing-checkouts-repository.ts'
import type {
  BillingDatabase,
  BillingDatabaseRepositories,
} from '#billing/interfaces/billing-database.ts'
import type { BillingProvider } from '#billing/interfaces/billing-provider.ts'
import type { SubscriptionsRepository } from '#billing/interfaces/subscriptions-repository.ts'
import { ExpireBillingCheckoutUseCase } from '#billing/use-cases/expire-billing-checkout-use-case.ts'
import {
  BadRequestError,
  NotFoundError,
  ServiceUnavailableError,
} from '#shared/domain/errors/index.ts'
import type { DatetimeProvider } from '#shared/interfaces/datetime-provider.ts'
import type { EventsRepository } from '#shared/interfaces/events-repository.ts'

const NOW = new Date('2026-06-05T14:00:00.000Z')
const CONFIRMED_AT = new Date('2026-06-05T13:59:00.000Z')
const NEXT_DUE_DATE = new Date('2026-07-05T00:00:00.000Z')
const expiredAtNow = { status: 'expired', settledAt: NOW }

function checkoutOf(overrides: Partial<BillingCheckout> = {}): BillingCheckout {
  return BillingCheckoutFaker.fake({
    id: 'checkout-id',
    establishmentId: 'establishment-id',
    expiresAt: NOW,
    ...overrides,
  })
}

function subscriptionOf(overrides: Partial<Subscription> = {}): Subscription {
  return SubscriptionFaker.fake({
    id: 'subscription-id',
    establishmentId: 'establishment-id',
    status: 'trial',
    trialStartedAt: new Date('2026-06-01T13:00:00.000Z'),
    trialEndsAt: new Date('2026-06-15T13:00:00.000Z'),
    ...overrides,
  })
}

describe('Expire Billing Checkout Use Case', () => {
  let database: MockProxy<BillingDatabase>
  let checkouts: MockProxy<BillingCheckoutsRepository>
  let subscriptions: MockProxy<SubscriptionsRepository>
  let events: MockProxy<Pick<EventsRepository, 'add'>>
  let billingProvider: MockProxy<BillingProvider>
  let datetimeProvider: MockProxy<DatetimeProvider>
  let providerCallsInsideTransaction: string[]
  let isInsideTransaction: boolean
  let useCase: ExpireBillingCheckoutUseCase

  function recordProviderCall(name: string) {
    if (isInsideTransaction) providerCallsInsideTransaction.push(name)
  }

  function givenOpenCheckout(
    checkout: BillingCheckout,
    payment: BillingProviderPayment,
    subscription = subscriptionOf(),
  ) {
    checkouts.findById.mockResolvedValue(checkout)
    subscriptions.findByEstablishmentId.mockResolvedValue(subscription)
    billingProvider.findCheckoutPayment.mockImplementation(async () => {
      recordProviderCall('findCheckoutPayment')
      return payment
    })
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
    billingProvider.cancelCheckout.mockImplementation(async () => {
      recordProviderCall('cancelCheckout')
    })
    billingProvider.findPaymentMethod.mockImplementation(async () => {
      recordProviderCall('findPaymentMethod')
      return undefined
    })
    datetimeProvider.now.mockReturnValue(NOW)
    useCase = new ExpireBillingCheckoutUseCase(
      database,
      billingProvider,
      datetimeProvider,
    )
  })

  describe('an unpaid attempt', () => {
    it('expires a card attempt and cancels its Checkout at Asaas', async () => {
      const checkout = checkoutOf({ providerCheckoutId: 'chk_1' })
      givenOpenCheckout(checkout, { status: 'pending' })

      await useCase.execute({ checkoutId: 'checkout-id' })

      expect(checkouts.findById).toHaveBeenCalledWith('checkout-id')
      expect(billingProvider.findCheckoutPayment).toHaveBeenCalledExactlyOnceWith(
        checkout,
      )
      expect(billingProvider.cancelCheckout).toHaveBeenCalledExactlyOnceWith(checkout)
      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith(
        'checkout-id',
        expiredAtNow,
      )
      expect(subscriptions.replace).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
    })

    it('expires an Automatic Pix attempt and deletes its subscription at Asaas', async () => {
      const checkout = checkoutOf({
        paymentMethod: 'automatic-pix',
        providerCheckoutId: undefined,
        providerSubscriptionId: 'sub_1',
        providerPaymentId: 'pay_1',
      })
      givenOpenCheckout(checkout, { status: 'pending' })

      await useCase.execute({ checkoutId: 'checkout-id' })

      expect(billingProvider.cancelCheckout).toHaveBeenCalledExactlyOnceWith(checkout)
      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith(
        'checkout-id',
        expiredAtNow,
      )
    })

    it.each([
      [
        'an Asaas checkout id',
        { providerCheckoutId: 'chk_1', providerSubscriptionId: undefined },
      ],
      [
        'an Asaas subscription id',
        { providerCheckoutId: undefined, providerSubscriptionId: 'sub_1' },
      ],
    ])('reads back and cancels an attempt that has only %s', async (_, ids) => {
      givenOpenCheckout(checkoutOf(ids), { status: 'pending' })

      await useCase.execute({ checkoutId: 'checkout-id' })

      expect(billingProvider.findCheckoutPayment).toHaveBeenCalledOnce()
      expect(billingProvider.cancelCheckout).toHaveBeenCalledOnce()
    })

    it('expires an attempt that Asaas no longer holds like an unpaid one', async () => {
      givenOpenCheckout(checkoutOf({ providerCheckoutId: 'chk_gone' }), {
        status: 'pending',
      })

      await useCase.execute({ checkoutId: 'checkout-id' })

      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith(
        'checkout-id',
        expiredAtNow,
      )
    })

    it('expires an attempt without Asaas ids without calling Asaas', async () => {
      givenOpenCheckout(
        checkoutOf({
          providerCheckoutId: undefined,
          providerSubscriptionId: undefined,
          providerPaymentId: undefined,
          url: undefined,
        }),
        { status: 'confirmed' },
      )

      await useCase.execute({ checkoutId: 'checkout-id' })

      expect(billingProvider.findCheckoutPayment).not.toHaveBeenCalled()
      expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith(
        'checkout-id',
        expiredAtNow,
      )
      expect(subscriptions.replace).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
    })

    it('restores the recorded status of a shop that was waiting for the payment', async () => {
      givenOpenCheckout(
        checkoutOf({
          previousSubscriptionStatus: 'blocked',
          providerCheckoutId: 'chk_1',
        }),
        { status: 'pending' },
        subscriptionOf({ status: 'initial-payment-pending' }),
      )

      await useCase.execute({ checkoutId: 'checkout-id' })

      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        status: 'blocked',
      })
    })

    it('declines an attempt whose payment Asaas refused and deletes a Pix subscription', async () => {
      const checkout = checkoutOf({
        paymentMethod: 'automatic-pix',
        providerSubscriptionId: 'sub_1',
      })
      givenOpenCheckout(checkout, { status: 'declined' })

      await useCase.execute({ checkoutId: 'checkout-id' })

      expect(billingProvider.cancelCheckout).toHaveBeenCalledExactlyOnceWith(checkout)
      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith('checkout-id', {
        status: 'declined',
        settledAt: NOW,
      })
      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        status: 'trial',
      })
    })
  })

  describe('a payment that arrived', () => {
    it('activates the shop when the payment is confirmed', async () => {
      givenOpenCheckout(checkoutOf(), {
        status: 'confirmed',
        providerPaymentId: 'pay_1',
        providerSubscriptionId: 'sub_1',
        confirmedAt: CONFIRMED_AT,
        nextDueDate: NEXT_DUE_DATE,
        paymentMethod: {
          type: 'card',
          status: 'active',
          brand: 'VISA',
          lastFourDigits: '4242',
        },
      })

      await useCase.execute({ checkoutId: 'checkout-id' })

      expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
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
        paymentMethod: {
          type: 'card',
          status: 'active',
          brand: 'VISA',
          lastFourDigits: '4242',
        },
        providerSubscriptionId: 'sub_1',
      })
      expect(events.add).toHaveBeenCalledExactlyOnceWith(
        new SubscriptionActivatedEvent({
          subscriptionId: 'subscription-id',
          establishmentId: 'establishment-id',
          currentPeriodEndsAt: NEXT_DUE_DATE,
        }),
      )
    })

    it('moves the shop to initial payment pending when the payment is under risk analysis', async () => {
      givenOpenCheckout(checkoutOf(), {
        status: 'under-risk-analysis',
        providerPaymentId: 'pay_1',
        providerSubscriptionId: 'sub_1',
      })

      await useCase.execute({ checkoutId: 'checkout-id' })

      expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith('checkout-id', {
        providerPaymentId: 'pay_1',
        providerSubscriptionId: 'sub_1',
      })
      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        status: 'initial-payment-pending',
      })
      expect(events.add).not.toHaveBeenCalled()
    })

    it('asks for another check while the payment is under risk analysis', async () => {
      givenOpenCheckout(checkoutOf(), { status: 'under-risk-analysis' })

      await expect(useCase.execute({ checkoutId: 'checkout-id' })).resolves.toEqual({
        shouldRecheck: true,
      })
    })

    it('expires the attempt, cancels it at Asaas and restores the shop when the payment is still under risk analysis at the final check', async () => {
      givenOpenCheckout(
        checkoutOf({ providerCheckoutId: 'chk_1', previousSubscriptionStatus: 'trial' }),
        { status: 'under-risk-analysis' },
        subscriptionOf({ status: 'initial-payment-pending' }),
      )

      await expect(
        useCase.execute({ checkoutId: 'checkout-id', isFinalCheck: true }),
      ).resolves.toEqual({ shouldRecheck: false })

      expect(billingProvider.cancelCheckout).toHaveBeenCalledOnce()
      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith(
        'checkout-id',
        expiredAtNow,
      )
      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        status: 'trial',
      })
    })

    it('asks for no other check once a later read-back settles the attempt', async () => {
      givenOpenCheckout(checkoutOf(), {
        status: 'confirmed',
        providerPaymentId: 'pay_1',
        providerSubscriptionId: 'sub_1',
        confirmedAt: CONFIRMED_AT,
        nextDueDate: NEXT_DUE_DATE,
      })

      await expect(useCase.execute({ checkoutId: 'checkout-id' })).resolves.toEqual({
        shouldRecheck: false,
      })
    })
  })

  describe('an Automatic Pix payment that arrived', () => {
    const pixAttempt = () =>
      checkoutOf({
        paymentMethod: 'automatic-pix',
        previousSubscriptionStatus: 'blocked',
        providerCheckoutId: undefined,
        providerSubscriptionId: 'sub_1',
        providerPaymentId: 'pay_1',
      })
    const pixPayment: BillingProviderPayment = {
      status: 'confirmed',
      providerPaymentId: 'pay_1',
      providerSubscriptionId: 'sub_1',
      confirmedAt: CONFIRMED_AT,
      nextDueDate: NEXT_DUE_DATE,
      paymentMethod: { type: 'automatic-pix', status: 'pending' },
    }

    function expectActivatedWith(paymentMethod: PaymentMethodSnapshot) {
      expect(subscriptions.replace).toHaveBeenCalledExactlyOnceWith('establishment-id', {
        status: 'active',
        cancellationScheduledAt: null,
        currentPeriodStartedAt: CONFIRMED_AT,
        currentPeriodEndsAt: NEXT_DUE_DATE,
        paymentMethod,
        providerSubscriptionId: 'sub_1',
      })
      expect(checkouts.replace).toHaveBeenCalledExactlyOnceWith(
        'checkout-id',
        expect.objectContaining({ status: 'paid' }),
      )
      expect(events.add).toHaveBeenCalledOnce()
    }

    it('stores an authorization that was already active at the deadline', async () => {
      givenOpenCheckout(pixAttempt(), pixPayment)
      billingProvider.findPaymentMethod.mockResolvedValue({
        type: 'automatic-pix',
        status: 'active',
      })

      await expect(useCase.execute({ checkoutId: 'checkout-id' })).resolves.toEqual({
        shouldRecheck: false,
      })

      expect(billingProvider.findPaymentMethod).toHaveBeenCalledExactlyOnceWith('sub_1')
      expectActivatedWith({ type: 'automatic-pix', status: 'active' })
      expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
    })

    it('reads the authorization after the payment and outside any transaction', async () => {
      givenOpenCheckout(pixAttempt(), pixPayment)

      await useCase.execute({ checkoutId: 'checkout-id' })

      expect(providerCallsInsideTransaction).toEqual([])
      expect(
        billingProvider.findCheckoutPayment.mock.invocationCallOrder[0],
      ).toBeLessThan(billingProvider.findPaymentMethod.mock.invocationCallOrder[0])
      expect(billingProvider.findPaymentMethod.mock.invocationCallOrder[0]).toBeLessThan(
        subscriptions.replace.mock.invocationCallOrder[0],
      )
    })

    it('keeps the method pending and activates when Asaas has no authorization yet', async () => {
      givenOpenCheckout(pixAttempt(), pixPayment)
      billingProvider.findPaymentMethod.mockResolvedValue(undefined)

      await useCase.execute({ checkoutId: 'checkout-id' })

      expectActivatedWith({ type: 'automatic-pix', status: 'pending' })
    })

    it('keeps the method pending and activates when Asaas refuses the authorization read', async () => {
      givenOpenCheckout(pixAttempt(), pixPayment)
      billingProvider.findPaymentMethod.mockRejectedValue(
        new BadRequestError('O Asaas não aceitou esses dados.'),
      )

      await useCase.execute({ checkoutId: 'checkout-id' })

      expectActivatedWith({ type: 'automatic-pix', status: 'pending' })
    })

    it('fails without changes while Asaas is unavailable for the authorization', async () => {
      const failure = new ServiceUnavailableError()
      givenOpenCheckout(pixAttempt(), pixPayment)
      billingProvider.findPaymentMethod.mockRejectedValue(failure)

      await expect(useCase.execute({ checkoutId: 'checkout-id' })).rejects.toBe(failure)

      expect(checkouts.replace).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
    })

    it('fails without changes when the authorization read breaks unexpectedly', async () => {
      const failure = new Error('connection reset')
      givenOpenCheckout(pixAttempt(), pixPayment)
      billingProvider.findPaymentMethod.mockRejectedValue(failure)

      await expect(useCase.execute({ checkoutId: 'checkout-id' })).rejects.toBe(failure)

      expect(checkouts.replace).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
    })

    it('does not read the authorization for a card activation', async () => {
      givenOpenCheckout(checkoutOf({ providerSubscriptionId: 'sub_1' }), pixPayment)

      await useCase.execute({ checkoutId: 'checkout-id' })

      expect(billingProvider.findPaymentMethod).not.toHaveBeenCalled()
    })

    it.each([
      ['unpaid', { status: 'pending' }, false],
      ['declined', { status: 'declined' }, false],
      ['under risk analysis', { status: 'under-risk-analysis' }, false],
      [
        'still under risk analysis at the final check',
        { status: 'under-risk-analysis' },
        true,
      ],
    ] as const)(
      'does not read the authorization when the payment is %s',
      async (_, payment, isFinalCheck) => {
        givenOpenCheckout(pixAttempt(), payment)

        await useCase.execute({ checkoutId: 'checkout-id', isFinalCheck })

        expect(billingProvider.findPaymentMethod).not.toHaveBeenCalled()
      },
    )
  })

  describe('an attempt that is not open', () => {
    it.each(['paid', 'declined', 'cancelled', 'expired'] as const)(
      'leaves a %s attempt unchanged',
      async (status) => {
        checkouts.findById.mockResolvedValue(checkoutOf({ status, settledAt: NOW }))

        await expect(
          useCase.execute({ checkoutId: 'checkout-id' }),
        ).resolves.toStrictEqual({ shouldRecheck: false })

        expect(subscriptions.findByEstablishmentId).not.toHaveBeenCalled()
        expect(billingProvider.findCheckoutPayment).not.toHaveBeenCalled()
        expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
        expect(checkouts.replace).not.toHaveBeenCalled()
        expect(subscriptions.replace).not.toHaveBeenCalled()
        expect(events.add).not.toHaveBeenCalled()
      },
    )

    it('leaves a missing attempt alone', async () => {
      checkouts.findById.mockResolvedValue(undefined)

      await useCase.execute({ checkoutId: 'checkout-id' })

      expect(billingProvider.findCheckoutPayment).not.toHaveBeenCalled()
      expect(checkouts.replace).not.toHaveBeenCalled()
    })

    it('does nothing when the attempt was settled between the read-back and the transaction', async () => {
      const open = checkoutOf({ providerCheckoutId: 'chk_1' })
      givenOpenCheckout(open, { status: 'pending' })
      checkouts.findById
        .mockResolvedValueOnce(open)
        .mockResolvedValueOnce({ ...open, status: 'paid' })

      await useCase.execute({ checkoutId: 'checkout-id' })

      expect(checkouts.findById).toHaveBeenCalledTimes(2)
      expect(checkouts.replace).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
    })

    it('does nothing when the attempt disappeared before the transaction', async () => {
      const open = checkoutOf({ providerCheckoutId: 'chk_1' })
      givenOpenCheckout(open, { status: 'pending' })
      checkouts.findById.mockResolvedValueOnce(open).mockResolvedValueOnce(undefined)

      await expect(useCase.execute({ checkoutId: 'checkout-id' })).resolves.toEqual({
        shouldRecheck: false,
      })

      expect(checkouts.findById).toHaveBeenCalledTimes(2)
      expect(checkouts.replace).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
    })

    it('fails when the attempt has no subscription', async () => {
      checkouts.findById.mockResolvedValue(checkoutOf())
      subscriptions.findByEstablishmentId.mockResolvedValue(undefined)

      const failure = await useCase
        .execute({ checkoutId: 'checkout-id' })
        .catch((error) => error)

      expect(failure).toBeInstanceOf(NotFoundError)
      expect(failure.message).toBe('Assinatura não encontrada.')
      expect(billingProvider.findCheckoutPayment).not.toHaveBeenCalled()
    })
  })

  describe('Asaas failures', () => {
    it('fails without changes while Asaas is unavailable', async () => {
      const failure = new ServiceUnavailableError()
      givenOpenCheckout(checkoutOf({ providerCheckoutId: 'chk_1' }), {
        status: 'pending',
      })
      billingProvider.findCheckoutPayment.mockRejectedValue(failure)

      await expect(useCase.execute({ checkoutId: 'checkout-id' })).rejects.toBe(failure)

      expect(billingProvider.cancelCheckout).not.toHaveBeenCalled()
      expect(checkouts.replace).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
    })

    it('fails without changes when Asaas refuses the read-back', async () => {
      const failure = new BadRequestError('O Asaas não aceitou esses dados.')
      givenOpenCheckout(checkoutOf({ providerCheckoutId: 'chk_1' }), {
        status: 'pending',
      })
      billingProvider.findCheckoutPayment.mockRejectedValue(failure)

      await expect(useCase.execute({ checkoutId: 'checkout-id' })).rejects.toBe(failure)

      expect(checkouts.replace).not.toHaveBeenCalled()
      expect(events.add).not.toHaveBeenCalled()
    })

    it('keeps the attempt open when the Asaas cancellation fails', async () => {
      const failure = new ServiceUnavailableError()
      givenOpenCheckout(checkoutOf({ providerCheckoutId: 'chk_1' }), {
        status: 'pending',
      })
      billingProvider.cancelCheckout.mockRejectedValue(failure)

      await expect(useCase.execute({ checkoutId: 'checkout-id' })).rejects.toBe(failure)

      expect(checkouts.replace).not.toHaveBeenCalled()
      expect(subscriptions.replace).not.toHaveBeenCalled()
    })

    it('calls Asaas outside any transaction', async () => {
      givenOpenCheckout(checkoutOf({ providerCheckoutId: 'chk_1' }), {
        status: 'pending',
      })

      await useCase.execute({ checkoutId: 'checkout-id' })

      expect(billingProvider.findCheckoutPayment).toHaveBeenCalledOnce()
      expect(billingProvider.cancelCheckout).toHaveBeenCalledOnce()
      expect(providerCallsInsideTransaction).toEqual([])
    })
  })
})
