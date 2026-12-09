import { Body, HttpCode, HttpStatus, Inject, Post } from '@nestjs/common'
import { ApiResponse } from '@nestjs/swagger'
import type { BillingDatabase, BillingProvider } from '@scoops/core/billing/interfaces'
import { ReceiveBillingProviderEventUseCase } from '@scoops/core/billing/use-cases'
import { asaasWebhookPayloadSchema } from '@scoops/validation'

import { BILLING_PROVIDERS, BILLING_REPOSITORIES } from '@/billing/constants'
import { BillingWebhooksController } from '@/billing/decorators'
import { ErrorResponseDto } from '@/shared/rest/dtos'
import { ZodValidationPipe } from '@/shared/rest/pipes'

type RequestBody = Parameters<ReceiveBillingProviderEventUseCase['execute']>[0]['payload']

@BillingWebhooksController()
export class ReceiveAsaasWebhookController {
  private readonly useCase: ReceiveBillingProviderEventUseCase

  constructor(
    @Inject(BILLING_REPOSITORIES.database) database: BillingDatabase,
    @Inject(BILLING_PROVIDERS.billing) billingProvider: BillingProvider,
  ) {
    this.useCase = new ReceiveBillingProviderEventUseCase(database, billingProvider)
  }

  @Post('asaas')
  @HttpCode(HttpStatus.OK)
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The event was received, stored or ignored.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'The access token is missing or wrong.',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The body does not carry the Asaas event envelope.',
    type: ErrorResponseDto,
  })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, type: ErrorResponseDto })
  async handle(
    @Body(new ZodValidationPipe(asaasWebhookPayloadSchema)) payload: RequestBody,
  ): Promise<void> {
    await this.useCase.execute({ payload })
  }
}
