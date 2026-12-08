import type { BillingCheckout } from '#billing/domain/entities/billing-checkout.ts'
import type { BillingCheckoutSettlementStrategy } from '#billing/domain/strategies/billing-checkout-settlement-strategy.ts'
import { BillingCheckoutStatus } from '#billing/domain/structures/billing-checkout-status.ts'
import { PaymentMethodType } from '#billing/domain/structures/payment-method-type.ts'
import type { BusinessRuleStrategy } from '#shared/domain/strategies/business-rule-strategy.ts'

type Input = {
  checkout: BillingCheckout
  settlement: ReturnType<BillingCheckoutSettlementStrategy['execute']>
}

export class AutomaticPixActivationStrategy
  implements BusinessRuleStrategy<Input, string | undefined>
{
  execute({ checkout, settlement }: Input): string | undefined {
    const { checkoutChanges } = settlement

    if (checkout.paymentMethod !== PaymentMethodType.AutomaticPix) return undefined
    if (checkoutChanges?.status !== BillingCheckoutStatus.Paid) return undefined

    return checkoutChanges.providerSubscriptionId
  }
}
