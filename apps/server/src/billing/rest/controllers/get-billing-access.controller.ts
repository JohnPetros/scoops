import { Get, HttpStatus, Inject } from '@nestjs/common'
import { ApiResponse } from '@nestjs/swagger'
import type { SubscriptionsRepository } from '@scoops/core/billing/interfaces'
import { GetBillingAccessUseCase } from '@scoops/core/billing/use-cases'
import type { Account } from '@scoops/core/identity/domain/entities'

import { BILLING_REPOSITORIES } from '@/billing/constants'
import { SubscriptionsController } from '@/billing/decorators'
import { BillingAccessResponseDto } from '@/billing/rest/dtos'
import { CurrentAccount } from '@/identity/decorators'
import { ErrorResponseDto } from '@/shared/rest/dtos'
import { DatetimeProvider } from '@/shared/provision/datetime/datetime-provider'

@SubscriptionsController()
export class GetBillingAccessController {
  private readonly useCase: GetBillingAccessUseCase

  constructor(
    @Inject(BILLING_REPOSITORIES.subscriptions)
    subscriptionsRepository: SubscriptionsRepository,
    @Inject(DatetimeProvider) datetimeProvider: DatetimeProvider,
  ) {
    this.useCase = new GetBillingAccessUseCase(subscriptionsRepository, datetimeProvider)
  }

  @Get('access')
  @ApiResponse({
    status: HttpStatus.OK,
    description: "The access level and status of the authenticated account's shop.",
    type: BillingAccessResponseDto,
  })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, type: ErrorResponseDto })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, type: ErrorResponseDto })
  async handle(@CurrentAccount() account: Account): Promise<BillingAccessResponseDto> {
    const access = await this.useCase.execute({
      establishmentId: account.establishmentId,
    })

    return BillingAccessResponseDto.from(access)
  }
}
