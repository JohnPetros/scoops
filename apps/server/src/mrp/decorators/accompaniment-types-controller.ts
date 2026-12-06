import { applyDecorators, Controller } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'

import { RequiresBillingAccess } from '@/shared/rest/decorators'

export const AccompanimentTypesController = () =>
  applyDecorators(
    Controller('accompaniment-types'),
    ApiTags('MRP Accompaniment Types'),
    RequiresBillingAccess(),
  )
