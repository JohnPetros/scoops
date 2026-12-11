import type {
  BillingCheckout,
  BillingCheckoutUpdate,
} from '#billing/domain/entities/billing-checkout.ts'
import type {
  Subscription,
  SubscriptionUpdate,
} from '#billing/domain/entities/subscription.ts'
import { SubscriptionActivatedEvent } from '#billing/domain/events/subscription-activated-event.ts'
import { SubscriptionReactivatedEvent } from '#billing/domain/events/subscription-reactivated-event.ts'
import { BillingAccessLevel } from '#billing/domain/structures/billing-access-level.ts'
import { BillingCheckoutStatus } from '#billing/domain/structures/billing-checkout-status.ts'
import type { BillingProviderPayment } from '#billing/domain/structures/billing-provider-payment.ts'
import type { PaymentMethodSnapshot } from '#billing/domain/structures/payment-method-snapshot.ts'
import { PaymentMethodStatus } from '#billing/domain/structures/payment-method-status.ts'
import { PaymentMethodType } from '#billing/domain/structures/payment-method-type.ts'
import { SubscriptionStatus } from '#billing/domain/structures/subscription-status.ts'
import { BillingAccessStrategy } from '#billing/domain/strategies/billing-access-strategy.ts'
import type { Event } from '#shared/domain/events/event.ts'
import type { BusinessRuleStrategy } from '#shared/domain/strategies/business-rule-strategy.ts'

type Input = {
  checkout: BillingCheckout
  subscription: Subscription
  payment: BillingProviderPayment
  cause: 'event' | 'checkout-closed' | 'deadline'
  closedAs?: typeof BillingCheckoutStatus.Cancelled | typeof BillingCheckoutStatus.Expired
  now: Date
}

type Output = {
  checkoutChanges?: BillingCheckoutUpdate
  subscriptionChanges?: SubscriptionUpdate
  event?: Event
  shouldCancelAtProvider: boolean
}

export class BillingCheckoutSettlementStrategy
  implements BusinessRuleStrategy<Input, Output>
{
  private readonly billingAccess = new BillingAccessStrategy()

  execute(input: Input): Output {
    switch (input.payment.status) {
      case 'confirmed':
        return this.settleConfirmed(input)
      case 'under-risk-analysis':
        return this.settleUnderRiskAnalysis(input)
      case 'declined':
        return this.settleDeclined(input)
      default:
        return this.settlePending(input)
    }
  }

  private settleConfirmed({ checkout, subscription, payment, now }: Input): Output {
    const providerIds = this.getProviderIds(checkout, payment)

    return {
      checkoutChanges: {
        status: BillingCheckoutStatus.Paid,
        settledAt: now,
        ...providerIds,
      },
      subscriptionChanges: {
        status: SubscriptionStatus.Active,
        cancellationScheduledAt: null,
        currentPeriodStartedAt: payment.confirmedAt ?? now,
        paymentMethod: payment.paymentMethod ?? this.getDefaultPaymentMethod(checkout),
        ...(payment.nextDueDate ? { currentPeriodEndsAt: payment.nextDueDate } : {}),
        ...(providerIds.providerSubscriptionId
          ? { providerSubscriptionId: providerIds.providerSubscriptionId }
          : {}),
      },
      event: this.createActivationEvent(subscription, now, payment.nextDueDate),
      shouldCancelAtProvider: false,
    }
  }

  private settleUnderRiskAnalysis({ checkout, payment }: Input): Output {
    return {
      checkoutChanges: this.getProviderIds(checkout, payment),
      subscriptionChanges: { status: SubscriptionStatus.InitialPaymentPending },
      shouldCancelAtProvider: false,
    }
  }

  private settleDeclined({ checkout, now }: Input): Output {
    return {
      checkoutChanges: { status: BillingCheckoutStatus.Declined, settledAt: now },
      subscriptionChanges: { status: checkout.previousSubscriptionStatus },
      shouldCancelAtProvider: checkout.paymentMethod === PaymentMethodType.AutomaticPix,
    }
  }

  private settlePending({ checkout, subscription, cause, closedAs, now }: Input): Output {
    if (cause === 'checkout-closed') {
      return {
        checkoutChanges: {
          status: closedAs ?? BillingCheckoutStatus.Cancelled,
          settledAt: now,
        },
        subscriptionChanges: this.restoreSubscription(checkout, subscription),
        shouldCancelAtProvider: false,
      }
    }

    if (cause === 'deadline') {
      return {
        checkoutChanges: { status: BillingCheckoutStatus.Expired, settledAt: now },
        subscriptionChanges: this.restoreSubscription(checkout, subscription),
        shouldCancelAtProvider: true,
      }
    }

    return { shouldCancelAtProvider: false }
  }

  private getProviderIds(
    checkout: BillingCheckout,
    payment: BillingProviderPayment,
  ): Pick<BillingCheckoutUpdate, 'providerPaymentId' | 'providerSubscriptionId'> {
    const providerPaymentId = payment.providerPaymentId ?? checkout.providerPaymentId
    const providerSubscriptionId =
      payment.providerSubscriptionId ?? checkout.providerSubscriptionId

    return {
      ...(providerPaymentId ? { providerPaymentId } : {}),
      ...(providerSubscriptionId ? { providerSubscriptionId } : {}),
    }
  }

  private restoreSubscription(
    checkout: BillingCheckout,
    subscription: Subscription,
  ): SubscriptionUpdate | undefined {
    if (subscription.status !== SubscriptionStatus.InitialPaymentPending) return undefined

    return { status: checkout.previousSubscriptionStatus }
  }

  private createActivationEvent(
    subscription: Subscription,
    now: Date,
    currentPeriodEndsAt: Date | undefined,
  ): Event {
    const { level } = this.billingAccess.execute({ subscription, now })

    if (level !== BillingAccessLevel.Full) {
      return new SubscriptionReactivatedEvent({
        subscriptionId: subscription.id,
        establishmentId: subscription.establishmentId,
        status: SubscriptionStatus.Active,
      })
    }

    return new SubscriptionActivatedEvent({
      subscriptionId: subscription.id,
      establishmentId: subscription.establishmentId,
      currentPeriodEndsAt,
    })
  }

  private getDefaultPaymentMethod(checkout: BillingCheckout): PaymentMethodSnapshot {
    return {
      type: checkout.paymentMethod,
      status:
        checkout.paymentMethod === PaymentMethodType.AutomaticPix
          ? PaymentMethodStatus.Pending
          : PaymentMethodStatus.Active,
    }
  }
}
