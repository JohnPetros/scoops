import { BrazilianState } from '@scoops/core/billing/domain/structures'
import { z } from 'zod'

export const brazilianStateSchema = z.enum(BrazilianState, {
  error: 'Selecione um estado válido.',
})
