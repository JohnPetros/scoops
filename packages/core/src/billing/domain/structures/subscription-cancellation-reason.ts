export const SubscriptionCancellationReason = {
  TooExpensive: 'too-expensive',
  LowUsage: 'low-usage',
  MissingFeatures: 'missing-features',
  ProductProblems: 'product-problems',
  OtherSystem: 'other-system',
  BusinessClosing: 'business-closing',
  Other: 'other',
} as const

export type SubscriptionCancellationReason =
  (typeof SubscriptionCancellationReason)[keyof typeof SubscriptionCancellationReason]
