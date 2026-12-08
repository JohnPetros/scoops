import type { RestClient } from '@scoops/core/shared/interfaces'
import type { IdentityService } from '@scoops/core/identity/interfaces'
import type { MrpService } from '@scoops/core/mrp/interfaces'
import type { CommunicationService } from '@scoops/core/communication/interfaces'
import type { AnalyticsService } from '@scoops/core/analytics/interfaces'
import type { BillingService, PostalCodeService } from '@scoops/core/billing/interfaces'

import type { PdvService } from '@/rest/services/pdv-service'

export type RestContextValue = {
  restClient: RestClient
  identityService: IdentityService
  mrpService: MrpService
  pdvService: ReturnType<typeof PdvService>
  communicationService: CommunicationService
  analyticsService: AnalyticsService
  billingService: BillingService
  postalCodeService: PostalCodeService
}
