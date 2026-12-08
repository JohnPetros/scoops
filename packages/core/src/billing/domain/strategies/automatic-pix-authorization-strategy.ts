import type { BillingCheckoutSettlementStrategy } from '#billing/domain/strategies/billing-checkout-settlement-strategy.ts'
import type { PaymentMethodSnapshot } from '#billing/domain/structures/payment-method-snapshot.ts'
import { AppError, ServiceUnavailableError } from '#shared/domain/errors/index.ts'
import type { BusinessRuleStrategy } from '#shared/domain/strategies/business-rule-strategy.ts'

type Settlement = ReturnType<BillingCheckoutSettlementStrategy['execute']>

type Input = {
  settlement: Settlement
  outcome: {
    hasFailed: boolean
    authorization?: PaymentMethodSnapshot
    failure?: unknown
  }
}

type Output =
  | { shouldRetry: false; settlement: Settlement }
  | { shouldRetry: true; failure: unknown }

export class AutomaticPixAuthorizationStrategy
  implements BusinessRuleStrategy<Input, Output>
{
  execute({ settlement, outcome }: Input): Output {
    if (outcome.hasFailed) return this.settleFailure(settlement, outcome.failure)

    if (!outcome.authorization) return { shouldRetry: false, settlement }

    return {
      shouldRetry: false,
      settlement: {
        ...settlement,
        subscriptionChanges: {
          ...settlement.subscriptionChanges,
          paymentMethod: outcome.authorization,
        },
      },
    }
  }

  private settleFailure(settlement: Settlement, failure: unknown): Output {
    if (failure instanceof AppError && !(failure instanceof ServiceUnavailableError)) {
      return { shouldRetry: false, settlement }
    }

    return { shouldRetry: true, failure }
  }
}
