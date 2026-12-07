import type { BillingAccess } from '@scoops/core/billing/domain/structures'
import { AppError } from '@scoops/core/shared/domain/errors'
import { billingAccessResponseSchema } from '@scoops/validation'

export const billingAccessMapper = (value: unknown): BillingAccess => {
  const result = billingAccessResponseSchema.safeParse(value)
  if (!result.success) throw new AppError('A resposta de acesso é inválida.')

  return result.data
}
