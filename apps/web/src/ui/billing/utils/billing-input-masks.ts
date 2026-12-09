import { BillingHolderType } from '@scoops/core/billing/domain/structures'

const CPF_LENGTH = 11
const CNPJ_LENGTH = 14
const PHONE_MAXIMUM_LENGTH = 11
const PHONE_LANDLINE_LENGTH = 10
const POSTAL_CODE_LENGTH = 8

function keepDigits(value: string) {
  return value.replace(/\D/g, '')
}

function keepAlphanumerics(value: string) {
  return value.replace(/[^0-9A-Za-z]/g, '').toUpperCase()
}

export function maskCpf(value: string) {
  const digits = keepDigits(value).slice(0, CPF_LENGTH)
  const parts = [
    digits.slice(0, 3),
    digits.slice(3, 6),
    digits.slice(6, 9),
    digits.slice(9),
  ]
  const [first, second, third, checkDigits] = parts

  if (!second) return first
  if (!third) return `${first}.${second}`
  if (!checkDigits) return `${first}.${second}.${third}`

  return `${first}.${second}.${third}-${checkDigits}`
}

export function maskCnpj(value: string) {
  const characters = keepAlphanumerics(value).slice(0, CNPJ_LENGTH)
  const root = characters.slice(0, 2)
  const middle = characters.slice(2, 5)
  const lastRoot = characters.slice(5, 8)
  const branch = characters.slice(8, 12)
  const checkDigits = characters.slice(12)

  if (!middle) return root
  if (!lastRoot) return `${root}.${middle}`
  if (!branch) return `${root}.${middle}.${lastRoot}`
  if (!checkDigits) return `${root}.${middle}.${lastRoot}/${branch}`

  return `${root}.${middle}.${lastRoot}/${branch}-${checkDigits}`
}

export function maskTaxId(holderType: BillingHolderType, value: string) {
  return holderType === BillingHolderType.Individual ? maskCpf(value) : maskCnpj(value)
}

export function maskPhone(value: string) {
  const digits = keepDigits(value).slice(0, PHONE_MAXIMUM_LENGTH)
  if (!digits) return ''

  const areaCode = digits.slice(0, 2)
  const subscriber = digits.slice(2)
  if (!subscriber) return `(${areaCode}`

  const prefixLength = digits.length > PHONE_LANDLINE_LENGTH ? 5 : 4
  const prefix = subscriber.slice(0, prefixLength)
  const suffix = subscriber.slice(prefixLength)

  return suffix ? `(${areaCode}) ${prefix}-${suffix}` : `(${areaCode}) ${prefix}`
}

export function maskPostalCode(value: string) {
  const digits = keepDigits(value).slice(0, POSTAL_CODE_LENGTH)

  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits
}
