import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { BillingService } from '@scoops/core/billing/interfaces'

import { useAuthContext } from '@/ui/shared/hooks/use-auth-context'
import { useRestContext } from '@/ui/shared/hooks/use-rest-context'

import { ensureBillingResponse } from './ensure-billing-response'

export type CancelSubscriptionInput = Parameters<BillingService['cancelSubscription']>[0]

export const useCancelSubscriptionAction = () => {
  const { account } = useAuthContext()
  const { billingService } = useRestContext()
  const queryClient = useQueryClient()
  const summaryQueryKey = ['billing', 'subscription', account?.establishmentId]
  const { mutateAsync, error, isPending, reset } = useMutation({
    mutationFn: async (input: CancelSubscriptionInput) =>
      ensureBillingResponse(await billingService.cancelSubscription(input)),
    onSuccess: (subscription) => {
      queryClient.setQueryData(summaryQueryKey, subscription)
      void queryClient.invalidateQueries({ queryKey: ['billing', 'access'] })
    },
    // A failed or timed-out request may still have changed the subscription.
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: summaryQueryKey })
      void queryClient.invalidateQueries({ queryKey: ['billing', 'access'] })
    },
  })

  return {
    cancelSubscription: mutateAsync,
    cancelSubscriptionError: error,
    isCancellingSubscription: isPending,
    resetCancelSubscription: reset,
  }
}
