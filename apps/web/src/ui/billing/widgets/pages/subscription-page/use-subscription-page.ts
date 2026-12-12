import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import type { BillingProfile } from '@scoops/core/billing/domain/entities'
import {
  BillingAccessPendingStatus,
  PaymentMethodType,
  type SubscriptionSummary,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'
import { subscriptionSearchSchema } from '@scoops/validation'

import { ROUTES } from '@/constants/routes'
import {
  ACTIVE_SUBSCRIPTION_COPY,
  describeCancellationScheduled,
  describeSubscriptionEndedTitle,
  EMAIL_USED_TRIAL_MESSAGE,
  PENDING_PAYMENT_COPY,
} from '@/ui/billing/constants/billing-copy'
import { hasRevocablePixAuthorization } from '@/ui/billing/constants/payment-method-presentation'
import { useBillingAccessQuery } from '@/ui/billing/hooks/use-billing-access-query'
import { useBillingProfileQuery } from '@/ui/billing/hooks/use-billing-profile-query'
import { useFormatLastAccessDate } from '@/ui/billing/hooks/use-format-last-access-date'
import { useSubscriptionSummaryQuery } from '@/ui/billing/hooks/use-subscription-summary-query'
import { useEstablishmentSettingsQuery } from '@/ui/identity/hooks/use-establishment-settings-query'
import type { BillingDetailsDialogProps } from '@/ui/billing/widgets/components/billing-details-dialog'
import type { CancelSubscriptionDialogProps } from '@/ui/billing/widgets/components/cancel-subscription-dialog'
import type { CheckoutSummaryDialogProps } from '@/ui/billing/widgets/components/checkout-summary-dialog'
import { useFormatCurrency } from '@/ui/shared/hooks/use-format-currency'
import { useFormatDate } from '@/ui/shared/hooks/use-format-date'
import { useExternalNavigation, useNavigation } from '@/ui/shared/hooks/use-navigation'
import { useUrlPathname } from '@/ui/shared/hooks/use-url-pathname'
import { showErrorToast } from '@/ui/shared/notifications'

import {
  type ActiveSubscriptionModel,
  describeActiveSubscription,
  describeOpenCheckout,
  describePendingPayment,
  describeScheduledCancellation,
  describeTrialProgress,
  type FormatDate,
  type FormatLastAccessDate,
  formatLongDate,
  isTrialValid,
  type OpenCheckoutModel,
  type PendingPaymentModel,
  readActivePeriod,
  type ScheduledCancellationModel,
} from './describe-subscription'
import type { CheckoutReturnMessageProps } from './checkout-return-message'
import type { CheckoutReturn } from './checkout-return-message/use-checkout-return-message'
import type { ActiveViewProps } from './active-view'
import type { BlockedViewProps } from './blocked-view'
import type { OpenCheckoutNoticeProps } from './open-checkout-notice'
import type { PendingPaymentViewProps } from './pending-payment-view'
import type { ScheduledCancellationViewProps } from './scheduled-cancellation-view'
import { SCHEDULED_CANCELLATION_PILL } from './subscription-status-pill'
import type { TrialViewProps } from './trial-view'

// The later reads cover a browser clock that runs ahead of the server.
const TRIAL_END_REFRESH_DELAYS_IN_MS = [0, 10_000, 60_000]
const BILLING_PROFILE_UNAVAILABLE_MESSAGE =
  'Não foi possível carregar seus dados de faturamento. Tente novamente.'

export type SubscriptionView =
  | 'loading'
  | 'error'
  | 'preparing'
  | 'trial'
  | 'blocked'
  | 'pending-payment'
  | 'active'
  | 'cancellation-scheduled'

const CHECKOUT_VIEWS: readonly SubscriptionView[] = [
  'trial',
  'blocked',
  'pending-payment',
  'active',
]
// A scheduled cancellation shows the billing data but no checkout return message.
const BILLING_PROFILE_VIEWS: readonly SubscriptionView[] = [
  ...CHECKOUT_VIEWS,
  'cancellation-scheduled',
]

type SelectSubscriptionViewParams = {
  hasFailed: boolean
  subscription?: SubscriptionSummary
  timeZone?: string
}

// A paid subscription needs its period; a scheduled cancellation, also who asked for it.
function selectPaidView(
  subscription: SubscriptionSummary,
  unresolvedView: SubscriptionView,
  timeZone?: string,
): SubscriptionView {
  const hasPeriod = Boolean(readActivePeriod(subscription))
  if (subscription.status === SubscriptionStatus.Active) {
    return hasPeriod ? 'active' : 'error'
  }
  if (!hasPeriod || !subscription.cancellation) return 'error'

  return timeZone ? 'cancellation-scheduled' : unresolvedView
}

// The dates are only shown in the shop's timezone, so a dated view waits for it.
function selectSubscriptionView({
  hasFailed,
  subscription,
  timeZone,
}: SelectSubscriptionViewParams): SubscriptionView {
  const unresolvedView = hasFailed ? 'error' : 'loading'
  if (!subscription) return unresolvedView

  const { status, trialStartedAt, trialEndsAt } = subscription
  if (status === BillingAccessPendingStatus) return 'preparing'
  if (
    status === SubscriptionStatus.Active ||
    status === SubscriptionStatus.CancellationScheduled
  ) {
    return selectPaidView(subscription, unresolvedView, timeZone)
  }
  if (status === SubscriptionStatus.InitialPaymentPending) {
    return timeZone ? 'pending-payment' : unresolvedView
  }
  if (status === SubscriptionStatus.Blocked) {
    return !trialEndsAt || timeZone ? 'blocked' : unresolvedView
  }
  if (status !== SubscriptionStatus.Trial || !trialStartedAt || !trialEndsAt) {
    return 'error'
  }

  return timeZone ? 'trial' : unresolvedView
}

type DescribeStatusPillParams = {
  formatDate: FormatDate
  isTrialEnding?: boolean
  subscription?: SubscriptionSummary
  timeZone?: string
  view: SubscriptionView
}

function describeStatusPill({
  formatDate,
  isTrialEnding,
  subscription,
  timeZone,
  view,
}: DescribeStatusPillParams) {
  if (view === 'preparing') {
    return { icon: 'loader', label: 'Preparando teste', tone: 'info' } as const
  }
  if (view === 'blocked') {
    return { icon: 'lock', label: 'Bloqueada', tone: 'danger' } as const
  }
  if (view === 'pending-payment') {
    return {
      icon: 'hourglass',
      label: PENDING_PAYMENT_COPY.pillLabel,
      tone: 'info',
    } as const
  }
  if (view === 'active') {
    return {
      icon: 'circle-check',
      label: ACTIVE_SUBSCRIPTION_COPY.pillLabel,
      tone: 'success',
    } as const
  }
  if (view === 'cancellation-scheduled') return SCHEDULED_CANCELLATION_PILL
  if (view !== 'trial' || !subscription?.trialEndsAt) return undefined

  const endDay = formatDate(subscription.trialEndsAt, {
    day: 'numeric',
    month: 'long',
    timeZone,
  })

  return {
    icon: 'hourglass',
    label: `Em teste até ${endDay}`,
    tone: isTrialEnding ? 'warning' : 'info',
  } as const
}

function describeBlockedTitle(
  formatDate: FormatDate,
  formatLastAccessDate: FormatLastAccessDate,
  { cancellation, trialEndsAt, trialUsedByEmail }: SubscriptionSummary,
  timeZone?: string,
) {
  if (cancellation) {
    return describeSubscriptionEndedTitle(formatLastAccessDate(cancellation.accessEndsAt))
  }
  if (trialUsedByEmail) return EMAIL_USED_TRIAL_MESSAGE
  if (!trialEndsAt) return 'O teste terminou sem pagamento confirmado'

  return `O teste terminou em ${formatLongDate(formatDate, trialEndsAt, timeZone)} sem pagamento confirmado`
}

// The access read is the poll; once it leaves `pending` the summary is read again.
function useSummaryRefreshAfterPreparation(
  isPreparing: boolean,
  refetchSubscription: () => unknown,
) {
  const { billingAccess, billingAccessUpdatedAt } = useBillingAccessQuery({
    isEnabled: isPreparing,
    keepsPolling: true,
  })
  const accessStatus = billingAccess?.status

  useEffect(() => {
    if (!isPreparing || !billingAccessUpdatedAt) return
    if (accessStatus === BillingAccessPendingStatus) return

    void refetchSubscription()
  }, [isPreparing, accessStatus, billingAccessUpdatedAt, refetchSubscription])
}

// The server owns expiry, so an open page reads the summary again when the trial ends.
function useSummaryRefreshAtTrialEnd(
  trialEndsAt: number | undefined,
  refetchSubscription: () => unknown,
) {
  useEffect(() => {
    if (trialEndsAt === undefined) return

    const remainingInMs = trialEndsAt - Date.now()
    if (remainingInMs <= 0) return

    const timeouts = TRIAL_END_REFRESH_DELAYS_IN_MS.map((delayInMs) =>
      setTimeout(() => void refetchSubscription(), remainingInMs + delayInMs),
    )

    return () => timeouts.forEach(clearTimeout)
  }, [trialEndsAt, refetchSubscription])
}

// The summary is read again when preparation finishes and when the trial ends.
function useSummaryRefresh(
  subscription: SubscriptionSummary | undefined,
  refetchSubscription: () => unknown,
) {
  const status = subscription?.status
  useSummaryRefreshAfterPreparation(
    status === BillingAccessPendingStatus,
    refetchSubscription,
  )
  useSummaryRefreshAtTrialEnd(
    status === SubscriptionStatus.Trial
      ? subscription?.trialEndsAt?.getTime()
      : undefined,
    refetchSubscription,
  )
}

type DetailsOrigin = 'first-entry' | 'summary' | 'page'

type CheckoutDialogState = {
  dialog: 'closed' | 'details' | 'summary'
  detailsOrigin: DetailsOrigin
  paymentMethod: PaymentMethodType
}

const CLOSED_DIALOG: CheckoutDialogState = {
  dialog: 'closed',
  detailsOrigin: 'first-entry',
  paymentMethod: PaymentMethodType.Card,
}

// Focus returns to the control that opened the dialog, or to the fallback when there is
// none, as with `?checkout=start` or a cancel action that a new read removed.
function useFinalFocus(fallbackRef: RefObject<HTMLElement | null>) {
  const openerRef = useRef<HTMLElement | null>(null)

  function rememberOpener() {
    const { activeElement } = document
    openerRef.current =
      activeElement instanceof HTMLElement && activeElement !== document.body
        ? activeElement
        : null
  }

  function getFinalFocusTarget() {
    const opener = openerRef.current

    return opener?.isConnected ? opener : fallbackRef.current
  }

  return { rememberOpener, getFinalFocusTarget }
}

type UseCheckoutDialogsParams = {
  billingProfile?: BillingProfile | null
  isLoadingBillingProfile: boolean
  subscribeButtonRef: RefObject<HTMLButtonElement | null>
  refetchBillingProfile: () => unknown
}

function useCheckoutDialogs({
  billingProfile,
  isLoadingBillingProfile,
  subscribeButtonRef,
  refetchBillingProfile,
}: UseCheckoutDialogsParams) {
  const [state, setState] = useState(CLOSED_DIALOG)
  const [requestedPaymentMethod, setRequestedPaymentMethod] =
    useState<PaymentMethodType>()
  const { rememberOpener, getFinalFocusTarget } = useFinalFocus(subscribeButtonRef)

  useEffect(() => {
    if (!requestedPaymentMethod || billingProfile === undefined) return

    setRequestedPaymentMethod(undefined)
    setState({
      dialog: billingProfile ? 'summary' : 'details',
      detailsOrigin: 'first-entry',
      paymentMethod: requestedPaymentMethod,
    })
  }, [requestedPaymentMethod, billingProfile])

  // A request made while the billing data is still loading opens once it arrives.
  function openCheckout(paymentMethod: PaymentMethodType = PaymentMethodType.Card) {
    rememberOpener()
    if (billingProfile === undefined && !isLoadingBillingProfile) {
      showErrorToast(BILLING_PROFILE_UNAVAILABLE_MESSAGE)
      void refetchBillingProfile()
      return
    }

    setRequestedPaymentMethod(paymentMethod)
  }

  function openBillingDataEditor() {
    rememberOpener()
    setState((current) => ({ ...current, dialog: 'details', detailsOrigin: 'page' }))
  }

  function handleEditFromSummary(paymentMethod: PaymentMethodType) {
    setState({ dialog: 'details', detailsOrigin: 'summary', paymentMethod })
  }

  function handleDetailsSaved() {
    setState((current) => ({
      ...current,
      dialog: current.detailsOrigin === 'page' ? 'closed' : 'summary',
    }))
  }

  function handleDetailsClosed() {
    setState((current) => ({
      ...current,
      dialog: current.detailsOrigin === 'summary' ? 'summary' : 'closed',
    }))
  }

  function handleSummaryClosed() {
    setState((current) => ({ ...current, dialog: 'closed' }))
  }

  return {
    state,
    getFinalFocusTarget,
    openCheckout,
    openBillingDataEditor,
    handleEditFromSummary,
    handleDetailsSaved,
    handleDetailsClosed,
    handleSummaryClosed,
  }
}

type CheckoutDialogs = ReturnType<typeof useCheckoutDialogs>

type DescribeDialogsParams = {
  billingProfile?: BillingProfile | null
  dialogs: CheckoutDialogs
  subscription?: SubscriptionSummary
  timeZone?: string
}

type SubscriptionDialogs = {
  detailsDialog: BillingDetailsDialogProps
  summaryDialog?: CheckoutSummaryDialogProps
}

function describeDialogs({
  billingProfile,
  dialogs,
  subscription,
  timeZone,
}: DescribeDialogsParams): SubscriptionDialogs {
  const { state, getFinalFocusTarget } = dialogs
  // A dialog that closes in favor of the other one leaves focus to the dialog that opens.
  const detailsDialog: BillingDetailsDialogProps = {
    open: state.dialog === 'details',
    billingProfile: state.detailsOrigin === 'first-entry' ? null : billingProfile,
    finalFocus: () => (state.dialog === 'summary' ? false : getFinalFocusTarget()),
    onSaved: dialogs.handleDetailsSaved,
    onClose: dialogs.handleDetailsClosed,
  }
  if (!subscription || !billingProfile) return { detailsDialog }

  const isTrialRunning =
    subscription.status === SubscriptionStatus.Trial && isTrialValid(subscription)
  const summaryDialog: CheckoutSummaryDialogProps = {
    open: state.dialog === 'summary',
    billingProfile,
    monthlyPrice: subscription.monthlyPrice,
    initialPaymentMethod: state.paymentMethod,
    trialEndsAt: isTrialRunning ? subscription.trialEndsAt : undefined,
    timeZone,
    finalFocus: () => (state.dialog === 'details' ? false : getFinalFocusTarget()),
    onEditBillingData: dialogs.handleEditFromSummary,
    onClose: dialogs.handleSummaryClosed,
  }

  return { detailsDialog, summaryDialog }
}

type UseCheckoutSearchParams = {
  view: SubscriptionView
  isProfileSettled: boolean
  openCheckout: () => void
}

// The search value is read once, removed from the address and then acted upon.
function useCheckoutSearch({
  view,
  isProfileSettled,
  openCheckout,
}: UseCheckoutSearchParams) {
  const { search } = useUrlPathname()
  const { navigateToPath } = useNavigation()
  const [checkoutReturn, setCheckoutReturn] = useState<CheckoutReturn>()
  const [isStartRequested, setIsStartRequested] = useState(false)
  const rawCheckout = search.checkout
  const latestNavigateToPathRef = useRef(navigateToPath)
  latestNavigateToPathRef.current = navigateToPath
  const latestOpenCheckoutRef = useRef(openCheckout)
  latestOpenCheckoutRef.current = openCheckout

  useEffect(() => {
    if (rawCheckout === undefined) return

    const { checkout } = subscriptionSearchSchema.parse({ checkout: rawCheckout })
    void latestNavigateToPathRef.current(ROUTES.subscription, { replace: true })
    if (checkout === 'start') setIsStartRequested(true)
    else setCheckoutReturn(checkout)
  }, [rawCheckout])

  useEffect(() => {
    if (!isStartRequested || view === 'loading') return

    const canStart = view === 'trial' || view === 'blocked'
    if (canStart && !isProfileSettled) return

    setIsStartRequested(false)
    if (canStart) latestOpenCheckoutRef.current()
  }, [isStartRequested, view, isProfileSettled])

  function dismissCheckoutReturn() {
    setCheckoutReturn(undefined)
  }

  return { checkoutReturn, dismissCheckoutReturn }
}

function useSubscriptionSource() {
  const { subscription, subscriptionError, subscriptionUpdatedAt, refetchSubscription } =
    useSubscriptionSummaryQuery()
  const {
    settings,
    error: settingsError,
    refetch: refetchSettings,
  } = useEstablishmentSettingsQuery()
  const timeZone = settings?.establishment.timeZone
  const view = selectSubscriptionView({
    hasFailed: Boolean(subscriptionError || settingsError),
    subscription,
    timeZone,
  })

  useSummaryRefresh(subscription, refetchSubscription)

  function handleRetry() {
    void refetchSubscription()
    void refetchSettings()
  }

  function handleRefreshStatus() {
    void refetchSubscription()
  }

  return {
    subscription,
    subscriptionUpdatedAt,
    timeZone,
    view,
    handleRetry,
    handleRefreshStatus,
  }
}

type DescribeViewModelsParams = {
  formatCurrency: ReturnType<typeof useFormatCurrency>
  formatDate: FormatDate
  formatLastAccessDate: FormatLastAccessDate
  subscription?: SubscriptionSummary
  subscriptionUpdatedAt: number
  timeZone?: string
  view: SubscriptionView
}

type ViewModels = {
  trialProgress?: ReturnType<typeof describeTrialProgress>
  openCheckout?: OpenCheckoutModel
  pendingPayment?: PendingPaymentModel
  activeSubscription?: ActiveSubscriptionModel
  scheduledCancellation?: ScheduledCancellationModel
}

function describeScheduledModel({
  formatDate,
  formatLastAccessDate,
  subscription,
  timeZone,
}: Pick<DescribeViewModelsParams, 'formatDate' | 'formatLastAccessDate' | 'timeZone'> & {
  subscription: SubscriptionSummary
}) {
  const { cancellation } = subscription
  const period = readActivePeriod(subscription)
  if (!cancellation || !period) return undefined

  return describeScheduledCancellation({
    cancellation,
    formatDate,
    formatLastAccessDate,
    period,
    timeZone,
  })
}

function describeViewModels({
  formatCurrency,
  formatDate,
  formatLastAccessDate,
  subscription,
  subscriptionUpdatedAt,
  timeZone,
  view,
}: DescribeViewModelsParams): ViewModels {
  if (!subscription) return {}

  const hasSubscribeEntry = view === 'trial' || view === 'blocked'
  const activePeriod = view === 'active' ? readActivePeriod(subscription) : undefined

  return {
    trialProgress:
      view === 'trial'
        ? describeTrialProgress(formatDate, subscription, timeZone)
        : undefined,
    openCheckout: hasSubscribeEntry
      ? describeOpenCheckout({ formatDate, subscription, timeZone })
      : undefined,
    pendingPayment:
      view === 'pending-payment'
        ? describePendingPayment({
            formatCurrency,
            formatDate,
            subscription,
            subscriptionUpdatedAt,
            timeZone,
          })
        : undefined,
    activeSubscription: activePeriod
      ? describeActiveSubscription({
          formatCurrency,
          formatDate,
          period: activePeriod,
          subscription,
        })
      : undefined,
    scheduledCancellation:
      view === 'cancellation-scheduled'
        ? describeScheduledModel({
            formatDate,
            formatLastAccessDate,
            subscription,
            timeZone,
          })
        : undefined,
  }
}

function useOpenCheckoutNotice(
  model: ViewModels['openCheckout'],
  openCheckout: (paymentMethod: PaymentMethodType) => void,
): OpenCheckoutNoticeProps | undefined {
  const { navigateToExternalUrl } = useExternalNavigation()
  if (!model) return undefined

  return {
    description: model.description,
    switchIcon: model.switchIcon,
    switchLabel: model.switchLabel,
    onContinue: () => navigateToExternalUrl(model.checkoutUrl),
    onSwitch: () => openCheckout(model.otherMethod),
  }
}

type DescribeViewsParams = {
  billingProfile?: BillingProfile | null
  formatCurrency: ReturnType<typeof useFormatCurrency>
  formatDate: FormatDate
  formatLastAccessDate: FormatLastAccessDate
  isLoadingBillingProfile: boolean
  models: ViewModels
  openCheckoutNotice?: OpenCheckoutNoticeProps
  subscribeButtonRef: RefObject<HTMLButtonElement | null>
  subscription?: SubscriptionSummary
  timeZone?: string
  view: SubscriptionView
  onEditBillingData: () => void
  onRefreshStatus: () => void
  onSubscribe: () => void
}

type ActiveViewContent = Omit<
  ActiveViewProps,
  'nextChargeHeadingRef' | 'onCancelSubscription'
>

type ScheduledViewContent = Omit<
  ScheduledCancellationViewProps,
  'shouldFocusAccessEnd' | 'onAccessEndFocused' | 'onResumeConflict' | 'onResumed'
>

type SubscriptionViews = {
  trialView?: TrialViewProps
  blockedView?: BlockedViewProps
  pendingPaymentView?: PendingPaymentViewProps
  activeContent?: ActiveViewContent
  scheduledContent?: ScheduledViewContent
}

function describeViews({
  billingProfile,
  formatCurrency,
  formatDate,
  formatLastAccessDate,
  isLoadingBillingProfile,
  models,
  openCheckoutNotice,
  subscribeButtonRef,
  subscription,
  timeZone,
  view,
  onEditBillingData,
  onRefreshStatus,
  onSubscribe,
}: DescribeViewsParams): SubscriptionViews {
  if (!subscription) return {}

  const { trialProgress, pendingPayment, activeSubscription } = models
  const { trialEndsAt } = subscription
  const planName = subscription.planName
  const monthlyPrice = formatCurrency(subscription.monthlyPrice)
  const billing = { billingProfile, isLoadingBillingProfile, onEditBillingData }
  const plan = { monthlyPrice, planName }

  return {
    trialView: trialProgress && {
      endDate: trialEndsAt ? formatLongDate(formatDate, trialEndsAt, timeZone) : '',
      monthlyPrice,
      openCheckout: openCheckoutNotice,
      planName,
      progress: trialProgress,
      subscribeButtonRef,
      onSubscribe,
    },
    blockedView:
      view === 'blocked'
        ? {
            monthlyPrice,
            openCheckout: openCheckoutNotice,
            planName,
            subscribeButtonRef,
            title: describeBlockedTitle(
              formatDate,
              formatLastAccessDate,
              subscription,
              timeZone,
            ),
            onSubscribe,
          }
        : undefined,
    pendingPaymentView: pendingPayment && {
      ...pendingPayment,
      ...billing,
      monthlyPrice,
      planName,
      onRefresh: onRefreshStatus,
    },
    activeContent: activeSubscription && {
      ...activeSubscription,
      ...billing,
      ...plan,
      canCancel: subscription.canCancel,
    },
    scheduledContent: models.scheduledCancellation && {
      ...models.scheduledCancellation,
      ...plan,
      billingProfile,
      isLoadingBillingProfile,
    },
  }
}

type PendingFocus = 'access-end' | 'next-charge' | 'subscribe'

// Keeps where the focus goes next until the view that holds the target is shown.
function usePendingFocus(
  view: SubscriptionView,
  subscribeButtonRef: RefObject<HTMLButtonElement | null>,
) {
  const [pendingFocus, setPendingFocus] = useState<PendingFocus>()
  const nextChargeHeadingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (pendingFocus === 'next-charge' && view === 'active') {
      nextChargeHeadingRef.current?.focus()
    } else if (pendingFocus === 'subscribe' && view === 'blocked') {
      subscribeButtonRef.current?.focus()
    } else return

    setPendingFocus(undefined)
  }, [pendingFocus, view, subscribeButtonRef])

  return { pendingFocus, nextChargeHeadingRef, setPendingFocus }
}

