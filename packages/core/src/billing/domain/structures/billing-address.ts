import type { BrazilianState } from '#billing/domain/structures/brazilian-state.ts'

export type BillingAddress = {
  readonly street: string
  readonly number: string
  readonly complement?: string
  readonly neighborhood: string
  readonly city: string
  readonly state: BrazilianState
  readonly postalCode: string
  readonly country: 'BR'
}
