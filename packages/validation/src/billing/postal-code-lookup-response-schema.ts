import { z } from 'zod'

import { brazilianStateSchema } from './brazilian-state-schema.ts'

export const postalCodeLookupResponseSchema = z.object({
  erro: z.union([z.boolean(), z.string()]).optional(),
  logradouro: z.string().optional(),
  bairro: z.string().optional(),
  localidade: z.string().optional(),
  uf: brazilianStateSchema.optional(),
})
