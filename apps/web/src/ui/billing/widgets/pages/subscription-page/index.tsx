import { BillingErrorState } from '@/ui/billing/widgets/components/billing-error-state'
import { BillingLoadingState } from '@/ui/billing/widgets/components/billing-loading-state'
import { BillingPageHeader } from '@/ui/billing/widgets/components/billing-page-header'
import { BillingDetailsDialog } from '@/ui/billing/widgets/components/billing-details-dialog'
import { CheckoutSummaryDialog } from '@/ui/billing/widgets/components/checkout-summary-dialog'

import { ActiveView } from './active-view'
import { BlockedView } from './blocked-view'
import { CheckoutReturnMessage } from './checkout-return-message'
import { PendingPaymentView } from './pending-payment-view'
import { PreparingView } from './preparing-view'
import { SubscriptionStatusPill } from './subscription-status-pill'
import { TrialView } from './trial-view'
import { useSubscriptionPage } from './use-subscription-page'

export const SubscriptionPage = () => {
  const {
    view,
    statusPill,
    checkoutReturnMessage,
    trialView,
    blockedView,
    pendingPaymentView,
    activeView,
    detailsDialog,
    summaryDialog,
    handleRetry,
  } = useSubscriptionPage()

  return (
    <div className='flex flex-1 flex-col gap-3.5 sm:gap-[18px]'>
      <BillingPageHeader
        subtitle='Gerencie seu plano, pagamento e documentos fiscais.'
        title='Assinatura'
      >
        {statusPill && <SubscriptionStatusPill {...statusPill} />}
      </BillingPageHeader>

      {checkoutReturnMessage && <CheckoutReturnMessage {...checkoutReturnMessage} />}
      {view === 'loading' && <BillingLoadingState label='Carregando assinatura...' />}
      {view === 'error' && (
        <BillingErrorState
          message='Não foi possível carregar a assinatura. Tente novamente.'
          onRetry={handleRetry}
        />
      )}
      {view === 'preparing' && <PreparingView />}
      {trialView && <TrialView {...trialView} />}
      {blockedView && <BlockedView {...blockedView} />}
      {pendingPaymentView && <PendingPaymentView {...pendingPaymentView} />}
      {activeView && <ActiveView {...activeView} />}

      <BillingDetailsDialog {...detailsDialog} />
      {summaryDialog && <CheckoutSummaryDialog {...summaryDialog} />}
    </div>
  )
}
