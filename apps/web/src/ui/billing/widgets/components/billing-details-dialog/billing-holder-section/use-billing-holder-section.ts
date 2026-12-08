import type { ChangeEvent } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'

import {
  BILLING_DETAILS_DIALOG_COPY,
  BILLING_HOLDER_COPY,
} from '@/ui/billing/constants/billing-copy'
import type { BillingDetailsFormInput } from '@/ui/billing/utils/billing-details-form'
import { maskPhone, maskTaxId } from '@/ui/billing/utils/billing-input-masks'

export function useBillingHolderSection() {
  const {
    control,
    setValue,
    formState: { isSubmitted },
  } = useFormContext<BillingDetailsFormInput>()
  const holderType = useWatch({ control, name: 'holderType' })

  function handleTaxIdChange(event: ChangeEvent<HTMLInputElement>) {
    setValue('taxId', maskTaxId(holderType, event.target.value), {
      shouldDirty: true,
      shouldValidate: isSubmitted,
    })
  }

  function handlePhoneChange(event: ChangeEvent<HTMLInputElement>) {
    setValue('phone', maskPhone(event.target.value), {
      shouldDirty: true,
      shouldValidate: isSubmitted,
    })
  }

  return {
    holderType,
    holderCopy: BILLING_HOLDER_COPY[holderType],
    copy: BILLING_DETAILS_DIALOG_COPY,
    handleTaxIdChange,
    handlePhoneChange,
  }
}
