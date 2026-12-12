import { useMutation, useQueryClient } from '@tanstack/react-query'

import { useAuthContext } from '@/ui/shared/hooks/use-auth-context'
import { useRestContext } from '@/ui/shared/hooks/use-rest-context'

import { ensureBillingResponse } from './ensure-billing-response'

export const useResumeSubscriptionAction = () => {
  const { account } = useAuthContext()
  const { billingService } = useRestContext()
  const queryClient = useQueryClient()
  const summaryQueryKey = ['billing', 'subscription', account?.establishmentId]
  const { mutateAsync, error, isPending, reset } = useMutation({
    mutationFn: async () =>
      ensureBillingResponse(await billingService.resumeSubscription()),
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
    resumeSubscription: mutateAsync,
    resumeSubscriptionError: error,
    isResumingSubscription: isPending,
    resetResumeSubscription: reset,
  }
}
