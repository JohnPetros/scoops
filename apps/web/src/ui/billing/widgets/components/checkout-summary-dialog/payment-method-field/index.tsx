import { PaymentMethodType } from '@scoops/core/billing/domain/structures'

import { CHECKOUT_SUMMARY_COPY } from '@/ui/billing/constants/billing-copy'
import {
  PAYMENT_METHOD_OPTIONS,
  PAYMENT_METHOD_PRESENTATION,
} from '@/ui/billing/constants/payment-method-presentation'
import { RadioGroup, RadioGroupCardItem } from '@/ui/shadcn/radio-group'
import { Icon } from '@/ui/shared/widgets/components/icon'

const GROUP_LABEL_ID = 'checkout-summary-payment-method-label'
const PIX_NOTE_ID = 'checkout-summary-pix-note'

export type PaymentMethodFieldProps = {
  value: PaymentMethodType
  isDisabled: boolean
  onValueChange: (value: PaymentMethodType) => void
}

export const PaymentMethodField = ({
  isDisabled,
  onValueChange,
  value,
}: PaymentMethodFieldProps) => {
  const isPixSelected = value === PaymentMethodType.AutomaticPix

  return (
    <div className='flex flex-col gap-[9px]'>
      <p className='text-[13px] font-extrabold text-foreground' id={GROUP_LABEL_ID}>
        {CHECKOUT_SUMMARY_COPY.paymentMethodGroupLabel}
      </p>
      <RadioGroup
        aria-labelledby={GROUP_LABEL_ID}
        className='gap-[9px]'
        disabled={isDisabled}
        onValueChange={(nextValue) =>
          onValueChange(
            nextValue === PaymentMethodType.AutomaticPix
              ? PaymentMethodType.AutomaticPix
              : PaymentMethodType.Card,
          )
        }
        value={value}
      >
        {PAYMENT_METHOD_OPTIONS.map((method) => {
          const presentation = PAYMENT_METHOD_PRESENTATION[method]

          return (
            <RadioGroupCardItem
              aria-describedby={
                method === PaymentMethodType.AutomaticPix && isPixSelected
                  ? PIX_NOTE_ID
                  : undefined
              }
              className='group h-auto min-h-12 flex-none justify-start gap-3 rounded-xl p-3 text-left whitespace-normal sm:p-3.5'
              key={method}
              value={method}
            >
              <span className='grid size-10 shrink-0 place-items-center rounded-[10px] bg-muted text-muted-foreground group-data-checked:bg-card group-data-checked:text-primary'>
                <Icon className='size-[18px]' name={presentation.icon} />
              </span>
              <span className='flex min-w-0 flex-1 flex-col gap-[3px]'>
                <span className='text-sm font-extrabold text-foreground sm:text-[13px]'>
                  {presentation.label}
                </span>
                <span className='text-xs leading-[17px] font-semibold text-muted-foreground'>
                  {presentation.optionDescription}
                </span>
              </span>
              <span
                aria-hidden='true'
                className='grid size-[22px] shrink-0 place-items-center rounded-full border-2 border-border bg-card group-data-checked:border-primary sm:size-5'
              >
                <span className='hidden size-2.5 rounded-full bg-primary group-data-checked:block' />
              </span>
            </RadioGroupCardItem>
          )
        })}
      </RadioGroup>
      {isPixSelected ? (
        <div
          className='flex items-start gap-2.5 rounded-xl bg-muted px-3.5 py-3'
          id={PIX_NOTE_ID}
        >
          <Icon className='mt-px size-4 shrink-0 text-muted-foreground' name='info' />
          <p className='text-xs leading-[1.4] font-semibold text-foreground'>
            {CHECKOUT_SUMMARY_COPY.pixNote}
          </p>
        </div>
      ) : null}
    </div>
  )
}
