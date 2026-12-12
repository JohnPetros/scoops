import { Delete, HttpStatus, Inject } from '@nestjs/common'
import { ApiResponse } from '@nestjs/swagger'
import type {
  BillingDatabase,
  BillingProvider,
  SubscriptionChangeLock,
} from '@scoops/core/billing/interfaces'
import { ResumeSubscriptionUseCase } from '@scoops/core/billing/use-cases'
import type { Account } from '@scoops/core/identity/domain/entities'
import { UserProfile } from '@scoops/core/identity/domain/structures'

import { BILLING_PROVIDERS, BILLING_REPOSITORIES } from '@/billing/constants'
import { SubscriptionsController } from '@/billing/decorators'
import { SubscriptionSummaryResponseDto } from '@/billing/rest/dtos'
import { CurrentAccount, RequiredProfiles } from '@/identity/decorators'
import { DatetimeProvider } from '@/shared/provision/datetime/datetime-provider'
import { ErrorResponseDto } from '@/shared/rest/dtos'

@SubscriptionsController()
export class ResumeSubscriptionController {
  private readonly useCase: ResumeSubscriptionUseCase

  constructor(
    @Inject(BILLING_REPOSITORIES.database) database: BillingDatabase,
    @Inject(BILLING_PROVIDERS.billing) billingProvider: BillingProvider,
    @Inject(DatetimeProvider) datetimeProvider: DatetimeProvider,
    @Inject(BILLING_REPOSITORIES.subscriptionChangeLock)
    subscriptionChangeLock: SubscriptionChangeLock,
  ) {
    this.useCase = new ResumeSubscriptionUseCase(
      database,
      billingProvider,
      datetimeProvider,
      subscriptionChangeLock,
    )
  }

  @Delete('cancellation')
  @RequiredProfiles([UserProfile.Manager])
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The summary of the subscription that keeps renewing.',
    type: SubscriptionSummaryResponseDto,
  })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, type: ErrorResponseDto })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'The authenticated account is not a Manager.',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'The shop has no subscription.',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'The subscription cannot be kept now, or another change of it is still running.',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: 'Asaas is unavailable and the cancellation stays scheduled.',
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
