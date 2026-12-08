import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { BillingProfileUpdate } from '@scoops/core/billing/domain/entities'

import { useAuthContext } from '@/ui/shared/hooks/use-auth-context'
import { useRestContext } from '@/ui/shared/hooks/use-rest-context'

import { ensureBillingResponse } from './ensure-billing-response'
import { billingProfileQueryKey } from './use-billing-profile-query'

export type SaveBillingProfileInput = Required<BillingProfileUpdate>

export const useSaveBillingProfileAction = () => {
  const { account } = useAuthContext()
  const { billingService } = useRestContext()
  const queryClient = useQueryClient()
  const { mutateAsync, error, isPending, reset } = useMutation({
    mutationFn: async (profile: SaveBillingProfileInput) =>
      ensureBillingResponse(await billingService.saveBillingProfile(profile)),
    onSuccess: (billingProfile) => {
      queryClient.setQueryData(
        billingProfileQueryKey(account?.establishmentId),
        billingProfile,
      )
    },
  })

  return {
    saveBillingProfile: mutateAsync,
    saveBillingProfileError: error,
    isSavingBillingProfile: isPending,
    resetSaveBillingProfile: reset,
  }
}
