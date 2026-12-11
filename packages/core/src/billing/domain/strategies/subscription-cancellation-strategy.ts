import type { Subscription } from '#billing/domain/entities/subscription.ts'
import { BillingAccessStrategy } from '#billing/domain/strategies/billing-access-strategy.ts'
import { SubscriptionStatus } from '#billing/domain/structures/subscription-status.ts'
import type { BusinessRuleStrategy } from '#shared/domain/strategies/business-rule-strategy.ts'

const ASAAS_CALENDAR = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

type Input = {
  subscription: Subscription | undefined
  now: Date
}

type Output = {
  canCancel: boolean
  accessEndsAt?: Date
}

export class SubscriptionCancellationStrategy
  implements BusinessRuleStrategy<Input, Output>
{
  private readonly billingAccess = new BillingAccessStrategy()

  execute({ subscription, now }: Input): Output {
    const dueDate = subscription?.currentPeriodEndsAt

    if (!dueDate) return { canCancel: false }

    return {
      canCancel:
        this.isRenewing(subscription, now) &&
        now.getTime() < this.getStartOfDay(dueDate).getTime(),
      accessEndsAt: this.getStartOfDay(dueDate, 1),
    }
  }

  private isRenewing(subscription: Subscription, now: Date): boolean {
    const { status } = this.billingAccess.execute({ subscription, now })

    return (
      status === SubscriptionStatus.Active && Boolean(subscription.providerSubscriptionId)
    )
  }

  private getStartOfDay(date: Date, daysAfter = 0): Date {
    const midnightAsUtc = Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + daysAfter,
    )
    const offset = this.getLocalTimeAsUtc(midnightAsUtc) - midnightAsUtc

    return new Date(midnightAsUtc - offset)
  }

  private getLocalTimeAsUtc(instant: number): number {
    const parts = ASAAS_CALENDAR.formatToParts(instant)
    const getValue = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((part) => part.type === type)?.value)

    return Date.UTC(
      getValue('year'),
      getValue('month') - 1,
      getValue('day'),
      getValue('hour'),
      getValue('minute'),
      getValue('second'),
    )
  }
}
