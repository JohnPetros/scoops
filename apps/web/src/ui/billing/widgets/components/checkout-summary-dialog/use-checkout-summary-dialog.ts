import { type FormEvent, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { PaymentMethodType } from '@scoops/core/billing/domain/structures'
import { BadRequestError, ConflictError } from '@scoops/core/shared/domain/errors'

import {
  ASAAS_REJECTED_DATA_MESSAGE,
  ASAAS_UNAVAILABLE_CHECKOUT_MESSAGE,
  CHECKOUT_ACCEPTANCE_REQUIRED_MESSAGE,
  CHECKOUT_SUMMARY_COPY,
} from '@/ui/billing/constants/billing-copy'
import { useStartBillingCheckoutAction } from '@/ui/billing/hooks/use-start-billing-checkout-action'

export type UseCheckoutSummaryDialogParams = {
  open: boolean
  initialPaymentMethod?: PaymentMethodType
  onEditBillingData: (paymentMethod: PaymentMethodType) => void
  onClose: () => void
}

function describeCheckoutError(error: Error | null) {
  if (!error) return { alertMessage: '', rejectedDataMessage: '' }
  if (error instanceof BadRequestError) {
    return { alertMessage: '', rejectedDataMessage: ASAAS_REJECTED_DATA_MESSAGE }
  }

  return {
    alertMessage:
      error instanceof ConflictError ? error.message : ASAAS_UNAVAILABLE_CHECKOUT_MESSAGE,
    rejectedDataMessage: '',
  }
}

export function useCheckoutSummaryDialog({
  open,
  initialPaymentMethod = PaymentMethodType.Card,
  onEditBillingData,
  onClose,
}: UseCheckoutSummaryDialogParams) {
  const { startCheckout, startCheckoutError, isStartingCheckout, resetStartCheckout } =
    useStartBillingCheckoutAction()
  const [paymentMethod, setPaymentMethod] = useState(initialPaymentMethod)
  const [isTermsAccepted, setIsTermsAccepted] = useState(false)
  const [isAcceptanceRequired, setIsAcceptanceRequired] = useState(false)
  const acceptanceRef = useRef<HTMLElement>(null)
  const acceptanceFieldRef = useRef<HTMLDivElement>(null)
  const latestInitialPaymentMethodRef = useRef(initialPaymentMethod)
  latestInitialPaymentMethodRef.current = initialPaymentMethod
  const { alertMessage, rejectedDataMessage } = describeCheckoutError(startCheckoutError)

  useEffect(() => {
    if (!open) return

    setPaymentMethod(latestInitialPaymentMethodRef.current)
    setIsTermsAccepted(false)
    setIsAcceptanceRequired(false)
    resetStartCheckout()
  }, [open, resetStartCheckout])

  function handleTermsAcceptedChange(isAccepted: boolean) {
    setIsTermsAccepted(isAccepted)
    if (isAccepted) setIsAcceptanceRequired(false)
  }

  function handleClose() {
    if (!isStartingCheckout) onClose()
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) handleClose()
  }

  function handleEditBillingData() {
    if (!isStartingCheckout) onEditBillingData(paymentMethod)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isStartingCheckout) return

    if (!isTermsAccepted) {
      flushSync(() => setIsAcceptanceRequired(true))
      acceptanceRef.current?.focus({ preventScroll: true })
      acceptanceFieldRef.current?.scrollIntoView({ block: 'nearest' })
      return
    }

    await startCheckout({ paymentMethod, termsAccepted: true }).catch(() => undefined)
  }

  return {
    copy: CHECKOUT_SUMMARY_COPY,
    paymentMethod,
    isTermsAccepted,
    acceptanceError: isAcceptanceRequired ? CHECKOUT_ACCEPTANCE_REQUIRED_MESSAGE : '',
    alertMessage,
    rejectedDataMessage,
    isStartingCheckout,
    acceptanceRef,
    acceptanceFieldRef,
    handlePaymentMethodChange: setPaymentMethod,
    handleTermsAcceptedChange,
    handleOpenChange,
    handleClose,
    handleEditBillingData,
    handleSubmit,
  }
}
