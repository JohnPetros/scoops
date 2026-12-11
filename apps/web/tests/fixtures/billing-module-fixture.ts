import type { Page, Route } from '@playwright/test'

import {
  type BillingAccess,
  BillingAccessLevel,
  BillingAccessPendingStatus,
  BillingCheckoutStatus,
  PaymentMethodStatus,
  PaymentMethodType,
  ScoopsCompletePlan,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'

export const BILLING_ACCESS_HEADER = 'x-scoops-playwright-billing-access'

// A reserved host: the stub answers it, so a test can never reach the real Asaas.
export const ASAAS_CARD_CHECKOUT_URL =
  'https://sandbox.asaas.test/checkoutSession/show?id=card-attempt'
export const ASAAS_PIX_CHECKOUT_URL = 'https://sandbox.asaas.test/i/pix-attempt'

const SUBSCRIPTION_READ_URL = /\/subscriptions\/(access|current)(\?.*)?$/
const BILLING_PROFILE_URL = /\/billing-profile(\?.*)?$/
const START_CHECKOUT_URL = /\/subscriptions\/checkout(\?.*)?$/
const CANCELLATION_URL = /\/subscriptions\/cancellation(\?.*)?$/
const ASAAS_PAGE_URL = /^https:\/\/sandbox\.asaas\.test\//
const DAY_IN_MS = 24 * 60 * 60 * 1000
const TRIAL_DURATION_IN_MS = 14 * DAY_IN_MS
const HTTP_NOT_FOUND = 404
const HTTP_CREATED = 201

// The Spec's example cycle: paid on 15 June, cancelled on 2 July, access through 15 July.
export const PAID_PERIOD = {
  currentPeriodStartedAt: '2026-06-15T00:00:00.000Z',
  currentPeriodEndsAt: '2026-07-15T00:00:00.000Z',
}

// Far ahead of any test clock, so suites outside Billing never enter the banner window.
export const DEFAULT_BILLING_TRIAL = {
  trialStartedAt: '2098-12-31T12:00:00.000Z',
  trialEndsAt: '2099-01-14T12:00:00.000Z',
}

export type BillingTrialDates = {
  trialStartedAt?: Date | string
  trialEndsAt?: Date | string
}

export type BillingCheckoutAttemptJson = {
  status: BillingCheckoutStatus
  paymentMethod: PaymentMethodType
  expiresAt: string
  url?: string
}

export type BillingPaymentMethodJson = {
  type: PaymentMethodType
  status: PaymentMethodStatus
  brand?: string
  lastFourDigits?: string
  expirationMonth?: number
  expirationYear?: number
}

export type BillingProfileJson = {
  id: string
  establishmentId: string
  holderType: 'individual' | 'company'
  holderName: string
  taxId: string
  billingEmail: string
  phone: string
  address: {
    postalCode: string
    street: string
    number: string
    complement?: string
    neighborhood: string
    city: string
    state: string
    country: 'BR'
  }
  createdAt: string
  updatedAt: string
}

export type BillingCancellationJson = {
  requestedAt: string
  requestedByName: string
  accessEndsAt: string
}

export const CANCELLATION: BillingCancellationJson = {
  requestedAt: '2026-07-02T13:00:00.000Z',
  requestedByName: 'Carlo Mendes',
  accessEndsAt: '2026-07-16T03:00:00.000Z',
}

export const CARD_PAYMENT_METHOD: BillingPaymentMethodJson = {
  type: PaymentMethodType.Card,
  status: PaymentMethodStatus.Active,
  brand: 'VISA',
  lastFourDigits: '4242',
  expirationMonth: 8,
  expirationYear: 2029,
}

export function automaticPixPaymentMethod(
  status: PaymentMethodStatus = PaymentMethodStatus.Active,
): BillingPaymentMethodJson {
  return { type: PaymentMethodType.AutomaticPix, status }
}

export const BILLING_PROFILE: BillingProfileJson = {
  id: '8f0e1c2a-4b5d-4c6e-9f70-1a2b3c4d5e6f',
  establishmentId: '2b7e8d4c-1a3f-4e5b-8c9d-0f1e2d3c4b5a',
  holderType: 'company',
  holderName: 'Sorveteria Gelato Ltda',
  taxId: '11222333000181',
  billingEmail: 'financeiro@gelato.com.br',
  phone: '11987654321',
  address: {
    postalCode: '01310100',
    street: 'Avenida Paulista',
    number: '1000',
    complement: 'Sala 12',
    neighborhood: 'Bela Vista',
    city: 'São Paulo',
    state: 'SP',
    country: 'BR',
  },
  createdAt: '2026-05-20T12:00:00.000Z',
  updatedAt: '2026-05-20T12:00:00.000Z',
}

export function openCheckoutAttempt(
  overrides: Partial<BillingCheckoutAttemptJson> = {},
): BillingCheckoutAttemptJson {
  const paymentMethod = overrides.paymentMethod ?? PaymentMethodType.Card

  return {
    status: BillingCheckoutStatus.Open,
    paymentMethod,
    expiresAt: '2026-06-05T18:05:00.000Z',
    url:
      paymentMethod === PaymentMethodType.Card
        ? ASAAS_CARD_CHECKOUT_URL
        : ASAAS_PIX_CHECKOUT_URL,
    ...overrides,
  }
}

type BillingSummaryExtras = {
  latestCheckout?: BillingCheckoutAttemptJson
}

export type BillingPendingOptions = BillingTrialDates & {
  origin: 'trial' | 'blocked'
  latestCheckout?: BillingCheckoutAttemptJson
}

export type BillingPaidOptions = BillingTrialDates & {
  currentPeriodStartedAt?: string
  currentPeriodEndsAt?: string
  paymentMethod?: BillingPaymentMethodJson
}

export type BillingActiveOptions = BillingPaidOptions & {
  canCancel?: boolean
  latestCheckout?: BillingCheckoutAttemptJson
}

type BillingTrialState = {
  trialStartedAt: string
  trialEndsAt: string
}

type BillingPeriodState = {
  currentPeriodStartedAt: string
  currentPeriodEndsAt: string
  paymentMethod: BillingPaymentMethodJson
}

export type BillingMockState =
  | ({ kind: 'trial' } & BillingTrialState & BillingSummaryExtras)
  | ({ kind: 'blocked-after-trial' } & BillingTrialState & BillingSummaryExtras)
  | { kind: 'blocked-email-used' }
  | { kind: 'pending' }
  | { kind: 'unavailable'; status: number }
  | ({
      kind: 'initial-payment-pending'
      origin: 'trial' | 'blocked'
    } & BillingTrialState &
      BillingSummaryExtras)
  | ({ kind: 'active'; canCancel: boolean } & BillingPeriodState &
      BillingTrialState &
      BillingSummaryExtras)
  | ({
      kind: 'cancellation-scheduled' | 'blocked-after-cancellation'
      cancellation: BillingCancellationJson
    } & BillingPeriodState &
      BillingTrialState)

export type BillingSubscriptionSummaryJson = {
  status: string
  planCode: string
  planName: string
  monthlyPrice: number
  trialStartedAt?: string
  trialEndsAt?: string
  trialUsedByEmail: boolean
  currentPeriodStartedAt?: string
  currentPeriodEndsAt?: string
  paymentMethod?: BillingPaymentMethodJson
  latestCheckout?: BillingCheckoutAttemptJson
  canCancel: boolean
  cancellation?: BillingCancellationJson
}

export type BillingRequestRecord = {
  method: string
  url: URL
  body?: unknown
}

export type BillingFailureResponse = { status: number; message: string }

export type BillingStartCheckoutResponse =
  | { status?: 201; checkoutUrl: string }
  | BillingFailureResponse

type BillingHeldResponse = { release: () => void }

export type BillingModuleFixture = {
  accessRequests: URL[]
  summaryRequests: URL[]
  profileReads: URL[]
  profileSaves: BillingRequestRecord[]
  checkoutRequests: BillingRequestRecord[]
  cancelRequests: BillingRequestRecord[]
  resumeRequests: BillingRequestRecord[]
  install: () => Promise<void>
  mockTrial: (dates?: BillingTrialDates, extras?: BillingSummaryExtras) => Promise<void>
  mockBlockedAfterTrial: (
    dates?: BillingTrialDates,
    extras?: BillingSummaryExtras,
  ) => Promise<void>
  mockBlockedEmailUsed: () => Promise<void>
  mockPending: () => Promise<void>
  mockPendingThenTrial: (
    options?: BillingTrialDates & { pendingReads?: number },
  ) => Promise<void>
  mockInitialPaymentPending: (options: BillingPendingOptions) => Promise<void>
  mockActive: (options?: BillingActiveOptions) => Promise<void>
  mockActiveAfterSummaryReads: (
    reads: number,
    options?: BillingActiveOptions,
  ) => Promise<void>
  mockScheduledCancellation: (options?: BillingPaidOptions) => Promise<void>
  mockBlockedAfterCancellation: (options?: BillingPaidOptions) => Promise<void>
  mockSummaryPatch: (patch: Record<string, unknown>) => void
  mockCancelSubscription: (
    failure?: BillingFailureResponse,
    options?: { isHeld?: boolean },
  ) => BillingHeldResponse
  mockResumeSubscription: (
    failure?: BillingFailureResponse,
    options?: { isHeld?: boolean },
  ) => BillingHeldResponse
  mockUnavailable: (status?: number) => Promise<void>
  mockPaymentRequired: (url: string | RegExp) => Promise<{ requests: URL[] }>
  mockBillingProfile: (profile: BillingProfileJson | null) => void
  mockSaveBillingProfile: (failure?: BillingFailureResponse) => void
  mockStartCheckout: (
    response?: BillingStartCheckoutResponse,
    options?: { isHeld?: boolean },
  ) => BillingHeldResponse
}

export function billingAccessResponse(state: BillingMockState): BillingAccess {
  if (
    state.kind === 'trial' ||
    state.kind === 'active' ||
    state.kind === 'cancellation-scheduled'
  ) {
    return { level: BillingAccessLevel.Full, status: state.kind }
  }
  if (state.kind === 'initial-payment-pending') {
    return {
      level:
        state.origin === 'trial'
          ? BillingAccessLevel.Full
          : BillingAccessLevel.Restricted,
      status: SubscriptionStatus.InitialPaymentPending,
    }
  }

  return {
    level: BillingAccessLevel.Restricted,
    status:
      state.kind === 'pending' ? BillingAccessPendingStatus : SubscriptionStatus.Blocked,
  }
}

function hasTrialDates(
  state: BillingMockState,
): state is Extract<BillingMockState, BillingTrialState> {
  return 'trialStartedAt' in state
}

export function subscriptionSummaryResponse(
  state: BillingMockState,
): BillingSubscriptionSummaryJson {
  return {
    status: billingAccessResponse(state).status,
    planCode: ScoopsCompletePlan.code,
    planName: ScoopsCompletePlan.name,
    monthlyPrice: ScoopsCompletePlan.monthlyPrice,
    ...(hasTrialDates(state)
      ? { trialStartedAt: state.trialStartedAt, trialEndsAt: state.trialEndsAt }
      : {}),
    trialUsedByEmail: state.kind === 'blocked-email-used',
    ...('paymentMethod' in state
      ? {
          currentPeriodStartedAt: state.currentPeriodStartedAt,
          currentPeriodEndsAt: state.currentPeriodEndsAt,
          paymentMethod: state.paymentMethod,
        }
      : {}),
    ...('latestCheckout' in state && state.latestCheckout
      ? { latestCheckout: state.latestCheckout }
      : {}),
    canCancel: state.kind === 'active' && state.canCancel,
    ...('cancellation' in state ? { cancellation: state.cancellation } : {}),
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

function activeState(
  previousDates: BillingTrialDates,
  {
    currentPeriodStartedAt = '2026-06-05T00:00:00.000Z',
    currentPeriodEndsAt = '2026-07-05T00:00:00.000Z',
    paymentMethod = CARD_PAYMENT_METHOD,
    canCancel = true,
    latestCheckout,
    ...dates
  }: BillingActiveOptions,
): BillingMockState {
  return {
    kind: 'active',
    canCancel,
    ...trialDates({ ...previousDates, ...dates }),
    currentPeriodStartedAt,
    currentPeriodEndsAt,
    paymentMethod,
    ...(latestCheckout ? { latestCheckout } : {}),
  }
}

function cancelledState(
  kind: 'cancellation-scheduled' | 'blocked-after-cancellation',
  {
    currentPeriodStartedAt = PAID_PERIOD.currentPeriodStartedAt,
    currentPeriodEndsAt = PAID_PERIOD.currentPeriodEndsAt,
    paymentMethod = CARD_PAYMENT_METHOD,
    ...dates
  }: BillingPaidOptions,
): BillingMockState {
  return {
    kind,
    ...trialDates(dates),
    currentPeriodStartedAt,
    currentPeriodEndsAt,
    paymentMethod,
    cancellation: CANCELLATION,
  }
}

function holdResponse(isHeld?: boolean) {
  let release = () => {}
  const gate = isHeld
    ? new Promise<void>((resolve) => {
        release = resolve
      })
    : undefined

  return { gate, release }
}

function failureBody({ status, message }: BillingFailureResponse) {
  return JSON.stringify({ statusCode: status, message })
}

function isApiRequest(route: Route) {
  return ['fetch', 'xhr'].includes(route.request().resourceType())
}

function recordRequest(route: Route): BillingRequestRecord {
  const request = route.request()
  const record: BillingRequestRecord = {
    method: request.method(),
    url: new URL(request.url()),
  }
  if (request.postData()) record.body = request.postDataJSON()

  return record
}

export const BillingModuleFixture = (page: Page): BillingModuleFixture => {
  let state: BillingMockState = { kind: 'trial', ...DEFAULT_BILLING_TRIAL }
  let upcomingTrial: { dates: BillingTrialDates; pendingReads: number } | undefined
  let upcomingState: { servedReads: number; next: BillingMockState } | undefined
  let billingProfile: BillingProfileJson | null = null
  let saveFailure: BillingFailureResponse | undefined
  let checkoutResponse: BillingStartCheckoutResponse = {
    checkoutUrl: ASAAS_CARD_CHECKOUT_URL,
  }
  let checkoutGate: Promise<void> | undefined
  let summaryPatch: Record<string, unknown> = {}
  let cancelFailure: BillingFailureResponse | undefined
  let cancelGate: Promise<void> | undefined
  let resumeFailure: BillingFailureResponse | undefined
  let resumeGate: Promise<void> | undefined
  const accessRequests: URL[] = []
  const summaryRequests: URL[] = []
  const profileReads: URL[] = []
  const profileSaves: BillingRequestRecord[] = []
  const checkoutRequests: BillingRequestRecord[] = []
  const cancelRequests: BillingRequestRecord[] = []
  const resumeRequests: BillingRequestRecord[] = []

  // Page headers win over the context headers that the identity fixture replaces.
  async function apply(nextState: BillingMockState) {
    state = nextState
    await page.setExtraHTTPHeaders(billingAccessHeaders(state))
  }

  async function switchTo(nextState: BillingMockState) {
    upcomingTrial = undefined
    upcomingState = undefined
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

  // The summary is read by the page, the banner and the return message alike.
  async function advanceUpcomingState() {
    if (!upcomingState) return
    if (upcomingState.servedReads > 0) {
      upcomingState.servedReads -= 1
      return
    }

    const { next } = upcomingState
    upcomingState = undefined
    await apply(next)
  }

  // A page route, because the analytics catch-all page route skips context routes.
  async function handleSubscriptionRead(route: Route) {
    if (!isApiRequest(route)) {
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
      await advanceUpcomingState()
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
        isAccessRead
          ? billingAccessResponse(state)
          : { ...subscriptionSummaryResponse(state), ...summaryPatch },
      ),
      status: 200,
    })
  }

  async function handleBillingProfile(route: Route) {
    if (!isApiRequest(route)) {
      await route.fallback()
      return
    }

    const record = recordRequest(route)
    if (record.method === 'GET') {
      profileReads.push(record.url)
      if (!billingProfile) {
        await route.fulfill({
          contentType: 'application/json',
          body: failureBody({
            status: HTTP_NOT_FOUND,
            message: 'Dados de faturamento não encontrados.',
          }),
          status: HTTP_NOT_FOUND,
        })
        return
      }
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify(billingProfile),
        status: 200,
      })
      return
    }

    profileSaves.push(record)
    if (saveFailure) {
      await route.fulfill({
        contentType: 'application/json',
        body: failureBody(saveFailure),
        status: saveFailure.status,
      })
      return
    }

    const saved = {
      ...BILLING_PROFILE,
      ...(billingProfile ?? {}),
      ...(record.body as object),
      updatedAt: new Date().toISOString(),
    } as BillingProfileJson
    billingProfile = saved
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(saved),
      status: 200,
    })
  }

  async function handleStartCheckout(route: Route) {
    if (!isApiRequest(route)) {
      await route.fallback()
      return
    }

    checkoutRequests.push(recordRequest(route))
    await checkoutGate
    if ('checkoutUrl' in checkoutResponse) {
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ checkoutUrl: checkoutResponse.checkoutUrl }),
        status: HTTP_CREATED,
      })
      return
    }

    await route.fulfill({
      contentType: 'application/json',
      body: failureBody(checkoutResponse),
      status: checkoutResponse.status,
    })
  }

  // A confirmed change keeps the paid cycle, as the server does.
  async function applyCancellationChange(isResume: boolean) {
    if (isResume && state.kind === 'cancellation-scheduled') {
      const { kind, cancellation, ...paid } = state
      await switchTo({ ...paid, kind: 'active', canCancel: true })
    }
    if (!isResume && state.kind === 'active') {
      const { kind, canCancel, latestCheckout, ...paid } = state
      await switchTo({
        ...paid,
        kind: 'cancellation-scheduled',
        cancellation: CANCELLATION,
      })
    }
  }

  async function handleCancellation(route: Route) {
    if (!isApiRequest(route)) {
      await route.fallback()
      return
    }

    const record = recordRequest(route)
    const isResume = record.method === 'DELETE'
    ;(isResume ? resumeRequests : cancelRequests).push(record)
    await (isResume ? resumeGate : cancelGate)

    const failure = isResume ? resumeFailure : cancelFailure
    if (failure) {
      await route.fulfill({
        contentType: 'application/json',
        body: failureBody(failure),
        status: failure.status,
      })
      return
    }

    await applyCancellationChange(isResume)
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(subscriptionSummaryResponse(state)),
      status: 200,
    })
  }

  async function handleAsaasPage(route: Route) {
    await route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><meta charset="utf-8"><title>Asaas</title><h1>Página segura do Asaas</h1>',
      status: 200,
    })
  }

  return {
    accessRequests,
    summaryRequests,
    profileReads,
    profileSaves,
    checkoutRequests,
    cancelRequests,
    resumeRequests,

    async install() {
      await apply(state)
      await page.route(SUBSCRIPTION_READ_URL, handleSubscriptionRead)
      await page.route(BILLING_PROFILE_URL, handleBillingProfile)
      await page.route(START_CHECKOUT_URL, handleStartCheckout)
      await page.route(CANCELLATION_URL, handleCancellation)
      await page.route(ASAAS_PAGE_URL, handleAsaasPage)
    },

    async mockTrial(dates = {}, extras = {}) {
      await switchTo({ kind: 'trial', ...trialDates(dates), ...extras })
    },

    async mockBlockedAfterTrial(dates = {}, extras = {}) {
      await switchTo({
        kind: 'blocked-after-trial',
        ...endedTrialDates(dates),
        ...extras,
      })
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

    async mockInitialPaymentPending({ origin, latestCheckout, ...dates }) {
      await switchTo({
        kind: 'initial-payment-pending',
        origin,
        ...(origin === 'trial' ? trialDates(dates) : endedTrialDates(dates)),
        ...(latestCheckout ? { latestCheckout } : {}),
      })
    },

    async mockActive(options = {}) {
      await switchTo(activeState({}, options))
    },

    // The current state serves `reads` more summary reads; the next one is already active.
    async mockActiveAfterSummaryReads(reads, options = {}) {
      const dates = hasTrialDates(state)
        ? { trialStartedAt: state.trialStartedAt, trialEndsAt: state.trialEndsAt }
        : {}
      upcomingState = { servedReads: reads, next: activeState(dates, options) }
    },

    async mockScheduledCancellation(options = {}) {
      await switchTo(cancelledState('cancellation-scheduled', options))
    },

    async mockBlockedAfterCancellation(options = {}) {
      await switchTo(cancelledState('blocked-after-cancellation', options))
    },

    mockSummaryPatch(patch) {
      summaryPatch = patch
    },

    mockCancelSubscription(failure, options = {}) {
      const { gate, release } = holdResponse(options.isHeld)
      cancelFailure = failure
      cancelGate = gate

      return { release }
    },

    mockResumeSubscription(failure, options = {}) {
      const { gate, release } = holdResponse(options.isHeld)
      resumeFailure = failure
      resumeGate = gate

      return { release }
    },

    async mockUnavailable(status = 500) {
      await switchTo({ kind: 'unavailable', status })
    },

    async mockPaymentRequired(pattern) {
      const requests: URL[] = []

      await page.route(pattern, async (route) => {
        if (!isApiRequest(route)) {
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

    mockBillingProfile(profile) {
      billingProfile = profile
    },

    mockSaveBillingProfile(failure) {
      saveFailure = failure
    },

    mockStartCheckout(response = { checkoutUrl: ASAAS_CARD_CHECKOUT_URL }, options = {}) {
      const { gate, release } = holdResponse(options.isHeld)
      checkoutResponse = response
      checkoutGate = gate

      return { release }
    },
  }
}
