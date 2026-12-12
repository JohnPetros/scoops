export const BILLING_REPOSITORIES = {
  acceptances: Symbol('BILLING_REPOSITORIES.acceptances'),
  charges: Symbol('BILLING_REPOSITORIES.charges'),
  checkouts: Symbol('BILLING_REPOSITORIES.checkouts'),
  database: Symbol('BILLING_REPOSITORIES.database'),
  fiscalDocuments: Symbol('BILLING_REPOSITORIES.fiscalDocuments'),
  profiles: Symbol('BILLING_REPOSITORIES.profiles'),
  providerEvents: Symbol('BILLING_REPOSITORIES.providerEvents'),
  subscriptionCancellations: Symbol('BILLING_REPOSITORIES.subscriptionCancellations'),
  subscriptionChangeLock: Symbol('BILLING_REPOSITORIES.subscriptionChangeLock'),
  subscriptions: Symbol('BILLING_REPOSITORIES.subscriptions'),
  trialEligibilities: Symbol('BILLING_REPOSITORIES.trialEligibilities'),
} as const
