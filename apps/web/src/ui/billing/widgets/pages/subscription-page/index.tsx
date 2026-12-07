import { BillingErrorState } from '@/ui/billing/widgets/components/billing-error-state'
import { BillingLoadingState } from '@/ui/billing/widgets/components/billing-loading-state'
import { BillingPageHeader } from '@/ui/billing/widgets/components/billing-page-header'

import { BlockedView } from './blocked-view'
import { PreparingView } from './preparing-view'
import { SubscriptionStatusPill } from './subscription-status-pill'
import { TrialView } from './trial-view'
import { useSubscriptionPage } from './use-subscription-page'

export const SubscriptionPage = () => {
  const {
    view,
    statusPill,
    planName,
    monthlyPrice,
    trialEndDate,
    trialProgress,
    blockedTitle,
    checkoutNotice,
    handleRetry,
    handleSubscribe,
  } = useSubscriptionPage()

  return (
    <div className='flex flex-1 flex-col gap-3.5 sm:gap-[18px]'>
      <BillingPageHeader
        subtitle='Gerencie seu plano, pagamento e documentos fiscais.'
        title='Assinatura'
      >
        {statusPill && <SubscriptionStatusPill {...statusPill} />}
      </BillingPageHeader>

      {view === 'loading' && <BillingLoadingState label='Carregando assinatura...' />}
      {view === 'error' && (
        <BillingErrorState
          message='Não foi possível carregar a assinatura. Tente novamente.'
          onRetry={handleRetry}
        />
      )}
      {view === 'preparing' && <PreparingView />}
      {view === 'trial' && trialProgress && (
        <TrialView
          endDate={trialEndDate}
          monthlyPrice={monthlyPrice}
          notice={checkoutNotice}
          onSubscribe={handleSubscribe}
          planName={planName}
          progress={trialProgress}
        />
      )}
      {view === 'blocked' && (
        <BlockedView
          monthlyPrice={monthlyPrice}
          notice={checkoutNotice}
          onSubscribe={handleSubscribe}
          planName={planName}
          title={blockedTitle}
        />
      )}
    </div>
  )
}
