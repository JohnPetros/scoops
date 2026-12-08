import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  type SubscriptionSummary,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'

import { useAuthContext } from '@/ui/shared/hooks/use-auth-context'
import { useRestContext } from '@/ui/shared/hooks/use-rest-context'

export type UseSubscriptionSummaryQueryOptions = {
  isEnabled?: boolean
  refetchIntervalInMs?: number | false
}

function useBillingAccessRefreshOnActivation(status?: SubscriptionSummary['status']) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (status !== SubscriptionStatus.Active) return

    void queryClient.invalidateQueries({ queryKey: ['billing', 'access'] })
  }, [status, queryClient])
}

export const useSubscriptionSummaryQuery = ({
  isEnabled = true,
  refetchIntervalInMs = false,
}: UseSubscriptionSummaryQueryOptions = {}) => {
  const { account } = useAuthContext()
  const { billingService } = useRestContext()
  const {
    data: subscription,
    dataUpdatedAt: subscriptionUpdatedAt,
    error: subscriptionError,
    isFetching: isFetchingSubscription,
    refetch: refetchSubscription,
  } = useQuery({
    queryKey: ['billing', 'subscription', account?.establishmentId],
    queryFn: async () => {
      const response = await billingService.getCurrentSubscription()
      if (response.isFailure) response.throwError()

      return response.body
    },
    enabled: isEnabled,
    refetchInterval: refetchIntervalInMs,
  })

  useBillingAccessRefreshOnActivation(subscription?.status)

  return {
    subscription,
    subscriptionError,
    subscriptionUpdatedAt,
    isFetchingSubscription,
    refetchSubscription,
  }
}
