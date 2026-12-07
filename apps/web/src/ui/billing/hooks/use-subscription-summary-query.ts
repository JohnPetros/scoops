import { useQuery } from '@tanstack/react-query'

import { useAuthContext } from '@/ui/shared/hooks/use-auth-context'
import { useRestContext } from '@/ui/shared/hooks/use-rest-context'

export const useSubscriptionSummaryQuery = ({ isEnabled = true } = {}) => {
  const { account } = useAuthContext()
  const { billingService } = useRestContext()
  const {
    data: subscription,
    error: subscriptionError,
    refetch: refetchSubscription,
  } = useQuery({
    queryKey: ['billing', 'subscription', account?.establishmentId],
    queryFn: async () => {
      const response = await billingService.getCurrentSubscription()
      if (response.isFailure) response.throwError()

      return response.body
    },
    enabled: isEnabled,
  })

  return { subscription, subscriptionError, refetchSubscription }
}
