import { z } from 'zod'

import { httpUrlSchema } from './http-url-schema.ts'

export const billingCheckoutResponseSchema = z.object({
  checkoutUrl: httpUrlSchema,
})
