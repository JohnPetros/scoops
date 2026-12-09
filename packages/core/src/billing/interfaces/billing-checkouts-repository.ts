import type {
  BillingCheckout,
  BillingCheckoutCreate,
  BillingCheckoutUpdate,
} from '#billing/domain/entities/billing-checkout.ts'

export interface BillingCheckoutsRepository {
  add(input: BillingCheckoutCreate): Promise<BillingCheckout>
  findById(checkoutId: string): Promise<BillingCheckout | undefined>
  findOpenByEstablishmentId(establishmentId: string): Promise<BillingCheckout | undefined>
  findLatestByEstablishmentId(
    establishmentId: string,
  ): Promise<BillingCheckout | undefined>
  findByProviderCheckoutId(
    providerCheckoutId: string,
  ): Promise<BillingCheckout | undefined>
  findByProviderSubscriptionId(
    providerSubscriptionId: string,
  ): Promise<BillingCheckout | undefined>
  replace(checkoutId: string, changes: BillingCheckoutUpdate): Promise<BillingCheckout>
  removeAll(): Promise<void>
}
