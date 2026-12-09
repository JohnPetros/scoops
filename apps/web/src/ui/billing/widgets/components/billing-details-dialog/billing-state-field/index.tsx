import type { Ref } from 'react'
import { BrazilianState } from '@scoops/core/billing/domain/structures'

import { BILLING_DETAILS_DIALOG_COPY } from '@/ui/billing/constants/billing-copy'
import { Label } from '@/ui/shadcn/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/shadcn/select'
import { Icon } from '@/ui/shared/widgets/components/icon'

const STATES = Object.values(BrazilianState)
const LABEL_ID = 'billing-details-address-state-label'
const ERROR_ID = 'billing-details-address-state-error'

export type BillingStateFieldProps = {
  value?: BrazilianState
  error?: string
  triggerRef: Ref<HTMLButtonElement>
  onValueChange: (value: BrazilianState) => void
}

export const BillingStateField = ({
  error,
  onValueChange,
  triggerRef,
  value,
}: BillingStateFieldProps) => {
  return (
    <div className='flex min-w-0 flex-col gap-[7px]'>
      <Label className='text-[13px] font-bold text-foreground' id={LABEL_ID}>
        {BILLING_DETAILS_DIALOG_COPY.stateLabel}
      </Label>
      <Select
        onValueChange={(nextValue) => {
          if (nextValue) onValueChange(nextValue)
        }}
        value={value ?? null}
      >
        <SelectTrigger
          aria-describedby={error ? ERROR_ID : undefined}
          aria-invalid={Boolean(error)}
          aria-labelledby={LABEL_ID}
          className='h-12 w-full rounded-xl border-border bg-card px-3.5 text-sm font-bold aria-invalid:border-danger! aria-invalid:ring-0'
          ref={triggerRef}
        >
          <SelectValue>
            {value ?? BILLING_DETAILS_DIALOG_COPY.statePlaceholder}
          </SelectValue>
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} className='max-h-64'>
          {STATES.map((state) => (
            <SelectItem key={state} value={state}>
              {state}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error ? (
        <p
          className='flex items-start gap-1.5 text-xs leading-[1.4] font-bold text-danger'
          id={ERROR_ID}
          role='alert'
        >
          <Icon className='mt-px size-3.5 shrink-0' name='triangle-alert' />
          {error}
        </p>
      ) : null}
    </div>
  )
}
