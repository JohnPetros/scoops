import { useController, useFormContext } from 'react-hook-form'
import type { BrazilianState } from '@scoops/core/billing/domain/structures'

import { BILLING_DETAILS_DIALOG_COPY } from '@/ui/billing/constants/billing-copy'
import type { BillingDetailsFormInput } from '@/ui/billing/utils/billing-details-form'

export function useBillingLocalityFields() {
  const {
    control,
    setValue,
    formState: { errors, isSubmitted },
  } = useFormContext<BillingDetailsFormInput>()
  const { field: stateField } = useController({ control, name: 'address.state' })

  function handleStateChange(nextState: BrazilianState) {
    setValue('address.state', nextState, {
      shouldDirty: true,
      shouldValidate: isSubmitted,
    })
  }

  return {
    copy: BILLING_DETAILS_DIALOG_COPY,
    stateValue: stateField.value as BrazilianState | undefined,
    stateTriggerRef: stateField.ref,
    stateError: errors.address?.state?.message,
    handleStateChange,
  }
}
