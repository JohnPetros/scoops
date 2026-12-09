import type { BillingProfile } from '@scoops/core/billing/domain/entities'

import { ACTIVE_SUBSCRIPTION_COPY } from '@/ui/billing/constants/billing-copy'
import { Icon } from '@/ui/shared/widgets/components/icon'

import type { ActiveSubscriptionModel } from '../describe-subscription'
import { BillingSummaryCards } from '../billing-summary-cards'
import { PeriodProgress } from '../period-progress'
import { PlanCard } from '../plan-card'

export type ActiveViewProps = ActiveSubscriptionModel & {
  billingProfile?: BillingProfile | null
  isLoadingBillingProfile: boolean
  monthlyPrice: string
  planName: string
  onEditBillingData: () => void
}

export const ActiveView = ({
  billingProfile,
  isLoadingBillingProfile,
  monthlyPrice,
  nextChargeDate,
  nextChargeDetail,
  paidOn,
  paymentMethod,
  percentage,
  planName,
  renewsOn,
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
              <p className='text-[11px] font-black tracking-[1.1px] text-primary'>
                {ACTIVE_SUBSCRIPTION_COPY.nextChargeLabel}
              </p>
              <p className='text-base font-black text-foreground sm:text-lg'>
                {nextChargeDate}
              </p>
              <p className='text-xs font-medium leading-[1.45] text-muted-foreground'>
                {nextChargeDetail}
              </p>
            </div>
            <p className='flex items-center gap-[7px] text-xs font-bold text-primary'>
              <Icon className='size-[13px]' name='refresh' />
              {ACTIVE_SUBSCRIPTION_COPY.autoRenewalLabel}
            </p>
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
    </>
  )
}
