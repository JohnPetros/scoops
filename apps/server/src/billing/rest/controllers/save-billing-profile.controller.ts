import { Body, HttpStatus, Inject, Put } from '@nestjs/common'
import { ApiResponse } from '@nestjs/swagger'
import type { BillingDatabase, BillingProvider } from '@scoops/core/billing/interfaces'
import { SaveBillingProfileUseCase } from '@scoops/core/billing/use-cases'
import type { Account } from '@scoops/core/identity/domain/entities'
import { UserProfile } from '@scoops/core/identity/domain/structures'
import { saveBillingProfileSchema } from '@scoops/validation'

import { BILLING_PROVIDERS, BILLING_REPOSITORIES } from '@/billing/constants'
import { BillingProfileController } from '@/billing/decorators'
import { BillingProfileResponseDto } from '@/billing/rest/dtos'
import { CurrentAccount, RequiredProfiles } from '@/identity/decorators'
import { ErrorResponseDto } from '@/shared/rest/dtos'
import { ZodValidationPipe } from '@/shared/rest/pipes'

type RequestBody = Omit<
  Parameters<SaveBillingProfileUseCase['execute']>[0],
  'establishmentId'
>

@BillingProfileController()
export class SaveBillingProfileController {
  private readonly useCase: SaveBillingProfileUseCase

  constructor(
    @Inject(BILLING_REPOSITORIES.database) database: BillingDatabase,
    @Inject(BILLING_PROVIDERS.billing) billingProvider: BillingProvider,
  ) {
    this.useCase = new SaveBillingProfileUseCase(database, billingProvider)
  }

  @Put()
  @RequiredProfiles([UserProfile.Manager])
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The billing data was saved.',
    type: BillingProfileResponseDto,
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
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The request is invalid.',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: 'Asaas is unavailable and nothing was saved.',
    type: ErrorResponseDto,
  })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, type: ErrorResponseDto })
  async handle(
    @Body(new ZodValidationPipe(saveBillingProfileSchema)) body: RequestBody,
    @CurrentAccount() account: Account,
  ): Promise<BillingProfileResponseDto> {
    const profile = await this.useCase.execute({
      ...body,
      establishmentId: account.establishmentId,
    })

    return BillingProfileResponseDto.from(profile)
  }
}