type UseCancellationFlowParams = {
  subscribeButtonRef: RefObject<HTMLButtonElement | null>
  view: SubscriptionView
  onCancellationScheduled: () => void
}

// Cancelling and resuming replace the view that was acted on, so the page keeps the
// dialog, the announcement and where the focus goes next.
function useCancellationFlow({
  subscribeButtonRef,
  view,
  onCancellationScheduled,
}: UseCancellationFlowParams) {
  const formatLastAccessDate = useFormatLastAccessDate()
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const { pendingFocus, nextChargeHeadingRef, setPendingFocus } = usePendingFocus(
    view,
    subscribeButtonRef,
  )
  const { rememberOpener, getFinalFocusTarget } = useFinalFocus(nextChargeHeadingRef)

  useEffect(() => {
    if (view !== 'active') setIsDialogOpen(false)
  }, [view])

  function openDialog() {
    rememberOpener()
    setAnnouncement('')
    setPendingFocus(undefined)
    setIsDialogOpen(true)
  }

  function closeDialog() {
    setIsDialogOpen(false)
  }

  function handleCancelled({ cancellation }: SubscriptionSummary) {
    onCancellationScheduled()
    setPendingFocus('access-end')
    if (!cancellation) return

    const lastAccessDate = formatLastAccessDate(cancellation.accessEndsAt)
    setAnnouncement(describeCancellationScheduled(lastAccessDate))
  }

  function handleResumed(message: string) {
    setAnnouncement(message)
    setPendingFocus('next-charge')
  }

  // The summary read that follows a conflict replaces the view and its action.
  function handleResumeConflict() {
    setPendingFocus('subscribe')
  }

  const handleAccessEndFocused = useCallback(
    () => setPendingFocus(undefined),
    [setPendingFocus],
  )

  return {
    announcement,
    isDialogOpen,
    nextChargeHeadingRef,
    shouldFocusAccessEnd: pendingFocus === 'access-end',
    getFinalFocusTarget,
    openDialog,
    closeDialog,
    handleCancelled,
    handleResumed,
    handleResumeConflict,
    handleAccessEndFocused,
  }
}

