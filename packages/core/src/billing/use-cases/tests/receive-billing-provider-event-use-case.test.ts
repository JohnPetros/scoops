import { beforeEach, describe, expect, it } from 'vitest'
import { mock, type MockProxy } from 'vitest-mock-extended'
import {
  BillingCheckoutFaker,
  SubscriptionFaker,
} from '#billing/domain/entities/fakers/index.ts'
import { BillingProviderEventReceivedEvent } from '#billing/domain/events/billing-provider-event-received-event.ts'
import type { BillingProviderEvent } from '#billing/domain/structures/billing-provider-event.ts'
import type { BillingCheckoutsRepository } from '#billing/interfaces/billing-checkouts-repository.ts'
import type {
  BillingDatabase,
  BillingDatabaseRepositories,
} from '#billing/interfaces/billing-database.ts'
import type { BillingProviderEventsRepository } from '#billing/interfaces/billing-provider-events-repository.ts'
import type { BillingProvider } from '#billing/interfaces/billing-provider.ts'
import type { SubscriptionsRepository } from '#billing/interfaces/subscriptions-repository.ts'
import { ReceiveBillingProviderEventUseCase } from '#billing/use-cases/receive-billing-provider-event-use-case.ts'
import type { EventsRepository } from '#shared/interfaces/events-repository.ts'

const payload = { id: 'evt_1', event: 'PAYMENT_CONFIRMED' }
const event: BillingProviderEvent = {
  providerEventId: 'evt_1',
  type: 'payment-confirmed',
  providerEventType: 'PAYMENT_CONFIRMED',
  occurredAt: new Date('2026-06-05T13:00:00.000Z'),
}

