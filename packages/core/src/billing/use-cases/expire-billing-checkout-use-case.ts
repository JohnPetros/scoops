import type { BillingCheckout } from '#billing/domain/entities/billing-checkout.ts'
import type { Subscription } from '#billing/domain/entities/subscription.ts'
import { AutomaticPixActivationStrategy } from '#billing/domain/strategies/automatic-pix-activation-strategy.ts'
import { AutomaticPixAuthorizationStrategy } from '#billing/domain/strategies/automatic-pix-authorization-strategy.ts'
import { BillingCheckoutSettlementStrategy } from '#billing/domain/strategies/billing-checkout-settlement-strategy.ts'
import { BillingCheckoutStatus } from '#billing/domain/structures/billing-checkout-status.ts'
import type { BillingProviderPayment } from '#billing/domain/structures/billing-provider-payment.ts'
import type { BillingDatabase } from '#billing/interfaces/billing-database.ts'
import type { BillingProvider } from '#billing/interfaces/billing-provider.ts'
import { NotFoundError } from '#shared/domain/errors/index.ts'
import type { DatetimeProvider } from '#shared/interfaces/datetime-provider.ts'
import type { UseCase } from '#shared/interfaces/use-case.ts'

type Request = {
  checkoutId: string
  isFinalCheck?: boolean
}

type Response = {
  shouldRecheck: boolean
}

type Context = {
  checkout: BillingCheckout
  subscription: Subscription
}

type Settlement = ReturnType<BillingCheckoutSettlementStrategy['execute']>

type AuthorizationOutcome = Parameters<
  AutomaticPixAuthorizationStrategy['execute']
>[0]['outcome']

export class ExpireBillingCheckoutUseCase implements UseCase<Request, Response> {
  private readonly settlement = new BillingCheckoutSettlementStrategy()
  private readonly activation = new AutomaticPixActivationStrategy()
  private readonly authorization = new AutomaticPixAuthorizationStrategy()

  constructor(
    private readonly database: BillingDatabase,
    private readonly billingProvider: BillingProvider,
    private readonly datetimeProvider: DatetimeProvider,
  ) {}

  async execute({ checkoutId, isFinalCheck = false }: Request): Promise<Response> {
    const context = await this.loadContext(checkoutId)

    if (!context) return { shouldRecheck: false }

    const { checkout, subscription } = context
    const hasProviderIds = this.hasProviderIds(checkout)
    const found: BillingProviderPayment = hasProviderIds
      ? await this.billingProvider.findCheckoutPayment(checkout)
      : { status: 'pending' }
    const isUnderAnalysis = found.status === 'under-risk-analysis'
    const payment: BillingProviderPayment =
      isUnderAnalysis && isFinalCheck ? { status: 'pending' } : found
    const settlement = await this.withAuthorization(
      checkout,
      this.settlement.execute({
        checkout,
        subscription,
        payment,
        cause: 'deadline',
        now: this.datetimeProvider.now(),
      }),
    )

    if (hasProviderIds && settlement.shouldCancelAtProvider) {
      await this.billingProvider.cancelCheckout(checkout)
    }

    await this.applySettlement(checkout, settlement)

    return { shouldRecheck: isUnderAnalysis && !isFinalCheck }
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

  private hasProviderIds(checkout: BillingCheckout): boolean {
    return Boolean(
      checkout.providerCheckoutId ||
        checkout.providerSubscriptionId ||
        checkout.providerPaymentId,
    )
  }

  private loadContext(checkoutId: string): Promise<Context | undefined> {
    return this.database.run(
      async ({ billingCheckoutsRepository, subscriptionsRepository }) => {
        const checkout = await billingCheckoutsRepository.findById(checkoutId)

        if (checkout?.status !== BillingCheckoutStatus.Open) return undefined

        const subscription = await subscriptionsRepository.findByEstablishmentId(
          checkout.establishmentId,
        )

        if (!subscription) throw new NotFoundError('Assinatura não encontrada.')

        return { checkout, subscription }
      },
    )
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