type DescribeCancellationViewsParams = {
  activeContent?: ActiveViewContent
  currentPeriodEndsAt?: Date
  flow: ReturnType<typeof useCancellationFlow>
  scheduledContent?: ScheduledViewContent
}

type CancellationViews = {
  // Defined on the views that cancelling and resuming switch between.
  announcement?: string
  activeView?: ActiveViewProps
  cancelDialog?: CancelSubscriptionDialogProps
  scheduledCancellationView?: ScheduledCancellationViewProps
}

function describeCancellationViews({
  activeContent,
  currentPeriodEndsAt,
  flow,
  scheduledContent,
}: DescribeCancellationViewsParams): CancellationViews {
  return {
    announcement: activeContent || scheduledContent ? flow.announcement : undefined,
    activeView: activeContent && {
      ...activeContent,
      nextChargeHeadingRef: flow.nextChargeHeadingRef,
      onCancelSubscription: flow.openDialog,
    },
    // Present with the whole active view, so that a re-read cannot take the dialog away.
    cancelDialog:
      activeContent && currentPeriodEndsAt
        ? {
            open: flow.isDialogOpen,
            currentPeriodEndsAt,
            shouldWarnAboutPix: hasRevocablePixAuthorization(activeContent.paymentMethod),
            finalFocus: flow.getFinalFocusTarget,
            onCancelled: flow.handleCancelled,
            onClose: flow.closeDialog,
          }
        : undefined,
    scheduledCancellationView: scheduledContent && {
      ...scheduledContent,
      shouldFocusAccessEnd: flow.shouldFocusAccessEnd,
      onAccessEndFocused: flow.handleAccessEndFocused,
      onResumeConflict: flow.handleResumeConflict,
      onResumed: flow.handleResumed,
    },
  }
}

