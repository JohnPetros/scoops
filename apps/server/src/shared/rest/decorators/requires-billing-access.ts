import { applyDecorators, HttpStatus, SetMetadata } from '@nestjs/common'
import { ApiResponse } from '@nestjs/swagger'

import { ErrorResponseDto } from '@/shared/rest/dtos'

export const REQUIRES_BILLING_ACCESS_METADATA = Symbol('REQUIRES_BILLING_ACCESS_METADATA')

export const RequiresBillingAccess = () =>
  applyDecorators(
    SetMetadata(REQUIRES_BILLING_ACCESS_METADATA, true),
    ApiResponse({
      status: HttpStatus.PAYMENT_REQUIRED,
      description: "The shop's subscription does not give access to this module.",
      type: ErrorResponseDto,
    }),
  )
