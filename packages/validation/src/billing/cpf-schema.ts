import { z } from 'zod'

const MESSAGE = 'Informe um CPF válido.'
const CPF_PATTERN = /^\d{11}$/
const REPEATED_DIGIT_PATTERN = /^(\d)\1{10}$/
const FIRST_WEIGHT = 10
const SECOND_WEIGHT = 11

function removePunctuation(value: string) {
  return value.replace(/[.\-\s]/g, '')
}

function calculateCheckDigit(digits: number[], firstWeight: number) {
  const sum = digits.reduce(
    (total, digit, index) => total + digit * (firstWeight - index),
    0,
  )
  const remainder = (sum * 10) % 11

  return remainder === 10 ? 0 : remainder
}

function isValidCpf(value: string) {
  if (!CPF_PATTERN.test(value) || REPEATED_DIGIT_PATTERN.test(value)) return false

  const digits = Array.from(value, Number)

  return (
    calculateCheckDigit(digits.slice(0, 9), FIRST_WEIGHT) === digits[9] &&
    calculateCheckDigit(digits.slice(0, 10), SECOND_WEIGHT) === digits[10]
  )
}

export const cpfSchema = z
  .string({ error: MESSAGE })
  .trim()
  .transform(removePunctuation)
  .refine(isValidCpf, MESSAGE)
