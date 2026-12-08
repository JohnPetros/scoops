import type { BillingProfile } from '@scoops/core/billing/domain/entities'

import {
  PENDING_PAYMENT_COPY,
  REFRESH_STATUS_LABEL,
} from '@/ui/billing/constants/billing-copy'
import { Button } from '@/ui/shadcn/button'
import { Icon } from '@/ui/shared/widgets/components/icon'

import type { PendingPaymentModel } from '../describe-subscription'
import { BillingSummaryCards } from '../billing-summary-cards'
import { PlanCard } from '../plan-card'
import { StatusBanner } from '../status-banner'
import { TrialProgress } from '../trial-progress'

export type PendingPaymentViewProps = PendingPaymentModel & {
  billingProfile?: BillingProfile | null
  isLoadingBillingProfile: boolean
  monthlyPrice: string
  planName: string
  onEditBillingData: () => void
  onRefresh: () => void
}

export const PendingPaymentView = ({
  accessDescription,
  accessTitle,
  bannerDescription,
  billingProfile,
  isLoadingBillingProfile,
  lastCheckedLabel,
  monthlyPrice,
  paymentMethodType,
  planName,
  trialProgress,
  onEditBillingData,
  onRefresh,
}: PendingPaymentViewProps) => {
  return (
    <>
      <StatusBanner
        actions={
          <>
            <Button
              className='h-12 w-full gap-[7px] rounded-xl bg-card px-[18px] sm:h-10 sm:w-auto sm:rounded-[10px]'
              onClick={onRefresh}
              type='button'
              variant='outline'
            >
              <Icon className='size-[15px]' name='refresh' />
              {/* The span escapes the global `font: inherit` rule for buttons. */}
              <span className='text-sm font-extrabold sm:text-[13px]'>
                {REFRESH_STATUS_LABEL}
              </span>
            </Button>
            <p className='text-center text-[11px] font-semibold text-info sm:text-right'>
              {lastCheckedLabel}
            </p>
          </>
        }
        description={bannerDescription}
        icon='shield-check'
        role='status'
        title={PENDING_PAYMENT_COPY.bannerTitle}
        tone='info'
      />
      <PlanCard
        aside={
          <>
            <span className='hidden size-[38px] items-center justify-center rounded-xl bg-card text-primary sm:flex'>
              <Icon className='size-[19px]' name='lock-open' />
            </span>
            <div className='flex flex-col gap-1'>
              <p className='text-base font-black text-foreground sm:text-lg'>
                {accessTitle}
              </p>
              <p className='text-xs font-medium leading-[1.45] text-foreground'>
                {accessDescription}
              </p>
            </div>
          </>
        }
        eyebrow='SEU PLANO'
        monthlyPrice={monthlyPrice}
        planName={planName}
      >
        {trialProgress ? <TrialProgress {...trialProgress} /> : null}
      </PlanCard>
      <BillingSummaryCards
        billingProfile={billingProfile}
        isLoadingBillingProfile={isLoadingBillingProfile}
        onEditBillingData={onEditBillingData}
        paymentMethod={{ state: 'pending', paymentMethodType }}
      />
    </>
  )
}
