export const BILLING_CHECKOUT_CONCURRENCY = {
  limit: 1,
  key: '"billing-checkout:" + event.data.establishmentId',
  scope: 'env',
} as const
