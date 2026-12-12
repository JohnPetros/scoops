import { Get, HttpStatus, Inject } from '@nestjs/common'
import { ApiResponse } from '@nestjs/swagger'
import type {
  BillingCheckoutsRepository,
  SubscriptionCancellationsRepository,
  SubscriptionsRepository,
} from '@scoops/core/billing/interfaces'
import { GetSubscriptionSummaryUseCase } from '@scoops/core/billing/use-cases'
import type { Account } from '@scoops/core/identity/domain/entities'
import { UserProfile } from '@scoops/core/identity/domain/structures'

import { BILLING_REPOSITORIES } from '@/billing/constants'
import { SubscriptionsController } from '@/billing/decorators'
import { SubscriptionSummaryResponseDto } from '@/billing/rest/dtos'
import { CurrentAccount, RequiredProfiles } from '@/identity/decorators'
import { ErrorResponseDto } from '@/shared/rest/dtos'
import { DatetimeProvider } from '@/shared/provision/datetime/datetime-provider'

@SubscriptionsController()
export class GetCurrentSubscriptionController {
  private readonly useCase: GetSubscriptionSummaryUseCase

  constructor(
    @Inject(BILLING_REPOSITORIES.subscriptions)
    subscriptionsRepository: SubscriptionsRepository,
    @Inject(BILLING_REPOSITORIES.checkouts)
    billingCheckoutsRepository: BillingCheckoutsRepository,
    @Inject(BILLING_REPOSITORIES.subscriptionCancellations)
    subscriptionCancellationsRepository: SubscriptionCancellationsRepository,
    @Inject(DatetimeProvider) datetimeProvider: DatetimeProvider,
  ) {
    this.useCase = new GetSubscriptionSummaryUseCase(
      subscriptionsRepository,
      billingCheckoutsRepository,
      subscriptionCancellationsRepository,
      datetimeProvider,
    )
  }

  @Get('current')
  @RequiredProfiles([UserProfile.Manager])
  @ApiResponse({
    status: HttpStatus.OK,
    description: "The subscription summary of the authenticated Manager's shop.",
    type: SubscriptionSummaryResponseDto,
  })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, type: ErrorResponseDto })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'The authenticated account is not a Manager.',
    type: ErrorResponseDto,
  })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, type: ErrorResponseDto })
  async handle(
    @CurrentAccount() account: Account,
  ): Promise<SubscriptionSummaryResponseDto> {
    const summary = await this.useCase.execute({
      establishmentId: account.establishmentId,
    })

    return SubscriptionSummaryResponseDto.from(summary)
  }
}
