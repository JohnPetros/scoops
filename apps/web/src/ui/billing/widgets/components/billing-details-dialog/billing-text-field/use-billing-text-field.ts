import { get, useFormContext } from 'react-hook-form'

import type {
  BillingDetailsFieldPath,
  BillingDetailsFormInput,
} from '@/ui/billing/utils/billing-details-form'

export type UseBillingTextFieldParams = {
  name: BillingDetailsFieldPath
  hint?: string
}

export function useBillingTextField({ name, hint }: UseBillingTextFieldParams) {
  const {
    register,
    formState: { errors },
  } = useFormContext<BillingDetailsFormInput>()
  const inputId = `billing-details-${name}`
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`
  const error: string | undefined = get(errors, name)?.message
  const describedBy = [error ? errorId : undefined, hint ? hintId : undefined]
    .filter(Boolean)
    .join(' ')

  return {
    inputId,
    hintId,
    errorId,
    error,
    describedBy: describedBy || undefined,
    registration: register(name),
  }
}
