import { applyDecorators, Controller } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'

import { RequiresBillingAccess } from '@/shared/rest/decorators'

export const SalesChannelsController = () =>
  applyDecorators(
    Controller('sales-channels'),
    ApiTags('PDV Sales Channels'),
    RequiresBillingAccess(),
  )
