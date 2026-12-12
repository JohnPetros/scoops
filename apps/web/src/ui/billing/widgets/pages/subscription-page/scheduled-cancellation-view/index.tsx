import type { BillingProfile } from '@scoops/core/billing/domain/entities'

import { SCHEDULED_CANCELLATION_COPY } from '@/ui/billing/constants/billing-copy'
import { Icon } from '@/ui/shared/widgets/components/icon'

import { BillingSummaryCards } from '../billing-summary-cards'
import type { ScheduledCancellationModel } from '../describe-subscription'
import { PeriodProgress } from '../period-progress'
import { PlanCard } from '../plan-card'
import { AccessEndPanel } from './access-end-panel'
import {
  type UseScheduledCancellationViewParams,
  useScheduledCancellationView,
} from './use-scheduled-cancellation-view'

export type ScheduledCancellationViewProps = ScheduledCancellationModel &
  UseScheduledCancellationViewParams & {
    billingProfile?: BillingProfile | null
    isLoadingBillingProfile: boolean
    monthlyPrice: string
    planName: string
  }

export const ScheduledCancellationView = (props: ScheduledCancellationViewProps) => {
  const { accessEndHeadingRef, alertMessage, isResuming, handleResume } =
    useScheduledCancellationView(props)

  return (
    <>
      <PlanCard
        aside={
          <AccessEndPanel
            accessEndDate={props.accessEndDate}
            alertMessage={alertMessage}
            headingRef={accessEndHeadingRef}
            isResuming={isResuming}
            onResume={handleResume}
            shortResumeNote={props.shortResumeNote}
          />
        }
        cancellationNote={props.cancellationNote}
        eyebrow='SEU PLANO'
        hasConditions={false}
        monthlyPrice={props.monthlyPrice}
        planName={props.planName}
      >
        <PeriodProgress
          endLabel={props.accessEndProgressLabel}
          percentage={props.percentage}
          startLabel={`Pago em ${props.paidOn}`}
          tone='warning'
        />
      </PlanCard>
      <p className='hidden items-center gap-3 rounded-lg bg-info-soft px-4 py-3 text-xs font-semibold text-info sm:flex'>
        <Icon className='size-4 shrink-0' name='info' />
        {props.resumeNote}
      </p>
      <BillingSummaryCards
        billingProfile={props.billingProfile}
        isLoadingBillingProfile={props.isLoadingBillingProfile}
        paymentMethod={{ state: 'unscheduled', paymentMethod: props.paymentMethod }}
      />
      <section
        aria-label={props.consequenceTitle}
        className='flex flex-col gap-1.5 rounded-[14px] border bg-card p-5'
      >
        <h2 className='text-base font-black text-foreground'>{props.consequenceTitle}</h2>
        <p className='text-xs font-medium leading-normal text-muted-foreground'>
          {SCHEDULED_CANCELLATION_COPY.consequenceDescription}
        </p>
      </section>
    </>
  )
}
