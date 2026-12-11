import type { Ref } from 'react'
import type { BillingProfile } from '@scoops/core/billing/domain/entities'

import { ACTIVE_SUBSCRIPTION_COPY } from '@/ui/billing/constants/billing-copy'
import { Icon } from '@/ui/shared/widgets/components/icon'

import type { ActiveSubscriptionModel } from '../describe-subscription'
import { BillingSummaryCards } from '../billing-summary-cards'
import { PeriodProgress } from '../period-progress'
import { PlanCard } from '../plan-card'
import { CancelSubscriptionButton } from './cancel-subscription-button'

export type ActiveViewProps = ActiveSubscriptionModel & {
  billingProfile?: BillingProfile | null
  canCancel: boolean
  isLoadingBillingProfile: boolean
  monthlyPrice: string
  nextChargeHeadingRef?: Ref<HTMLHeadingElement>
  planName: string
  onCancelSubscription: () => void
  onEditBillingData: () => void
}

export const ActiveView = ({
  billingProfile,
  canCancel,
  isLoadingBillingProfile,
  monthlyPrice,
  nextChargeDate,
  nextChargeDetail,
  nextChargeHeadingRef,
  paidOn,
  paymentMethod,
  percentage,
  planName,
  renewalLabel,
  renewsOn,
  onCancelSubscription,
  onEditBillingData,
}: ActiveViewProps) => {
  return (
    <>
      <PlanCard
        aside={
          <>
            <span className='hidden size-[38px] items-center justify-center rounded-xl bg-card text-primary sm:flex'>
              <Icon className='size-[19px]' name='calendar' />
            </span>
            <div className='flex flex-col gap-1'>
              <h3
                className='flex flex-col gap-1 rounded-sm'
                ref={nextChargeHeadingRef}
                tabIndex={-1}
              >
                <span className='text-[11px] font-black tracking-[1.1px] text-primary'>
                  {ACTIVE_SUBSCRIPTION_COPY.nextChargeLabel}
                </span>{' '}
                <span className='text-base font-black text-foreground sm:text-lg'>
                  {nextChargeDate}
                </span>
              </h3>
              <p className='text-xs font-medium leading-[1.45] text-muted-foreground'>
                {nextChargeDetail}
              </p>
            </div>
            <p className='flex items-center gap-[7px] text-xs font-bold text-primary'>
              <Icon className='size-[13px]' name='refresh' />
              {renewalLabel}
            </p>
            {canCancel ? (
              <CancelSubscriptionButton
                onClick={onCancelSubscription}
                placement='panel'
              />
            ) : null}
          </>
        }
        eyebrow='SEU PLANO'
        hasConditions={false}
        monthlyPrice={monthlyPrice}
        planName={planName}
      >
        <PeriodProgress
          endLabel={`Renova em ${renewsOn}`}
          percentage={percentage}
          startLabel={`Pago em ${paidOn}`}
        />
      </PlanCard>
      <BillingSummaryCards
        billingProfile={billingProfile}
        isLoadingBillingProfile={isLoadingBillingProfile}
        onEditBillingData={onEditBillingData}
        paymentMethod={{ state: 'active', paymentMethod }}
      />
      {canCancel ? (
        <CancelSubscriptionButton onClick={onCancelSubscription} placement='page' />
      ) : null}
    </>
  )
}