type UseSubscriptionViewsParams = {
  billingProfile?: BillingProfile | null
  dialogs: CheckoutDialogs
  isLoadingBillingProfile: boolean
  subscribeButtonRef: RefObject<HTMLButtonElement | null>
  subscription?: SubscriptionSummary
  subscriptionUpdatedAt: number
  timeZone?: string
  view: SubscriptionView
  onCancellationScheduled: () => void
  onRefreshStatus: () => void
}

function useSubscriptionViews({
  billingProfile,
  dialogs,
  isLoadingBillingProfile,
  subscribeButtonRef,
  subscription,
  subscriptionUpdatedAt,
  timeZone,
  view,
  onCancellationScheduled,
  onRefreshStatus,
}: UseSubscriptionViewsParams) {
  const formatCurrency = useFormatCurrency()
  const formatDate = useFormatDate()
  const formatLastAccessDate = useFormatLastAccessDate()
  const models = describeViewModels({
    formatCurrency,
    formatDate,
    formatLastAccessDate,
    subscription,
    subscriptionUpdatedAt,
    timeZone,
    view,
  })
  const openCheckoutNotice = useOpenCheckoutNotice(
    models.openCheckout,
    dialogs.openCheckout,
  )
  const cancellationFlow = useCancellationFlow({
    subscribeButtonRef,
    view,
    onCancellationScheduled,
  })

  function handleSubscribe() {
    dialogs.openCheckout()
  }

  const { activeContent, scheduledContent, ...views } = describeViews({
    billingProfile,
    formatCurrency,
    formatDate,
    formatLastAccessDate,
    isLoadingBillingProfile,
    models,
    openCheckoutNotice,
    subscribeButtonRef,
    subscription,
    timeZone,
    view,
    onEditBillingData: dialogs.openBillingDataEditor,
    onRefreshStatus,
    onSubscribe: handleSubscribe,
  })

  return {
    handleSubscribe,
    statusPill: describeStatusPill({
      formatDate,
      isTrialEnding: models.trialProgress?.isEnding,
      subscription,
      timeZone,
      view,
    }),
    ...views,
    ...describeCancellationViews({
      activeContent,
      currentPeriodEndsAt: subscription?.currentPeriodEndsAt,
      flow: cancellationFlow,
      scheduledContent,
    }),
  }
}

