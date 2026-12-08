import { useMemo } from 'react'

import { BROWSER_ENV } from '@/constants'
import { AxiosRestClient } from '@/rest/axios/axios-rest-client'
import { createCommunicationService } from '@/rest/services/communication-service'
import { IdentityService } from '@/rest/services/identity-service'
import { MrpService } from '@/rest/services/mrp-service'
import { PdvService } from '@/rest/services/pdv-service'
import { AnalyticsService } from '@/rest/services/analytics-service'
import { BillingService } from '@/rest/services/billing-service'
import {
  POSTAL_CODE_LOOKUP_URL,
  PostalCodeService,
} from '@/rest/services/postal-code-service'

import type { RestContextValue } from './types'

export function useRestContextProvider(): RestContextValue {
  const restClient = useMemo(() => AxiosRestClient(BROWSER_ENV.scoopsServerRestUrl), [])
  const postalCodeRestClient = useMemo(
    () => AxiosRestClient(POSTAL_CODE_LOOKUP_URL, { withCredentials: false }),
    [],
  )

  return useMemo(
    () => ({
      restClient,
      identityService: IdentityService(restClient),
      mrpService: MrpService(restClient),
      pdvService: PdvService(restClient),
      communicationService: createCommunicationService(restClient),
      analyticsService: AnalyticsService(restClient),
      billingService: BillingService(restClient),
      postalCodeService: PostalCodeService(postalCodeRestClient),
    }),
    [restClient, postalCodeRestClient],
  )
}
