import { useEffect, useRef } from 'react'
import {
  type BillingAccess,
  BillingAccessLevel,
  BillingAccessPendingStatus,
  SubscriptionStatus,
  type SubscriptionSummary,
} from '@scoops/core/billing/domain/structures'
import { UserProfile } from '@scoops/core/identity/domain/structures'

import { type BlockedModule, MODULE_ENTRY_ROUTES } from '@/constants/routes'
import {
  BLOCKED_FEATURES_LABEL,
  describeSubscriptionEndedReason,
  EMAIL_USED_TRIAL_MESSAGE,
} from '@/ui/billing/constants/billing-copy'
import { useBillingAccessQuery } from '@/ui/billing/hooks/use-billing-access-query'
import { useFormatLastAccessDate } from '@/ui/billing/hooks/use-format-last-access-date'
import { useSubscriptionSummaryQuery } from '@/ui/billing/hooks/use-subscription-summary-query'
import type { BillingPanelAction } from '@/ui/billing/widgets/components/billing-panel-actions'
import type { BillingStatusPanelProps } from '@/ui/billing/widgets/components/billing-status-panel'
import { useEstablishmentSettingsQuery } from '@/ui/identity/hooks/use-establishment-settings-query'
import { useAuthContext } from '@/ui/shared/hooks/use-auth-context'
import { useFormatDate } from '@/ui/shared/hooks/use-format-date'
import { useNavigation } from '@/ui/shared/hooks/use-navigation'

import type { BlockedModulePageProps } from '.'

const MODULES: Record<BlockedModule, { title: string; subtitle: string }> = {
  mrp: {
    title: 'Produtos',
    subtitle: 'Cadastre e organize os produtos da sua loja.',
  },
  pdv: {
    title: 'Pedidos',
    subtitle: 'Acompanhe e gerencie os pedidos da loja.',
  },
  analytics: {
    title: 'Dashboard',
    subtitle: 'Acompanhe as vendas e o estoque da sua loja.',
  },
}

const OPERATOR_REASON = `A assinatura da loja não está ativa, por isso ${BLOCKED_FEATURES_LABEL} estão bloqueados. Peça a um gerente para regularizar a assinatura. Os dados da loja continuam guardados.`

const ACCOUNT_ACTION: BillingPanelAction = {
  icon: 'user-round',
  label: 'Minha conta',
  route: 'account',
  variant: 'outline',
}

const MANAGER_ACTIONS: readonly BillingPanelAction[] = [
  {
    icon: 'credit-card',
    label: 'Ver assinatura',
    route: 'subscription',
    variant: 'default',
  },
  ACCOUNT_ACTION,
]

const OPERATOR_ACTIONS: readonly BillingPanelAction[] = [ACCOUNT_ACTION]

export type BlockedModuleView = 'loading' | 'error' | 'manager' | 'operator' | 'pending'

export type BlockedModulePanel = Pick<
  BillingStatusPanelProps,
  'description' | 'icon' | 'role' | 'title' | 'tone'
> & {
  actions: readonly BillingPanelAction[]
  footnote?: string
}

type SelectBlockedModuleViewParams = {
  access?: BillingAccess
  hasAccessFailed: boolean
  hasAccount: boolean
  hasDetailsFailed: boolean
  isManager: boolean
  subscription?: SubscriptionSummary
  timeZone?: string
}

// A cancellation explains the block only once the subscription is blocked.
function readEndedCancellation(subscription?: SubscriptionSummary) {
  if (subscription?.status !== SubscriptionStatus.Blocked) return undefined

  return subscription.cancellation
}

// Only a trial end is told in the shop's timezone; a cancelled cycle's end is not.
function needsShopTimeZone(subscription?: SubscriptionSummary) {
  return Boolean(subscription?.trialEndsAt && !readEndedCancellation(subscription))
}

// A Manager's reason needs the summary, and the shop's timezone when it has a date.
// A `pending` summary here was cached before the block, so it gives no reason yet.
function selectManagerView({
  hasDetailsFailed,
  subscription,
  timeZone,
}: SelectBlockedModuleViewParams): BlockedModuleView {
  const isWaiting =
    !subscription ||
    subscription.status === BillingAccessPendingStatus ||
    (needsShopTimeZone(subscription) && !timeZone)
  if (!isWaiting) return 'manager'

  return hasDetailsFailed ? 'error' : 'loading'
}

function selectBlockedModuleView(
  params: SelectBlockedModuleViewParams,
): BlockedModuleView {
  const { access, hasAccessFailed, hasAccount, isManager } = params
  if (!hasAccount) return 'loading'
  if (!access) return hasAccessFailed ? 'error' : 'loading'
  if (access.status === BillingAccessPendingStatus) return 'pending'
  // A full level leaves the page, so it only waits for the navigation.
  if (access.level === BillingAccessLevel.Full) return 'loading'

  return isManager ? selectManagerView(params) : 'operator'
}

