import { useQuery } from '@tanstack/react-query'
import { BillingAccessPendingStatus } from '@scoops/core/billing/domain/structures'

import { useAuthContext } from '@/ui/shared/hooks/use-auth-context'
import { useRestContext } from '@/ui/shared/hooks/use-rest-context'

export const BILLING_ACCESS_POLL_INTERVAL_IN_MS = 3000

export type UseBillingAccessQueryOptions = {
  isEnabled?: boolean
  keepsPolling?: boolean
}

// Polls while the trial is being prepared, or for as long as the consumer asks.
export const useBillingAccessQuery = ({
  isEnabled = true,
  keepsPolling = false,
}: UseBillingAccessQueryOptions = {}) => {
  const { account } = useAuthContext()
  const { billingService } = useRestContext()
  const {
    data: billingAccess,
    dataUpdatedAt: billingAccessUpdatedAt,
    error: billingAccessError,
    isFetchedAfterMount: isBillingAccessFetchedAfterMount,
    refetch: refetchBillingAccess,
  } = useQuery({
    queryKey: ['billing', 'access', account?.establishmentId],
    queryFn: async () => {
      const response = await billingService.getAccess()
      if (response.isFailure) response.throwError()

      return response.body
    },
    enabled: isEnabled,
    // A cached level must never send the user back before it is read again.
    gcTime: 0,
    refetchInterval: (query) =>
      keepsPolling || query.state.data?.status === BillingAccessPendingStatus
        ? BILLING_ACCESS_POLL_INTERVAL_IN_MS
        : false,
  })

  return {
    billingAccess,
    billingAccessError,
    billingAccessUpdatedAt,
    isBillingAccessFetchedAfterMount,
    refetchBillingAccess,
  }
}
