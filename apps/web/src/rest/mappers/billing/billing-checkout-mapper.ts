import { AppError } from '@scoops/core/shared/domain/errors'
import { billingCheckoutResponseSchema } from '@scoops/validation'

export const billingCheckoutMapper = (value: unknown): { checkoutUrl: string } => {
  const result = billingCheckoutResponseSchema.safeParse(value)
  if (!result.success) throw new AppError('A resposta do pagamento é inválida.')

  return result.data
}
