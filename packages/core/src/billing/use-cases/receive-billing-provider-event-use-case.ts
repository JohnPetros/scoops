import type { BillingCheckout } from '#billing/domain/entities/billing-checkout.ts'
import type { Subscription } from '#billing/domain/entities/subscription.ts'
import { BillingProviderEventReceivedEvent } from '#billing/domain/events/billing-provider-event-received-event.ts'
import type { BillingProviderEvent } from '#billing/domain/structures/billing-provider-event.ts'
import type {
  BillingDatabase,
  BillingDatabaseRepositories,
} from '#billing/interfaces/billing-database.ts'
import type { BillingProvider } from '#billing/interfaces/billing-provider.ts'
import type { UseCase } from '#shared/interfaces/use-case.ts'

type Request = {
  payload: unknown
}

type Resolution = {
  establishmentId?: string
  checkoutId?: BillingCheckout['id']
}

export class ReceiveBillingProviderEventUseCase implements UseCase<Request, void> {
  constructor(
    private readonly database: BillingDatabase,
    private readonly billingProvider: BillingProvider,
  ) {}

  async execute({ payload }: Request): Promise<void> {
    const event = this.billingProvider.parseEvent(payload)

    if (!event) return

    await this.database.run(async (repositories) => {
      const { establishmentId, checkoutId } = await this.resolve(repositories, event)
      const isNew = await repositories.billingProviderEventsRepository.add({
        ...event,
        establishmentId,
      })

      if (!establishmentId || !isNew) return

      await repositories.eventsRepository.add(
        new BillingProviderEventReceivedEvent({
          establishmentId,
          providerEventId: event.providerEventId,
          type: event.type,
          checkoutId,
          providerSubscriptionId: event.providerSubscriptionId,
        }),
      )
    })
  }

  private async resolve(
    repositories: BillingDatabaseRepositories,
    event: BillingProviderEvent,
  ): Promise<Resolution> {
    const checkout = await this.findCheckout(repositories, event)

    if (checkout)
      return { establishmentId: checkout.establishmentId, checkoutId: checkout.id }

    const subscription = await this.findSubscription(repositories, event)

    return { establishmentId: subscription?.establishmentId }
  }

  private async findCheckout(
    { billingCheckoutsRepository }: BillingDatabaseRepositories,
    event: BillingProviderEvent,
  ): Promise<BillingCheckout | undefined> {
    const byReference = event.checkoutReference
      ? await billingCheckoutsRepository.findById(event.checkoutReference)
      : undefined
    if (byReference) return byReference

    const byCheckoutId = event.providerCheckoutId
      ? await billingCheckoutsRepository.findByProviderCheckoutId(
          event.providerCheckoutId,
        )
      : undefined
    if (byCheckoutId) return byCheckoutId

    return event.providerSubscriptionId
      ? billingCheckoutsRepository.findByProviderSubscriptionId(
          event.providerSubscriptionId,
        )
      : undefined
  }

  private async findSubscription(
    { subscriptionsRepository }: BillingDatabaseRepositories,
    event: BillingProviderEvent,
  ): Promise<Subscription | undefined> {
    const bySubscriptionId = event.providerSubscriptionId
      ? await subscriptionsRepository.findByProviderSubscriptionId(
          event.providerSubscriptionId,
        )
      : undefined
    if (bySubscriptionId) return bySubscriptionId

    return event.providerCustomerId
      ? subscriptionsRepository.findByProviderCustomerId(event.providerCustomerId)
      : undefined
  }
}
