import { Body, HttpCode, HttpStatus, Inject, Post } from '@nestjs/common'
import { ApiResponse } from '@nestjs/swagger'
import type {
  BillingDatabase,
  BillingProvider,
  SubscriptionChangeLock,
} from '@scoops/core/billing/interfaces'
import { CancelSubscriptionUseCase } from '@scoops/core/billing/use-cases'
import type { Account } from '@scoops/core/identity/domain/entities'
import { UserProfile } from '@scoops/core/identity/domain/structures'
import { cancelSubscriptionSchema } from '@scoops/validation'

import { BILLING_PROVIDERS, BILLING_REPOSITORIES } from '@/billing/constants'
import { SubscriptionsController } from '@/billing/decorators'
import { SubscriptionSummaryResponseDto } from '@/billing/rest/dtos'
import { CurrentAccount, RequiredProfiles } from '@/identity/decorators'
import { DatetimeProvider } from '@/shared/provision/datetime/datetime-provider'
import { ErrorResponseDto } from '@/shared/rest/dtos'
import { ZodValidationPipe } from '@/shared/rest/pipes'

type RequestBody = Pick<Parameters<CancelSubscriptionUseCase['execute']>[0], 'reason'>

@SubscriptionsController()
export class CancelSubscriptionController {
  private readonly useCase: CancelSubscriptionUseCase

  constructor(
    @Inject(BILLING_REPOSITORIES.database) database: BillingDatabase,
    @Inject(BILLING_PROVIDERS.billing) billingProvider: BillingProvider,
    @Inject(DatetimeProvider) datetimeProvider: DatetimeProvider,
    @Inject(BILLING_REPOSITORIES.subscriptionChangeLock)
    subscriptionChangeLock: SubscriptionChangeLock,
  ) {
    this.useCase = new CancelSubscriptionUseCase(
      database,
      billingProvider,
      datetimeProvider,
      subscriptionChangeLock,
    )
  }

  @Post('cancellation')
  @HttpCode(HttpStatus.OK)
  @RequiredProfiles([UserProfile.Manager])
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The summary of the subscription with its renewal cancelled.',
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
      'The subscription cannot be cancelled now, or another change of it is still running.',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The cancellation reason is unknown.',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: 'Asaas is unavailable and nothing was changed.',
    type: ErrorResponseDto,
  })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, type: ErrorResponseDto })
  async handle(
    @Body(new ZodValidationPipe(cancelSubscriptionSchema)) body: RequestBody,
    @CurrentAccount() account: Account,
  ): Promise<SubscriptionSummaryResponseDto> {
    const summary = await this.useCase.execute({
      ...body,
      establishmentId: account.establishmentId,
      userId: account.id,
      userName: account.name,
    })

    return SubscriptionSummaryResponseDto.from(summary)
  }
}
