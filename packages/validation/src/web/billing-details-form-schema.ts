import { BillingHolderType } from '@scoops/core/billing/domain/structures'
import { z } from 'zod'

import { billingAddressSchema } from '../billing/billing-address-schema.ts'
import { brazilianPhoneSchema } from '../billing/brazilian-phone-schema.ts'
import { cnpjSchema } from '../billing/cnpj-schema.ts'
import { cpfSchema } from '../billing/cpf-schema.ts'

const EMAIL_MESSAGE = 'Informe um e-mail válido.'
const HOLDER_NAME_LENGTH_MESSAGE = 'Use no máximo 100 caracteres.'

function holderNameSchema(requiredMessage: string) {
  return z
    .string({ error: requiredMessage })
    .trim()
    .min(2, requiredMessage)
    .max(100, HOLDER_NAME_LENGTH_MESSAGE)
}

const contactShape = {
  billingEmail: z
    .string({ error: EMAIL_MESSAGE })
    .trim()
    .toLowerCase()
    .email(EMAIL_MESSAGE)
    .max(254, EMAIL_MESSAGE),
  phone: brazilianPhoneSchema,
  address: billingAddressSchema,
}

export const billingDetailsFormSchema = z.discriminatedUnion(
  'holderType',
  [
    z.object({
      holderType: z.literal(BillingHolderType.Individual),
      holderName: holderNameSchema('Informe o nome completo.'),
      taxId: cpfSchema,
      ...contactShape,
    }),
    z.object({
      holderType: z.literal(BillingHolderType.Company),
      holderName: holderNameSchema('Informe a razão social.'),
      taxId: cnpjSchema,
      ...contactShape,
    }),
  ],
  { error: 'Selecione o tipo de titular.' },
)