export function useSubscriptionPage() {
  const subscribeButtonRef = useRef<HTMLButtonElement>(null)
  const {
    subscription,
    subscriptionUpdatedAt,
    timeZone,
    view,
    handleRetry,
    handleRefreshStatus,
  } = useSubscriptionSource()
  const {
    billingProfile,
    billingProfileError,
    isLoadingBillingProfile,
    refetchBillingProfile,
  } = useBillingProfileQuery({ isEnabled: BILLING_PROFILE_VIEWS.includes(view) })
  const dialogs = useCheckoutDialogs({
    billingProfile,
    isLoadingBillingProfile,
    subscribeButtonRef,
    refetchBillingProfile,
  })
  const { checkoutReturn, dismissCheckoutReturn } = useCheckoutSearch({
    view,
    isProfileSettled: billingProfile !== undefined || Boolean(billingProfileError),
    openCheckout: dialogs.openCheckout,
  })
  const { handleSubscribe, ...subscriptionViews } = useSubscriptionViews({
    billingProfile,
    dialogs,
    isLoadingBillingProfile,
    subscribeButtonRef,
    subscription,
    subscriptionUpdatedAt,
    timeZone,
    view,
    onCancellationScheduled: dismissCheckoutReturn,
    onRefreshStatus: handleRefreshStatus,
  })

  const checkoutReturnMessage: CheckoutReturnMessageProps | undefined =
    checkoutReturn && CHECKOUT_VIEWS.includes(view)
      ? {
          checkoutReturn,
          timeZone,
          onSubscribe: handleSubscribe,
          onDismiss: dismissCheckoutReturn,
        }
      : undefined

  return {
    view,
    checkoutReturnMessage,
    ...subscriptionViews,
    ...describeDialogs({ billingProfile, dialogs, subscription, timeZone }),
    handleRetry,
  }
}
