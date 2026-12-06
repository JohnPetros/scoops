import { applyDecorators, Controller } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'

import { RequiresBillingAccess } from '@/shared/rest/decorators'

export const DiscountsController = () =>
  applyDecorators(
    Controller('discounts'),
    ApiTags('PDV Discounts'),
    RequiresBillingAccess(),
  )
