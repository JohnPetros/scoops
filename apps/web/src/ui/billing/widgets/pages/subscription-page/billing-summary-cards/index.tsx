import type { BillingProfile } from '@scoops/core/billing/domain/entities'

import { BillingDataCard } from '@/ui/billing/widgets/components/billing-data-card'
import {
  PaymentMethodCard,
  type PaymentMethodCardProps,
} from '@/ui/billing/widgets/components/payment-method-card'
import { Skeleton } from '@/ui/shadcn/skeleton'

export type BillingSummaryCardsProps = {
  paymentMethod: PaymentMethodCardProps
  billingProfile?: BillingProfile | null
  isLoadingBillingProfile: boolean
  // Without it the billing data is read only, as while a cancellation is scheduled.
  onEditBillingData?: () => void
}

export const BillingSummaryCards = ({
  billingProfile,
  isLoadingBillingProfile,
  onEditBillingData,
  paymentMethod,
}: BillingSummaryCardsProps) => {
  return (
    <div className='grid gap-3.5 sm:gap-[18px] md:grid-cols-2'>
      <PaymentMethodCard {...paymentMethod} />
      {billingProfile ? (
        <BillingDataCard
          billingProfile={billingProfile}
          onEdit={onEditBillingData}
          variant='page'
        />
      ) : null}
      {isLoadingBillingProfile ? (
        <div role='status'>
          <span className='sr-only'>Carregando dados de faturamento...</span>
          <Skeleton className='h-[120px] w-full rounded-[14px]' />
        </div>
      ) : null}
    </div>
  )
}