function useManagerReason(subscription?: SubscriptionSummary, timeZone?: string) {
  const formatDate = useFormatDate()
  const formatLastAccessDate = useFormatLastAccessDate()
  const cancellation = readEndedCancellation(subscription)
  if (cancellation) {
    return describeSubscriptionEndedReason(
      formatLastAccessDate(cancellation.accessEndsAt),
    )
  }
  if (subscription?.trialUsedByEmail) {
    return `${EMAIL_USED_TRIAL_MESSAGE} ${BLOCKED_FEATURES_LABEL} estão bloqueados. Seus dados continuam guardados.`
  }

  const trialEndsAt = subscription?.trialEndsAt
  const endDate = trialEndsAt
    ? ` em ${formatDate(trialEndsAt, { day: 'numeric', month: 'long', year: 'numeric', timeZone })}`
    : ''

  return `O teste da sua loja terminou${endDate} sem pagamento confirmado. Assine o Scoops Completo para voltar a usar ${BLOCKED_FEATURES_LABEL}. Seus dados continuam guardados.`
}

function describePendingPanel(title: string, isManager: boolean): BlockedModulePanel {
  return {
    actions: isManager ? [ACCOUNT_ACTION] : [],
    description: `Isso leva só alguns instantes. Esta página se atualiza sozinha e ${title} abre assim que os 14 dias do Scoops Completo estiverem liberados.`,
    icon: 'loader',
    role: 'status',
    title: 'Estamos preparando seu período de teste',
    tone: 'info',
  }
}

function describeBlockedPanel(
  title: string,
  content: Pick<BlockedModulePanel, 'actions' | 'description' | 'footnote'>,
): BlockedModulePanel {
  return {
    ...content,
    icon: 'lock',
    role: 'alert',
    title: `${title} está bloqueado`,
    tone: 'danger',
  }
}

// Only Managers may read the summary and the shop settings.
function useManagerBlockDetails(isNeeded: boolean) {
  const { subscription, subscriptionError, refetchSubscription } =
    useSubscriptionSummaryQuery({ isEnabled: isNeeded })
  const isTimeZoneNeeded = needsShopTimeZone(subscription)
  const {
    settings,
    error: settingsError,
    refetch: refetchSettings,
  } = useEstablishmentSettingsQuery({ isEnabled: isNeeded && isTimeZoneNeeded })

  function refetchDetails() {
    if (!isNeeded) return

    void refetchSubscription()
    if (isTimeZoneNeeded) void refetchSettings()
  }

  return {
    subscription,
    timeZone: settings?.establishment.timeZone,
    hasDetailsFailed: Boolean(subscriptionError || settingsError),
    refetchDetails,
  }
}

function useReturnOnFullAccess(
  access: BillingAccess | undefined,
  isFetchedAfterMount: boolean,
  path: string,
) {
  const { navigateToPath } = useNavigation()
  const hasReturnedRef = useRef(false)

  useEffect(() => {
    if (hasReturnedRef.current || !isFetchedAfterMount) return
    if (access?.level !== BillingAccessLevel.Full) return

    hasReturnedRef.current = true
    // Replaces the entry, so that going back does not bounce through this page.
    void navigateToPath(path, { replace: true })
  }, [access?.level, isFetchedAfterMount, navigateToPath, path])
}

function useFocusOnArrival(view: BlockedModuleView) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (view === 'loading' || view === 'error') return

    panelRef.current?.focus()
  }, [view])

  return panelRef
}

export function useBlockedModulePage({ module, returnTo }: BlockedModulePageProps) {
  const { account } = useAuthContext()
  const isManager = account?.profile === UserProfile.Manager
  const { title, subtitle } = MODULES[module]
  const {
    billingAccess,
    billingAccessError,
    isBillingAccessFetchedAfterMount,
    refetchBillingAccess,
  } = useBillingAccessQuery()
  const isBlocked =
    billingAccess !== undefined &&
    billingAccess.level !== BillingAccessLevel.Full &&
    billingAccess.status !== BillingAccessPendingStatus
  const { subscription, timeZone, hasDetailsFailed, refetchDetails } =
    useManagerBlockDetails(isManager && isBlocked)
  const view = selectBlockedModuleView({
    access: billingAccess,
    hasAccessFailed: Boolean(billingAccessError),
    hasAccount: Boolean(account),
    hasDetailsFailed,
    isManager,
    subscription,
    timeZone,
  })
  const panelRef = useFocusOnArrival(view)
  const managerReason = useManagerReason(subscription, timeZone)

  useReturnOnFullAccess(
    billingAccess,
    isBillingAccessFetchedAfterMount,
    returnTo ?? MODULE_ENTRY_ROUTES[module],
  )

  function describePanel() {
    if (view === 'pending') return describePendingPanel(title, isManager)
    if (view === 'operator') {
      return describeBlockedPanel(title, {
        actions: OPERATOR_ACTIONS,
        description: OPERATOR_REASON,
      })
    }
    if (view !== 'manager') return undefined

    return describeBlockedPanel(title, {
      actions: MANAGER_ACTIONS,
      description: managerReason,
      footnote: 'Continuam disponíveis: Assinatura e Minha conta.',
    })
  }

  function handleRetry() {
    void refetchBillingAccess()
    refetchDetails()
  }

  return {
    view,
    title,
    subtitle,
    panel: describePanel(),
    panelRef,
    handleRetry,
  }
}
