import { useEffect, useRef } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, type FieldErrors } from 'react-hook-form'
import type { BillingProfile } from '@scoops/core/billing/domain/entities'
import { BadRequestError } from '@scoops/core/shared/domain/errors'
import { billingDetailsFormSchema } from '@scoops/validation'

import {
  ASAAS_REJECTED_DATA_MESSAGE,
  BILLING_DETAILS_DIALOG_COPY,
  BILLING_PROFILE_SAVE_UNAVAILABLE_MESSAGE,
} from '@/ui/billing/constants/billing-copy'
import { useSaveBillingProfileAction } from '@/ui/billing/hooks/use-save-billing-profile-action'
import {
  type BillingDetailsFormInput,
  type BillingDetailsFormValues,
  createBillingDetailsDefaultValues,
  findFirstInvalidBillingDetailsField,
} from '@/ui/billing/utils/billing-details-form'

export type UseBillingDetailsDialogParams = {
  open: boolean
  billingProfile?: BillingProfile | null
  onSaved: (billingProfile: BillingProfile) => void
  onClose: () => void
}

function describeSaveError(error: Error | null) {
  if (!error) return ''

  return error instanceof BadRequestError
    ? ASAAS_REJECTED_DATA_MESSAGE
    : BILLING_PROFILE_SAVE_UNAVAILABLE_MESSAGE
}

function describePresentation(isFirstEntry: boolean, isSaving: boolean) {
  const copy = BILLING_DETAILS_DIALOG_COPY
  const idleSubmitLabel = isFirstEntry ? copy.continueLabel : copy.saveLabel

  return {
    description: isFirstEntry ? copy.firstEntryDescription : copy.editDescription,
    note: isFirstEntry ? copy.firstEntryNote : copy.editNote,
    submitLabel: isSaving ? copy.savingLabel : idleSubmitLabel,
    leadingIcon: isFirstEntry || isSaving ? undefined : ('check' as const),
    trailingIcon: isFirstEntry && !isSaving ? ('arrow' as const) : undefined,
  }
}

export function useBillingDetailsDialog({
  open,
  billingProfile,
  onSaved,
  onClose,
}: UseBillingDetailsDialogParams) {
  const {
    saveBillingProfile,
    saveBillingProfileError,
    isSavingBillingProfile,
    resetSaveBillingProfile,
  } = useSaveBillingProfileAction()
  const form = useForm<BillingDetailsFormInput, unknown, BillingDetailsFormValues>({
    resolver: zodResolver(billingDetailsFormSchema),
    defaultValues: createBillingDetailsDefaultValues(billingProfile),
    shouldFocusError: false,
  })
  const { reset, setFocus, handleSubmit: submitForm } = form
  const latestBillingProfileRef = useRef(billingProfile)
  latestBillingProfileRef.current = billingProfile

  useEffect(() => {
    if (!open) return

    reset(createBillingDetailsDefaultValues(latestBillingProfileRef.current))
    resetSaveBillingProfile()
  }, [open, reset, resetSaveBillingProfile])

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen || isSavingBillingProfile) return

    onClose()
  }

  function handleClose() {
    if (isSavingBillingProfile) return

    onClose()
  }

  async function handleValidSubmit(values: BillingDetailsFormValues) {
    try {
      onSaved(await saveBillingProfile(values))
    } catch {
      return
    }
  }

  function handleInvalidSubmit(errors: FieldErrors<BillingDetailsFormInput>) {
    const firstInvalidField = findFirstInvalidBillingDetailsField(errors)
    if (firstInvalidField) setFocus(firstInvalidField)
  }

  const isFirstEntry = !billingProfile

  return {
    form,
    isFirstEntry,
    copy: BILLING_DETAILS_DIALOG_COPY,
    ...describePresentation(isFirstEntry, isSavingBillingProfile),
    saveErrorMessage: describeSaveError(saveBillingProfileError),
    isSaving: isSavingBillingProfile,
    handleOpenChange,
    handleClose,
    handleSubmit: submitForm(handleValidSubmit, handleInvalidSubmit),
  }
}
