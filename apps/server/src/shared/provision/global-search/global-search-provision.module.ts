import { Module } from '@nestjs/common'

import { BillingDatabaseModule } from '@/billing/database/billing-database.module'
import { IDENTITY_PROVIDERS } from '@/identity/constants'
import { IdentityDatabaseModule } from '@/identity/database/identity-database.module'
import { PdvDatabaseModule } from '@/pdv/database/pdv-database.module'
import { MrpDatabaseModule } from '@/mrp/database/mrp-database.module'
import { BillingGlobalSearchProvider } from '@/shared/provision/global-search/billing-global-search-provider'
import { IdentityGlobalSearchProviderAdapter } from '@/shared/provision/global-search/identity-global-search-provider'
import { MrpGlobalSearchProviderAdapter } from '@/shared/provision/global-search/mrp-global-search-provider'
import { PdvGlobalSearchProviderAdapter } from '@/shared/provision/global-search/pdv-global-search-provider'
import { ProvisionModule } from '@/shared/provision/provision.module'

@Module({
  imports: [
    IdentityDatabaseModule,
    MrpDatabaseModule,
    PdvDatabaseModule,
    BillingDatabaseModule,
    ProvisionModule,
  ],
  providers: [
    IdentityGlobalSearchProviderAdapter,
    MrpGlobalSearchProviderAdapter,
    PdvGlobalSearchProviderAdapter,
    BillingGlobalSearchProvider,
    {
      provide: IDENTITY_PROVIDERS.globalSearchIdentity,
      useExisting: IdentityGlobalSearchProviderAdapter,
    },
    {
      provide: IDENTITY_PROVIDERS.globalSearchMrp,
      useExisting: MrpGlobalSearchProviderAdapter,
    },
    {
      provide: IDENTITY_PROVIDERS.globalSearchPdv,
      useExisting: PdvGlobalSearchProviderAdapter,
    },
    {
      provide: IDENTITY_PROVIDERS.globalSearchBilling,
      useExisting: BillingGlobalSearchProvider,
    },
  ],
  exports: [
    IDENTITY_PROVIDERS.globalSearchIdentity,
    IDENTITY_PROVIDERS.globalSearchMrp,
    IDENTITY_PROVIDERS.globalSearchPdv,
    IDENTITY_PROVIDERS.globalSearchBilling,
  ],
})
export class GlobalSearchProvisionModule {}
