import type { SubscriptionCancellationReason } from '@scoops/core/billing/domain/structures'

import {
  CANCEL_SUBSCRIPTION_DIALOG_COPY,
  CANCELLATION_REASON_LABELS,
  CANCELLATION_REASON_OPTIONS,
} from '@/ui/billing/constants/billing-copy'
import { Label } from '@/ui/shadcn/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/shadcn/select'

const LABEL_ID = 'cancel-subscription-reason-label'

export type CancellationReasonFieldProps = {
  value: SubscriptionCancellationReason | null
  isDisabled: boolean
  onValueChange: (value: SubscriptionCancellationReason | null) => void
}

export const CancellationReasonField = ({
  isDisabled,
  onValueChange,
  value,
}: CancellationReasonFieldProps) => {
  return (
    <div className='flex shrink-0 flex-col gap-[7px]'>
      <Label className='text-[13px] font-bold text-foreground' id={LABEL_ID}>
        {CANCEL_SUBSCRIPTION_DIALOG_COPY.reasonLabel}
      </Label>
      <Select disabled={isDisabled} onValueChange={onValueChange} value={value}>
        <SelectTrigger
          aria-labelledby={LABEL_ID}
          className='h-12 w-full rounded-lg border-border bg-card px-3.5 text-sm font-bold data-placeholder:font-semibold'
          data-focus-ring='delegated'
        >
          <SelectValue>
            {value
              ? CANCELLATION_REASON_LABELS[value]
              : CANCEL_SUBSCRIPTION_DIALOG_COPY.reasonPlaceholder}
          </SelectValue>
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {CANCELLATION_REASON_OPTIONS.map((reason) => (
            <SelectItem className='min-h-10' key={reason} value={reason}>
              {CANCELLATION_REASON_LABELS[reason]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
