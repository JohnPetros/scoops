import { BillingHolderType } from '@scoops/core/billing/domain/structures'
import { z } from 'zod'

import { brazilianStateSchema } from './brazilian-state-schema.ts'

export const billingProfileResponseSchema = z.object({
  id: z.uuid(),
  establishmentId: z.uuid(),
  holderType: z.enum(BillingHolderType),
  holderName: z.string().min(1),
  taxId: z.string().min(1),
  billingEmail: z.string().min(1),
  phone: z.string().min(1),
  address: z.object({
    postalCode: z.string().min(1),
    street: z.string().min(1),
    number: z.string().min(1),
    complement: z.string().optional(),
    neighborhood: z.string().min(1),
    city: z.string().min(1),
    state: brazilianStateSchema,
    country: z.literal('BR'),
  }),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})
