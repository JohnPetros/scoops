import { applyDecorators, Controller } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'

import { RequiresBillingAccess } from '@/shared/rest/decorators'

export const AnalyticsController = () =>
  applyDecorators(Controller('analytics'), ApiTags('Analytics'), RequiresBillingAccess())
