import { BillingHolderType } from '@scoops/core/billing/domain/structures'

import {
  BILLING_DETAILS_DIALOG_COPY,
  BILLING_HOLDER_COPY,
} from '@/ui/billing/constants/billing-copy'
import { RadioGroup, RadioGroupCardItem } from '@/ui/shadcn/radio-group'
import { Icon, type IconName } from '@/ui/shared/widgets/components/icon'

import { useBillingHolderTypeField } from './use-billing-holder-type-field'

const HOLDER_TYPE_OPTIONS: { value: BillingHolderType; icon: IconName }[] = [
  { value: BillingHolderType.Individual, icon: 'user-round' },
  { value: BillingHolderType.Company, icon: 'building-2' },
]

export const BillingHolderTypeField = () => {
  const { holderType, handleHolderTypeChange } = useBillingHolderTypeField()

  return (
    <div className='flex flex-col gap-2'>
      <p
        className='text-[13px] font-extrabold text-foreground'
        id='billing-details-holder-type-label'
      >
        {BILLING_DETAILS_DIALOG_COPY.holderTypeLabel}
      </p>
      <RadioGroup
        aria-labelledby='billing-details-holder-type-label'
        className='flex gap-1 rounded-xl border border-border-soft bg-muted p-1'
        onValueChange={(nextValue) =>
          handleHolderTypeChange(
            nextValue === BillingHolderType.Individual
              ? BillingHolderType.Individual
              : BillingHolderType.Company,
          )
        }
        value={holderType}
      >
        {HOLDER_TYPE_OPTIONS.map((option) => (
          <RadioGroupCardItem
            className='h-9 min-h-9 gap-[7px] rounded-[9px] border-transparent bg-transparent px-2 text-xs font-bold text-muted-foreground hover:border-transparent data-checked:border-border data-checked:bg-card data-checked:font-extrabold data-checked:ring-0'
            key={option.value}
            value={option.value}
          >
            <Icon className='size-3.5' name={option.icon} />
            {BILLING_HOLDER_COPY[option.value].optionLabel}
          </RadioGroupCardItem>
        ))}
      </RadioGroup>
    </div>
  )
}
