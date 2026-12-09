import { applyDecorators, Controller, UseGuards } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'

import { AsaasWebhookTokenGuard } from '@/billing/rest/guards/asaas-webhook-token.guard'
import { PublicRoute } from '@/shared/rest/decorators/public-route'

export const BillingWebhooksController = () =>
  applyDecorators(
    Controller('billing/webhooks'),
    ApiTags('Billing Webhooks'),
    PublicRoute(),
    UseGuards(AsaasWebhookTokenGuard),
  )
