import { useFormContext, useWatch } from 'react-hook-form'
import type { BillingHolderType } from '@scoops/core/billing/domain/structures'

import type { BillingDetailsFormInput } from '@/ui/billing/utils/billing-details-form'
import { maskTaxId } from '@/ui/billing/utils/billing-input-masks'

export function useBillingHolderTypeField() {
  const { control, setValue, getValues, clearErrors } =
    useFormContext<BillingDetailsFormInput>()
  const holderType = useWatch({ control, name: 'holderType' })

  function handleHolderTypeChange(nextHolderType: BillingHolderType) {
    setValue('holderType', nextHolderType, { shouldDirty: true })
    setValue('taxId', maskTaxId(nextHolderType, getValues('taxId')), {
      shouldDirty: true,
    })
    clearErrors(['holderName', 'taxId'])
  }

  return { holderType, handleHolderTypeChange }
}
