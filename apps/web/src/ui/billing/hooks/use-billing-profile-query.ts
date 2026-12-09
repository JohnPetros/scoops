import { useQuery } from '@tanstack/react-query'
import { HTTP_STATUS_CODE } from '@scoops/core/shared/constants'

import { useAuthContext } from '@/ui/shared/hooks/use-auth-context'
import { useRestContext } from '@/ui/shared/hooks/use-rest-context'

import { ensureBillingResponse } from './ensure-billing-response'

export function billingProfileQueryKey(establishmentId?: string) {
  return ['billing', 'profile', establishmentId] as const
}

export type UseBillingProfileQueryOptions = {
  isEnabled?: boolean
}

export const useBillingProfileQuery = ({
  isEnabled = true,
}: UseBillingProfileQueryOptions = {}) => {
  const { account } = useAuthContext()
  const { billingService } = useRestContext()
  const {
    data: billingProfile,
    error: billingProfileError,
    isLoading: isLoadingBillingProfile,
    refetch: refetchBillingProfile,
  } = useQuery({
    queryKey: billingProfileQueryKey(account?.establishmentId),
    queryFn: async () => {
      const response = await billingService.getBillingProfile()
      if (response.statusCode === HTTP_STATUS_CODE.notFound) return null

      return ensureBillingResponse(response)
    },
    enabled: isEnabled,
  })

  return {
    billingProfile,
    billingProfileError,
    isLoadingBillingProfile,
    refetchBillingProfile,
  }
}
