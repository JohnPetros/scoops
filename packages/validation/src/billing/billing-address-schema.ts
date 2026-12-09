import { z } from 'zod'

import { brazilianStateSchema } from './brazilian-state-schema.ts'
import { postalCodeSchema } from './postal-code-schema.ts'

const STREET_MESSAGE = 'Informe o endereço.'
const NUMBER_MESSAGE = 'Informe o número ou S/N.'
const NEIGHBORHOOD_MESSAGE = 'Informe o bairro.'
const CITY_MESSAGE = 'Informe a cidade.'
const NUMBER_PATTERN = /^(?:\d+|S\/N)$/

function maximumLengthMessage(limit: number) {
  return `Use no máximo ${limit} caracteres.`
}

export const billingAddressSchema = z.object({
  postalCode: postalCodeSchema,
  street: z
    .string({ error: STREET_MESSAGE })
    .trim()
    .min(1, STREET_MESSAGE)
    .max(120, maximumLengthMessage(120)),
  number: z
    .string({ error: NUMBER_MESSAGE })
    .trim()
    .toUpperCase()
    .regex(NUMBER_PATTERN, NUMBER_MESSAGE),
  complement: z
    .string()
    .trim()
    .max(60, maximumLengthMessage(60))
    .optional()
    .transform((value) => value || undefined),
  neighborhood: z
    .string({ error: NEIGHBORHOOD_MESSAGE })
    .trim()
    .min(1, NEIGHBORHOOD_MESSAGE)
    .max(60, maximumLengthMessage(60)),
  city: z
    .string({ error: CITY_MESSAGE })
    .trim()
    .min(1, CITY_MESSAGE)
    .max(60, maximumLengthMessage(60)),
  state: brazilianStateSchema,
  country: z.literal('BR').default('BR'),
})
