import { z } from 'zod'

const MESSAGE = 'Informe o DDD e o número completo.'
const PHONE_PATTERN = /^\d{10,11}$/
const MINIMUM_AREA_CODE = 11

function removePunctuation(value: string) {
  return value.replace(/[()\-\s]/g, '')
}

function isValidPhone(value: string) {
  return PHONE_PATTERN.test(value) && Number(value.slice(0, 2)) >= MINIMUM_AREA_CODE
}

export const brazilianPhoneSchema = z
  .string({ error: MESSAGE })
  .trim()
  .transform(removePunctuation)
  .refine(isValidPhone, MESSAGE)
