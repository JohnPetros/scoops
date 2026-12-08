import { z } from 'zod'

const MESSAGE = 'Informe um CEP válido.'
const POSTAL_CODE_PATTERN = /^\d{8}$/

function removePunctuation(value: string) {
  return value.replace(/[.\-\s]/g, '')
}

export const postalCodeSchema = z
  .string({ error: MESSAGE })
  .trim()
  .transform(removePunctuation)
  .refine((value) => POSTAL_CODE_PATTERN.test(value), MESSAGE)
