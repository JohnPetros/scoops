import { z } from 'zod'

const MESSAGE = 'Informe um CNPJ válido.'
const CNPJ_PATTERN = /^[0-9A-Z]{12}\d{2}$/
const REPEATED_CHARACTER_PATTERN = /^(.)\1{13}$/
const ZERO_CODE_POINT = 48
const FIRST_WEIGHTS = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
const SECOND_WEIGHTS = [6, ...FIRST_WEIGHTS]

function normalizeCnpj(value: string) {
  return value.replace(/[.\-/\s]/g, '').toUpperCase()
}

function calculateCheckDigit(value: string, weights: number[]) {
  const sum = weights.reduce(
    (total, weight, index) =>
      total + (value.charCodeAt(index) - ZERO_CODE_POINT) * weight,
    0,
  )
  const remainder = sum % 11

  return remainder < 2 ? 0 : 11 - remainder
}

function isValidCnpj(value: string) {
  if (!CNPJ_PATTERN.test(value) || REPEATED_CHARACTER_PATTERN.test(value)) return false

  return (
    calculateCheckDigit(value, FIRST_WEIGHTS) === Number(value[12]) &&
    calculateCheckDigit(value, SECOND_WEIGHTS) === Number(value[13])
  )
}

export const cnpjSchema = z
  .string({ error: MESSAGE })
  .trim()
  .transform(normalizeCnpj)
  .refine(isValidCnpj, MESSAGE)
