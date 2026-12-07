import type { InferSelectModel } from 'drizzle-orm'

import type { trialEligibilityModel } from '@/billing/database/drizzle/models/trial-eligibility-model'

export type DrizzleTrialEligibility = InferSelectModel<typeof trialEligibilityModel>
