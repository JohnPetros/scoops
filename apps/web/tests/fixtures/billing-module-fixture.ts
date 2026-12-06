import type { Page, Route } from '@playwright/test'

import {
  type BillingAccess,
  BillingAccessLevel,
  BillingAccessPendingStatus,
  ScoopsCompletePlan,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'

export const BILLING_ACCESS_HEADER = 'x-scoops-playwright-billing-access'

const SUBSCRIPTION_READ_URL = /\/subscriptions\/(access|current)(\?.*)?$/
const DAY_IN_MS = 24 * 60 * 60 * 1000
const TRIAL_DURATION_IN_MS = 14 * DAY_IN_MS

// Far ahead of any test clock, so suites outside Billing never enter the banner window.
export const DEFAULT_BILLING_TRIAL = {
  trialStartedAt: '2098-12-31T12:00:00.000Z',
  trialEndsAt: '2099-01-14T12:00:00.000Z',
}

export type BillingTrialDates = {
  trialStartedAt?: Date | string
  trialEndsAt?: Date | string
}

export type BillingMockState =
  | { kind: 'trial'; trialStartedAt: string; trialEndsAt: string }
  | { kind: 'blocked-after-trial'; trialStartedAt: string; trialEndsAt: string }
  | { kind: 'blocked-email-used' }
  | { kind: 'pending' }
  | { kind: 'unavailable'; status: number }

export type BillingSubscriptionSummaryJson = {
  status: string
  planCode: string
  planName: string
  monthlyPrice: number
  trialStartedAt?: string
  trialEndsAt?: string
  trialUsedByEmail: boolean
}

export type BillingModuleFixture = {
  accessRequests: URL[]
  summaryRequests: URL[]
  install: () => Promise<void>
  mockTrial: (dates?: BillingTrialDates) => Promise<void>
  mockBlockedAfterTrial: (dates?: BillingTrialDates) => Promise<void>
  mockBlockedEmailUsed: () => Promise<void>
  mockPending: () => Promise<void>
  mockPendingThenTrial: (
    options?: BillingTrialDates & { pendingReads?: number },
  ) => Promise<void>
  mockUnavailable: (status?: number) => Promise<void>
  mockPaymentRequired: (url: string | RegExp) => Promise<{ requests: URL[] }>
}

export function billingAccessResponse(state: BillingMockState): BillingAccess {
  if (state.kind === 'trial') {
    return { level: BillingAccessLevel.Full, status: SubscriptionStatus.Trial }
  }

  return {
    level: BillingAccessLevel.Restricted,
    status:
      state.kind === 'pending' ? BillingAccessPendingStatus : SubscriptionStatus.Blocked,
  }
}

export function subscriptionSummaryResponse(
  state: BillingMockState,
): BillingSubscriptionSummaryJson {
  const hasTrialDates = state.kind === 'trial' || state.kind === 'blocked-after-trial'

  return {
    status: billingAccessResponse(state).status,
    planCode: ScoopsCompletePlan.code,
    planName: ScoopsCompletePlan.name,
    monthlyPrice: ScoopsCompletePlan.monthlyPrice,
    ...(hasTrialDates
      ? { trialStartedAt: state.trialStartedAt, trialEndsAt: state.trialEndsAt }
      : {}),
    trialUsedByEmail: state.kind === 'blocked-email-used',
  }
}

export function billingAccessHeaders(
  state: BillingMockState = { kind: 'trial', ...DEFAULT_BILLING_TRIAL },
): Record<string, string> {
  const override =
    state.kind === 'unavailable'
      ? { status: state.status, body: null }
      : { status: 200, body: billingAccessResponse(state) }

  return { [BILLING_ACCESS_HEADER]: encodeURIComponent(JSON.stringify(override)) }
}

function trialDates({ trialStartedAt, trialEndsAt }: BillingTrialDates) {
  const startedAt = trialStartedAt ? new Date(trialStartedAt) : undefined
  const endsAt = trialEndsAt
    ? new Date(trialEndsAt)
    : startedAt && new Date(startedAt.getTime() + TRIAL_DURATION_IN_MS)
  if (!endsAt) return DEFAULT_BILLING_TRIAL

  return {
    trialStartedAt: (
      startedAt ?? new Date(endsAt.getTime() - TRIAL_DURATION_IN_MS)
    ).toISOString(),
    trialEndsAt: endsAt.toISOString(),
  }
}

function endedTrialDates(dates: BillingTrialDates) {
  if (dates.trialStartedAt || dates.trialEndsAt) return trialDates(dates)

  return trialDates({ trialEndsAt: new Date(Date.now() - DAY_IN_MS) })
}

export const BillingModuleFixture = (page: Page): BillingModuleFixture => {
  let state: BillingMockState = { kind: 'trial', ...DEFAULT_BILLING_TRIAL }
  let upcomingTrial: { dates: BillingTrialDates; pendingReads: number } | undefined
  const accessRequests: URL[] = []
  const summaryRequests: URL[] = []

  // Page headers win over the context headers that the identity fixture replaces.
  async function apply(nextState: BillingMockState) {
    state = nextState
    await page.setExtraHTTPHeaders(billingAccessHeaders(state))
  }

  async function switchTo(nextState: BillingMockState) {
    upcomingTrial = undefined
    await apply(nextState)
  }

  async function advancePendingTrial() {
    if (!upcomingTrial) return
    if (upcomingTrial.pendingReads > 0) {
      upcomingTrial.pendingReads -= 1
      return
    }

    await switchTo({ kind: 'trial', ...trialDates(upcomingTrial.dates) })
  }

  // A page route, because the analytics catch-all page route skips context routes.
  async function handleSubscriptionRead(route: Route) {
    if (!['fetch', 'xhr'].includes(route.request().resourceType())) {
      await route.fallback()
      return
    }

    const url = new URL(route.request().url())
    const isAccessRead = url.pathname.endsWith('/access')
    if (isAccessRead) {
      accessRequests.push(url)
      await advancePendingTrial()
    } else {
      summaryRequests.push(url)
    }

    if (state.kind === 'unavailable') {
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: state.status,
          message: 'Assinatura indisponível.',
        }),
        status: state.status,
      })
      return
    }

    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(
        isAccessRead ? billingAccessResponse(state) : subscriptionSummaryResponse(state),
      ),
      status: 200,
    })
  }

  return {
    accessRequests,
    summaryRequests,

    async install() {
      await apply(state)
      await page.route(SUBSCRIPTION_READ_URL, handleSubscriptionRead)
    },

    async mockTrial(dates = {}) {
      await switchTo({ kind: 'trial', ...trialDates(dates) })
    },

    async mockBlockedAfterTrial(dates = {}) {
      await switchTo({ kind: 'blocked-after-trial', ...endedTrialDates(dates) })
    },

    async mockBlockedEmailUsed() {
      await switchTo({ kind: 'blocked-email-used' })
    },

    async mockPending() {
      await switchTo({ kind: 'pending' })
    },

    async mockPendingThenTrial({ pendingReads = 1, ...dates } = {}) {
      await switchTo({ kind: 'pending' })
      upcomingTrial = { dates, pendingReads }
    },

    async mockUnavailable(status = 500) {
      await switchTo({ kind: 'unavailable', status })
    },

    async mockPaymentRequired(pattern) {
      const requests: URL[] = []

      await page.route(pattern, async (route) => {
        if (!['fetch', 'xhr'].includes(route.request().resourceType())) {
          await route.fallback()
          return
        }

        requests.push(new URL(route.request().url()))
        if (state.kind === 'trial') {
          await switchTo({ kind: 'blocked-after-trial', ...endedTrialDates({}) })
        }
        await route.fulfill({
          contentType: 'application/json',
          body: JSON.stringify({
            statusCode: 402,
            title: 'Pagamento necessário',
            message: 'A assinatura da sorveteria está bloqueada.',
            timestamp: new Date().toISOString(),
            path: new URL(route.request().url()).pathname,
          }),
          status: 402,
        })
      })

      return { requests }
    },
  }
}
