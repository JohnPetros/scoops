import { BillingHolderType } from '@scoops/core/billing/domain/structures'
import { z } from 'zod'

import { emailSchema } from '../identity/email-schema.ts'
import { billingAddressSchema } from './billing-address-schema.ts'
import { brazilianPhoneSchema } from './brazilian-phone-schema.ts'
import { cnpjSchema } from './cnpj-schema.ts'
import { cpfSchema } from './cpf-schema.ts'

const HOLDER_NAME_MESSAGE = 'Informe o nome com ao menos 2 caracteres.'

const holderShape = {
  holderName: z
    .string({ error: HOLDER_NAME_MESSAGE })
    .trim()
    .min(2, HOLDER_NAME_MESSAGE)
    .max(100, 'Use no máximo 100 caracteres.'),
  billingEmail: emailSchema,
  phone: brazilianPhoneSchema,
  address: billingAddressSchema,
}

export const saveBillingProfileSchema = z.discriminatedUnion(
  'holderType',
  [
    z.object({
      holderType: z.literal(BillingHolderType.Individual),
      taxId: cpfSchema,
      ...holderShape,
    }),
    z.object({
      holderType: z.literal(BillingHolderType.Company),
      taxId: cnpjSchema,
      ...holderShape,
    }),
  ],
  { error: 'Selecione o tipo de titular.' },
)
