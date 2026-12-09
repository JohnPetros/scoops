import { Body, HttpStatus, Inject, Ip, Post } from '@nestjs/common'
import { ApiResponse } from '@nestjs/swagger'
import type { BillingDatabase, BillingProvider } from '@scoops/core/billing/interfaces'
import { StartBillingCheckoutUseCase } from '@scoops/core/billing/use-cases'
import type { Account } from '@scoops/core/identity/domain/entities'
import { UserProfile } from '@scoops/core/identity/domain/structures'
import { startBillingCheckoutSchema } from '@scoops/validation'

import { BILLING_PROVIDERS, BILLING_REPOSITORIES } from '@/billing/constants'
import { SubscriptionsController } from '@/billing/decorators'
import { BillingCheckoutResponseDto } from '@/billing/rest/dtos'
import { CurrentAccount, RequiredProfiles } from '@/identity/decorators'
import { DatetimeProvider } from '@/shared/provision/datetime/datetime-provider'
import { EnvProvider } from '@/shared/provision/env/env-provider'
import { ErrorResponseDto } from '@/shared/rest/dtos'
import { ZodValidationPipe } from '@/shared/rest/pipes'

type UseCaseRequest = Parameters<StartBillingCheckoutUseCase['execute']>[0]
type RequestBody = Pick<UseCaseRequest, 'paymentMethod' | 'termsAccepted'>

@SubscriptionsController()
export class StartBillingCheckoutController {
  private readonly useCase: StartBillingCheckoutUseCase
  private readonly returnUrls: UseCaseRequest['returnUrls']

  constructor(
    @Inject(BILLING_REPOSITORIES.database) database: BillingDatabase,
    @Inject(BILLING_PROVIDERS.billing) billingProvider: BillingProvider,
    @Inject(DatetimeProvider) datetimeProvider: DatetimeProvider,
    @Inject(EnvProvider) envProvider: EnvProvider,
  ) {
    this.useCase = new StartBillingCheckoutUseCase(
      database,
      billingProvider,
      datetimeProvider,
    )
    const subscriptionUrl = `${envProvider.get('SCOOPS_WEB_APP_URL')}/subscription`
    this.returnUrls = {
      success: `${subscriptionUrl}?checkout=success`,
      cancelled: `${subscriptionUrl}?checkout=cancelled`,
      expired: `${subscriptionUrl}?checkout=expired`,
    }
  }

  @Post('checkout')
  @RequiredProfiles([UserProfile.Manager])
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'The payment address of the open checkout attempt.',
    type: BillingCheckoutResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Asaas refused the billing data.',
    type: ErrorResponseDto,
  })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, type: ErrorResponseDto })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'The authenticated account is not a Manager.',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'The shop cannot start a subscription now, or another payment is being prepared or processed.',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The request is invalid or the legal terms were not accepted.',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: 'Asaas is unavailable and nothing was charged.',
    type: ErrorResponseDto,
  })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, type: ErrorResponseDto })
  async handle(
    @Body(new ZodValidationPipe(startBillingCheckoutSchema)) body: RequestBody,
    @CurrentAccount() account: Account,
    @Ip() ipAddress: string,
  ): Promise<BillingCheckoutResponseDto> {
    const checkout = await this.useCase.execute({
      ...body,
      establishmentId: account.establishmentId,
      userId: account.id,
      ipAddress,
      returnUrls: this.returnUrls,
    })

    return BillingCheckoutResponseDto.from(checkout)
  }
}
