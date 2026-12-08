import { PaymentMethodType } from '@scoops/core/billing/domain/structures'
import { z } from 'zod'

export const startBillingCheckoutSchema = z.object({
  paymentMethod: z.enum(PaymentMethodType),
  termsAccepted: z.literal(true, {
    error: 'Aceite os Termos de Uso e a Política de Privacidade para continuar.',
  }),
})
