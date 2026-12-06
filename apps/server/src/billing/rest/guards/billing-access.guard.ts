import { CanActivate, Inject, Injectable, type ExecutionContext } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { BillingAccessLevel } from '@scoops/core/billing/domain/structures'
import type { SubscriptionsRepository } from '@scoops/core/billing/interfaces'
import { GetBillingAccessUseCase } from '@scoops/core/billing/use-cases'
import type { Account } from '@scoops/core/identity/domain/entities'
import { PaymentRequiredError } from '@scoops/core/shared/domain/errors'

import { BILLING_REPOSITORIES } from '@/billing/constants'
import { PUBLIC_ROUTE_METADATA } from '@/shared/rest/decorators/public-route'
import { REQUIRES_BILLING_ACCESS_METADATA } from '@/shared/rest/decorators/requires-billing-access'
import { DatetimeProvider } from '@/shared/provision/datetime/datetime-provider'

type AccountRequest = { account?: Account }

@Injectable()
export class BillingAccessGuard implements CanActivate {
  private readonly useCase: GetBillingAccessUseCase

  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(BILLING_REPOSITORIES.subscriptions)
    subscriptionsRepository: SubscriptionsRepository,
    @Inject(DatetimeProvider) datetimeProvider: DatetimeProvider,
  ) {
    this.useCase = new GetBillingAccessUseCase(subscriptionsRepository, datetimeProvider)
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.hasMetadata(context, PUBLIC_ROUTE_METADATA)) return true
    if (!this.hasMetadata(context, REQUIRES_BILLING_ACCESS_METADATA)) return true

    const { account } = context.switchToHttp().getRequest<AccountRequest>()
    if (!account) throw new PaymentRequiredError()

    const { level } = await this.useCase.execute({
      establishmentId: account.establishmentId,
    })
    if (level !== BillingAccessLevel.Full) throw new PaymentRequiredError()

    return true
  }

  private hasMetadata(context: ExecutionContext, metadataKey: symbol): boolean {
    return (
      this.reflector.getAllAndOverride<boolean>(metadataKey, [
        context.getHandler(),
        context.getClass(),
      ]) === true
    )
  }
}
