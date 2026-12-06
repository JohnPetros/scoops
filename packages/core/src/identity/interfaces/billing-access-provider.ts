export interface BillingAccessProvider {
  hasOperationalAccess(establishmentId: string): Promise<boolean>
}
