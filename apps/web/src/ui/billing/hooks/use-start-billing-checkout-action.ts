import { useEffect } from 'react'
import { useMutation } from '@tanstack/react-query'
import type { BillingService } from '@scoops/core/billing/interfaces'

import { useRestContext } from '@/ui/shared/hooks/use-rest-context'
import { useExternalNavigation } from '@/ui/shared/hooks/use-navigation'

import { ensureBillingResponse } from './ensure-billing-response'

export type StartBillingCheckoutInput = Parameters<BillingService['startCheckout']>[0]

export const useStartBillingCheckoutAction = () => {
  const { billingService } = useRestContext()
  const { navigateToExternalUrl } = useExternalNavigation()
  const { mutateAsync, error, isPending, isSuccess, reset } = useMutation({
    mutationFn: async (input: StartBillingCheckoutInput) =>
      ensureBillingResponse(await billingService.startCheckout(input)),
    onSuccess: ({ checkoutUrl }) => {
      navigateToExternalUrl(checkoutUrl)
    },
  })

  useEffect(() => {
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) reset()
    }

    window.addEventListener('pageshow', handlePageShow)

    return () => window.removeEventListener('pageshow', handlePageShow)
  }, [reset])

  return {
    startCheckout: mutateAsync,
    startCheckoutError: error,
    isStartingCheckout: isPending || isSuccess,
    resetStartCheckout: reset,
  }
}
