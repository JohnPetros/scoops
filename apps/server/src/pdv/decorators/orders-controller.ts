import { applyDecorators, Controller } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'

import { RequiresBillingAccess } from '@/shared/rest/decorators'

export const OrdersController = () =>
  applyDecorators(Controller('orders'), ApiTags('Order'), RequiresBillingAccess())
