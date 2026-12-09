import { type ChangeEvent, useRef } from 'react'
import { useFormContext } from 'react-hook-form'

import { BILLING_DETAILS_DIALOG_COPY } from '@/ui/billing/constants/billing-copy'
import type { BillingDetailsFormInput } from '@/ui/billing/utils/billing-details-form'
import { maskPostalCode } from '@/ui/billing/utils/billing-input-masks'
import { useRestContext } from '@/ui/shared/hooks/use-rest-context'

const POSTAL_CODE_FIELD = 'address.postalCode'
const POSTAL_CODE_DIGITS = 8
const AUTOFILL_FIELDS = [
  ['street', 'address.street'],
  ['neighborhood', 'address.neighborhood'],
  ['city', 'address.city'],
  ['state', 'address.state'],
] as const

type AutofilledValues = Partial<Record<(typeof AUTOFILL_FIELDS)[number][1], string>>

function onlyDigits(value: string) {
  return value.replace(/\D/g, '')
}

export function useBillingAddressSection() {
  const { postalCodeService } = useRestContext()
  const {
    getValues,
    setFocus,
    setValue,
    formState: { isSubmitted },
  } = useFormContext<BillingDetailsFormInput>()
  const lastLookup = useRef('')
  const autofilled = useRef<AutofilledValues>({})

  function isPostalCodeFieldFocused() {
    const active = document.activeElement

    return active instanceof HTMLInputElement && active.name === POSTAL_CODE_FIELD
  }

  async function fillAddress(digits: string) {
    const response = await postalCodeService.findAddress(digits)

    if (!response.isSuccessful) return

    if (onlyDigits(getValues(POSTAL_CODE_FIELD)) !== digits) return

    const address = response.body
    let hasFilled = false

    for (const [key, field] of AUTOFILL_FIELDS) {
      const current = getValues(field)
      const isTyped = current && current !== autofilled.current[field]

      if (isTyped || !address[key]) continue

      setValue(field, address[key], { shouldDirty: true, shouldValidate: isSubmitted })
      autofilled.current[field] = address[key]
      hasFilled = true
    }

    if (hasFilled && isPostalCodeFieldFocused()) setFocus('address.number')
  }

  function handlePostalCodeChange(event: ChangeEvent<HTMLInputElement>) {
    const masked = maskPostalCode(event.target.value)
    const digits = onlyDigits(masked)

    setValue(POSTAL_CODE_FIELD, masked, {
      shouldDirty: true,
      shouldValidate: isSubmitted,
    })

    if (digits.length < POSTAL_CODE_DIGITS) {
      lastLookup.current = ''
      return
    }

    if (digits === lastLookup.current) return

    lastLookup.current = digits
    void fillAddress(digits).catch(() => undefined)
  }

  return { copy: BILLING_DETAILS_DIALOG_COPY, handlePostalCodeChange }
}