describe('Receive Billing Provider Event Use Case', () => {
  let database: MockProxy<BillingDatabase>
  let checkouts: MockProxy<BillingCheckoutsRepository>
  let subscriptions: MockProxy<SubscriptionsRepository>
  let providerEvents: MockProxy<BillingProviderEventsRepository>
  let events: MockProxy<Pick<EventsRepository, 'add'>>
  let billingProvider: MockProxy<BillingProvider>
  let useCase: ReceiveBillingProviderEventUseCase

  beforeEach(() => {
    database = mock<BillingDatabase>()
    checkouts = mock<BillingCheckoutsRepository>()
    subscriptions = mock<SubscriptionsRepository>()
    providerEvents = mock<BillingProviderEventsRepository>()
    events = mock<Pick<EventsRepository, 'add'>>()
    billingProvider = mock<BillingProvider>()
    const repositories = mock<BillingDatabaseRepositories>({
      billingCheckoutsRepository: checkouts,
      subscriptionsRepository: subscriptions,
      billingProviderEventsRepository: providerEvents,
      eventsRepository: events,
    })
    database.run.mockImplementation((operation) => operation(repositories))
    billingProvider.parseEvent.mockReturnValue(event)
    checkouts.findById.mockResolvedValue(undefined)
    checkouts.findByProviderCheckoutId.mockResolvedValue(undefined)
    checkouts.findByProviderSubscriptionId.mockResolvedValue(undefined)
    subscriptions.findByProviderSubscriptionId.mockResolvedValue(undefined)
    subscriptions.findByProviderCustomerId.mockResolvedValue(undefined)
    providerEvents.add.mockResolvedValue(true)
    useCase = new ReceiveBillingProviderEventUseCase(database, billingProvider)
  })

  it('stores nothing for an event type outside the list', async () => {
    billingProvider.parseEvent.mockReturnValue(undefined)

    await useCase.execute({ payload })

    expect(billingProvider.parseEvent).toHaveBeenCalledExactlyOnceWith(payload)
    expect(database.run).not.toHaveBeenCalled()
    expect(providerEvents.add).not.toHaveBeenCalled()
    expect(events.add).not.toHaveBeenCalled()
  })

  it('stores the event with the shop of the attempt named by its reference and starts the apply job', async () => {
    const checkout = BillingCheckoutFaker.fake({ id: 'checkout-id' })
    billingProvider.parseEvent.mockReturnValue({
      ...event,
      checkoutReference: 'checkout-id',
      providerPaymentId: 'pay_1',
      providerSubscriptionId: 'sub_1',
    })
    checkouts.findById.mockResolvedValue(checkout)

    await useCase.execute({ payload })

    expect(checkouts.findById).toHaveBeenCalledExactlyOnceWith('checkout-id')
    expect(checkouts.findByProviderCheckoutId).not.toHaveBeenCalled()
    expect(checkouts.findByProviderSubscriptionId).not.toHaveBeenCalled()
    expect(subscriptions.findByProviderSubscriptionId).not.toHaveBeenCalled()
    expect(providerEvents.add).toHaveBeenCalledExactlyOnceWith({
      ...event,
      checkoutReference: 'checkout-id',
      providerPaymentId: 'pay_1',
      providerSubscriptionId: 'sub_1',
      establishmentId: checkout.establishmentId,
    })
    expect(events.add).toHaveBeenCalledExactlyOnceWith(
      new BillingProviderEventReceivedEvent({
        establishmentId: checkout.establishmentId,
        providerEventId: 'evt_1',
        type: 'payment-confirmed',
        checkoutId: 'checkout-id',
        providerSubscriptionId: 'sub_1',
      }),
    )
    expect(database.run).toHaveBeenCalledOnce()
  })

  it('resolves the attempt by the Asaas checkout id when the reference finds none', async () => {
    const checkout = BillingCheckoutFaker.fake()
    billingProvider.parseEvent.mockReturnValue({
      ...event,
      checkoutReference: 'unknown-reference',
      providerCheckoutId: 'chk_1',
      providerSubscriptionId: 'sub_1',
    })
    checkouts.findByProviderCheckoutId.mockResolvedValue(checkout)

    await useCase.execute({ payload })

    expect(checkouts.findById).toHaveBeenCalledExactlyOnceWith('unknown-reference')
    expect(checkouts.findByProviderCheckoutId).toHaveBeenCalledExactlyOnceWith('chk_1')
    expect(checkouts.findByProviderSubscriptionId).not.toHaveBeenCalled()
    expect(events.add).toHaveBeenCalledExactlyOnceWith(
      new BillingProviderEventReceivedEvent({
        establishmentId: checkout.establishmentId,
        providerEventId: 'evt_1',
        type: 'payment-confirmed',
        checkoutId: checkout.id,
        providerSubscriptionId: 'sub_1',
      }),
    )
  })

  it('resolves the attempt by the Asaas subscription id when the checkout id finds none', async () => {
    const checkout = BillingCheckoutFaker.fake()
    billingProvider.parseEvent.mockReturnValue({
      ...event,
      providerCheckoutId: 'chk_1',
      providerSubscriptionId: 'sub_1',
    })
    checkouts.findByProviderSubscriptionId.mockResolvedValue(checkout)

    await useCase.execute({ payload })

    expect(checkouts.findByProviderCheckoutId).toHaveBeenCalledExactlyOnceWith('chk_1')
    expect(checkouts.findByProviderSubscriptionId).toHaveBeenCalledExactlyOnceWith(
      'sub_1',
    )
    expect(subscriptions.findByProviderSubscriptionId).not.toHaveBeenCalled()
    expect(events.add).toHaveBeenCalledExactlyOnceWith(
      new BillingProviderEventReceivedEvent({
        establishmentId: checkout.establishmentId,
        providerEventId: 'evt_1',
        type: 'payment-confirmed',
        checkoutId: checkout.id,
        providerSubscriptionId: 'sub_1',
      }),
    )
  })

  it('resolves the shop by the Asaas subscription id when no attempt matches', async () => {
    const subscription = SubscriptionFaker.fake()
    billingProvider.parseEvent.mockReturnValue({
      ...event,
      providerSubscriptionId: 'sub_1',
      providerCustomerId: 'cus_1',
    })
    subscriptions.findByProviderSubscriptionId.mockResolvedValue(subscription)

    await useCase.execute({ payload })

    expect(subscriptions.findByProviderSubscriptionId).toHaveBeenCalledExactlyOnceWith(
      'sub_1',
    )
    expect(subscriptions.findByProviderCustomerId).not.toHaveBeenCalled()
    expect(providerEvents.add).toHaveBeenCalledExactlyOnceWith({
      ...event,
      providerSubscriptionId: 'sub_1',
      providerCustomerId: 'cus_1',
      establishmentId: subscription.establishmentId,
    })
    expect(events.add).toHaveBeenCalledExactlyOnceWith(
      new BillingProviderEventReceivedEvent({
        establishmentId: subscription.establishmentId,
        providerEventId: 'evt_1',
        type: 'payment-confirmed',
        checkoutId: undefined,
        providerSubscriptionId: 'sub_1',
      }),
    )
  })

  it('resolves the shop by the Asaas customer id as the last resort', async () => {
    const subscription = SubscriptionFaker.fake()
    billingProvider.parseEvent.mockReturnValue({
      ...event,
      providerSubscriptionId: 'sub_1',
      providerCustomerId: 'cus_1',
    })
    subscriptions.findByProviderCustomerId.mockResolvedValue(subscription)

    await useCase.execute({ payload })

    expect(subscriptions.findByProviderSubscriptionId).toHaveBeenCalledExactlyOnceWith(
      'sub_1',
    )
    expect(subscriptions.findByProviderCustomerId).toHaveBeenCalledExactlyOnceWith(
      'cus_1',
    )
    expect(events.add).toHaveBeenCalledExactlyOnceWith(
      new BillingProviderEventReceivedEvent({
        establishmentId: subscription.establishmentId,
        providerEventId: 'evt_1',
        type: 'payment-confirmed',
        checkoutId: undefined,
        providerSubscriptionId: 'sub_1',
      }),
    )
  })

  it('looks nothing up for identifiers the event does not carry', async () => {
    await useCase.execute({ payload })

    expect(checkouts.findById).not.toHaveBeenCalled()
    expect(checkouts.findByProviderCheckoutId).not.toHaveBeenCalled()
    expect(checkouts.findByProviderSubscriptionId).not.toHaveBeenCalled()
    expect(subscriptions.findByProviderSubscriptionId).not.toHaveBeenCalled()
    expect(subscriptions.findByProviderCustomerId).not.toHaveBeenCalled()
  })

  it('stores an event that resolves to no shop without starting the apply job', async () => {
    billingProvider.parseEvent.mockReturnValue({
      ...event,
      checkoutReference: 'unknown-reference',
      providerCheckoutId: 'chk_1',
      providerSubscriptionId: 'sub_1',
      providerCustomerId: 'cus_1',
    })

    await useCase.execute({ payload })

    expect(providerEvents.add).toHaveBeenCalledExactlyOnceWith({
      ...event,
      checkoutReference: 'unknown-reference',
      providerCheckoutId: 'chk_1',
      providerSubscriptionId: 'sub_1',
      providerCustomerId: 'cus_1',
      establishmentId: undefined,
    })
    expect(events.add).not.toHaveBeenCalled()
  })

  it('starts nothing for an event id that was already stored', async () => {
    billingProvider.parseEvent.mockReturnValue({
      ...event,
      checkoutReference: 'checkout-id',
    })
    checkouts.findById.mockResolvedValue(BillingCheckoutFaker.fake())
    providerEvents.add.mockResolvedValue(false)

    await useCase.execute({ payload })

    expect(providerEvents.add).toHaveBeenCalledOnce()
    expect(events.add).not.toHaveBeenCalled()
  })
})
