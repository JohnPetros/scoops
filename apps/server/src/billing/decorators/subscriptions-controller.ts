import { applyDecorators, Controller } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'

export const SubscriptionsController = () =>
  applyDecorators(Controller('subscriptions'), ApiTags('Billing Subscriptions'))
