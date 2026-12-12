import {
  type PaymentMethodSnapshot,
  PaymentMethodType,
} from '@scoops/core/billing/domain/structures'

import {
  describeNoScheduledCharges,
  PAYMENT_METHOD_CARD_TITLE,
  PENDING_PAYMENT_COPY,
} from '@/ui/billing/constants/billing-copy'
import {
  describePaymentMethod,
  PAYMENT_METHOD_PRESENTATION,
} from '@/ui/billing/constants/payment-method-presentation'
import { cn } from '@/ui/shared/lib/utils'
import { Icon } from '@/ui/shared/widgets/components/icon'

export type PaymentMethodCardProps =
  | { state: 'active' | 'unscheduled'; paymentMethod: PaymentMethodSnapshot }
  | { state: 'pending'; paymentMethodType: PaymentMethodType }

export const PaymentMethodCard = (props: PaymentMethodCardProps) => {
  const isPending = props.state === 'pending'
  const { icon, title, detail, hint } = isPending
    ? {
        icon: PAYMENT_METHOD_PRESENTATION[props.paymentMethodType].icon,
        title: PAYMENT_METHOD_PRESENTATION[props.paymentMethodType].label,
        detail:
          props.paymentMethodType === PaymentMethodType.Card
            ? PENDING_PAYMENT_COPY.paymentCardDescription
            : PENDING_PAYMENT_COPY.paymentCardPixDescription,
        hint: undefined,
      }
    : describePaymentMethod(props.paymentMethod)
  const isUnscheduled = props.state === 'unscheduled'
  // Only a card keeps its expiration beside the notice, and only on wide screens.
  const cardDetail =
    isUnscheduled && props.paymentMethod.type === PaymentMethodType.Card
      ? detail
      : undefined
  const shownDetail = isUnscheduled ? describeNoScheduledCharges(cardDetail) : detail
  const narrowDetail = cardDetail ? describeNoScheduledCharges() : undefined

  return (
    <section
      aria-label={PAYMENT_METHOD_CARD_TITLE}
      className='flex min-w-0 flex-col gap-3.5 rounded-[14px] border bg-card p-5'
    >
      <h2 className='text-base font-black text-foreground'>
        {PAYMENT_METHOD_CARD_TITLE}
      </h2>
      <div className='flex flex-wrap items-center gap-x-3 gap-y-2.5'>
        <div className='flex min-w-0 flex-1 basis-56 items-center gap-3'>
          <span className='grid h-8 w-[46px] shrink-0 place-items-center rounded-lg border bg-muted text-foreground'>
            <Icon className='size-[18px]' name={icon} />
          </span>
          <div className='flex min-w-0 flex-1 flex-col gap-[3px]'>
            <p className='text-[13px] font-extrabold text-foreground'>{title}</p>
            {shownDetail ? (
              <p
                className={cn(
                  'text-xs font-semibold text-muted-foreground',
                  narrowDetail && 'hidden sm:block',
                )}
              >
                {shownDetail}
              </p>
            ) : null}
            {narrowDetail ? (
              <p className='text-xs font-semibold text-muted-foreground sm:hidden'>
                {narrowDetail}
              </p>
            ) : null}
            {hint && !isUnscheduled ? (
              <p className='text-xs font-semibold text-muted-foreground'>{hint}</p>
            ) : null}
          </div>
        </div>
        {isPending ? (
          <span className='shrink-0 rounded-full border bg-muted px-2.5 py-1 text-xs font-bold text-muted-foreground'>
            {PENDING_PAYMENT_COPY.paymentChipLabel}
          </span>
        ) : null}
      </div>
    </section>
  )
}
