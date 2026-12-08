import type { BrazilianState } from '#billing/domain/structures/brazilian-state.ts'

export type PostalCodeAddress = {
  readonly street: string
  readonly neighborhood: string
  readonly city: string
  readonly state: BrazilianState
}
