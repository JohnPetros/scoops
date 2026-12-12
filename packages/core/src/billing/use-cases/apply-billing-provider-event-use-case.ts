import type { BillingCheckout } from '#billing/domain/entities/billing-checkout.ts'
import type { Subscription } from '#billing/domain/entities/subscription.ts'
import type { BillingProviderEventReceivedEvent } from '#billing/domain/events/billing-provider-event-received-event.ts'
import { AutomaticPixActivationStrategy } from '#billing/domain/strategies/automatic-pix-activation-strategy.ts'
import { AutomaticPixAuthorizationStrategy } from '#billing/domain/strategies/automatic-pix-authorization-strategy.ts'
import { BillingAccessStrategy } from '#billing/domain/strategies/billing-access-strategy.ts'
import { BillingCheckoutSettlementStrategy } from '#billing/domain/strategies/billing-checkout-settlement-strategy.ts'
import { BillingCheckoutStatus } from '#billing/domain/structures/billing-checkout-status.ts'
import { BillingProviderEventType } from '#billing/domain/structures/billing-provider-event-type.ts'
import { PaymentMethodType } from '#billing/domain/structures/payment-method-type.ts'
import { SubscriptionStatus } from '#billing/domain/structures/subscription-status.ts'
import type { BillingDatabase } from '#billing/interfaces/billing-database.ts'
import type { BillingProvider } from '#billing/interfaces/billing-provider.ts'
import { NotFoundError } from '#shared/domain/errors/index.ts'
import type { DatetimeProvider } from '#shared/interfaces/datetime-provider.ts'
import type { UseCase } from '#shared/interfaces/use-case.ts'

type Request = BillingProviderEventReceivedEvent['payload']

type Context = {
  checkout: BillingCheckout
  subscription: Subscription
}

type Settlement = ReturnType<BillingCheckoutSettlementStrategy['execute']>

type AuthorizationOutcome = Parameters<
  AutomaticPixAuthorizationStrategy['execute']
>[0]['outcome']

export class ApplyBillingProviderEventUseCase implements UseCase<Request, void> {
  private readonly settlement = new BillingCheckoutSettlementStrategy()
  private readonly activation = new AutomaticPixActivationStrategy()
  private readonly authorization = new AutomaticPixAuthorizationStrategy()
  private readonly billingAccess = new BillingAccessStrategy()

  constructor(
    private readonly database: BillingDatabase,
    private readonly billingProvider: BillingProvider,
    private readonly datetimeProvider: DatetimeProvider,
  ) {}

  async execute(request: Request): Promise<void> {
    if (request.type === BillingProviderEventType.PixAuthorizationChanged) {
      return this.applyPixAuthorization(request)
    }

    const context = await this.loadContext(request)

    if (!context) return

    const { checkout, subscription } = context
    const payment = await this.billingProvider.findCheckoutPayment(checkout)
    const settlement = await this.withAuthorization(
      checkout,
      this.settlement.execute({
        checkout,
        subscription,
        payment,
        cause: this.getCause(request),
        closedAs: this.getClosedAs(request),
        now: this.datetimeProvider.now(),
      }),
    )

    if (settlement.shouldCancelAtProvider) {
      await this.billingProvider.cancelCheckout(checkout)
    }

    await this.applySettlement(checkout, settlement)
  }

  private async withAuthorization(
    checkout: BillingCheckout,
    settlement: Settlement,
  ): Promise<Settlement> {
    const providerSubscriptionId = this.activation.execute({ checkout, settlement })

    if (!providerSubscriptionId) return settlement

    const result = this.authorization.execute({
      settlement,
      outcome: await this.readAuthorization(providerSubscriptionId),
    })

    if (result.shouldRetry) throw result.failure

    return result.settlement
  }

  private async readAuthorization(
    providerSubscriptionId: string,
  ): Promise<AuthorizationOutcome> {
    try {
      return {
        hasFailed: false,
        authorization:
          await this.billingProvider.findPaymentMethod(providerSubscriptionId),
      }
    } catch (failure) {
      return { hasFailed: true, failure }
    }
  }

  private async applyPixAuthorization(request: Request): Promise<void> {
    const { establishmentId, providerSubscriptionId } = request

    if (!providerSubscriptionId) return

    const subscription = await this.database.run(({ subscriptionsRepository }) =>
      subscriptionsRepository.findByEstablishmentId(establishmentId),
    )

    if (!this.followsPixAuthorization(subscription, providerSubscriptionId)) return

    const paymentMethod =
      await this.billingProvider.findPaymentMethod(providerSubscriptionId)

    if (!paymentMethod) return

    await this.database.run(({ subscriptionsRepository }) =>
      subscriptionsRepository.replace(establishmentId, { paymentMethod }),
    )
  }

  private followsPixAuthorization(
    subscription: Subscription | undefined,
    providerSubscriptionId: string,
  ): boolean {
    if (
      subscription?.paymentMethod?.type !== PaymentMethodType.AutomaticPix ||
      subscription.providerSubscriptionId !== providerSubscriptionId
    ) {
      return false
    }

    const { status } = this.billingAccess.execute({
      subscription,
      now: this.datetimeProvider.now(),
    })

    return (
      status === SubscriptionStatus.Active ||
      status === SubscriptionStatus.CancellationScheduled
    )
  }

  private loadContext({
    establishmentId,
    checkoutId,
  }: Request): Promise<Context | undefined> {
    return this.database.run(
      async ({ billingCheckoutsRepository, subscriptionsRepository }) => {
        const checkout = checkoutId
          ? await billingCheckoutsRepository.findById(checkoutId)
          : await billingCheckoutsRepository.findOpenByEstablishmentId(establishmentId)

        if (checkout?.status !== BillingCheckoutStatus.Open) return undefined

        const subscription = await subscriptionsRepository.findByEstablishmentId(
          checkout.establishmentId,
        )

        if (!subscription) throw new NotFoundError('Assinatura não encontrada.')

        return { checkout, subscription }
      },
    )
  }

  private getCause({ type }: Request): 'event' | 'checkout-closed' {
    return this.getClosedAs({ type }) ? 'checkout-closed' : 'event'
  }

  private getClosedAs({
    type,
  }: Pick<Request, 'type'>):
    | typeof BillingCheckoutStatus.Cancelled
    | typeof BillingCheckoutStatus.Expired
    | undefined {
    if (type === BillingProviderEventType.CheckoutCancelled) {
      return BillingCheckoutStatus.Cancelled
    }

    if (type === BillingProviderEventType.CheckoutExpired) {
      return BillingCheckoutStatus.Expired
    }

    return undefined
  }

  private applySettlement(
    checkout: BillingCheckout,
    { checkoutChanges, subscriptionChanges, event }: Settlement,
  ): Promise<void> {
    return this.database.run(
      async ({
        billingCheckoutsRepository,
        subscriptionsRepository,
        eventsRepository,
      }) => {
        const current = await billingCheckoutsRepository.findById(checkout.id)

        if (current?.status !== BillingCheckoutStatus.Open) return

        if (checkoutChanges) {
          await billingCheckoutsRepository.replace(checkout.id, checkoutChanges)
        }

        if (subscriptionChanges) {
          await subscriptionsRepository.replace(
            checkout.establishmentId,
            subscriptionChanges,
          )
        }

        if (event) await eventsRepository.add(event)
      },
    )
  }
}
