import type {
  BillingAcceptancesRepository,
  BillingProfilesRepository,
  BillingProviderEventsRepository,
  ChargesRepository,
  FiscalDocumentsRepository,
} from '@scoops/core/billing/interfaces'
import { ServiceUnavailableError } from '@scoops/core/shared/domain/errors'

// Temporary: checkout (#85) and renewal changes (#86) replace these five classes.
abstract class UnavailableBillingRepository {
  protected abstract readonly repositoryName: string

  protected reject(): Promise<never> {
    return Promise.reject(
      new ServiceUnavailableError(
        `O repositório ${this.repositoryName} ainda não está disponível.`,
      ),
    )
  }
}

export class UnavailableChargesRepository
  extends UnavailableBillingRepository
  implements ChargesRepository
{
  protected readonly repositoryName = 'de cobranças'

  add() {
    return this.reject()
  }

  findById() {
    return this.reject()
  }

  findByProviderChargeId() {
    return this.reject()
  }

  findBySubscriptionId() {
    return this.reject()
  }

  replace() {
    return this.reject()
  }
}

export class UnavailableBillingProfilesRepository
  extends UnavailableBillingRepository
  implements BillingProfilesRepository
{
  protected readonly repositoryName = 'de dados de faturamento'

  add() {
    return this.reject()
  }

  findByEstablishmentId() {
    return this.reject()
  }

  replace() {
    return this.reject()
  }
}

export class UnavailableFiscalDocumentsRepository
  extends UnavailableBillingRepository
  implements FiscalDocumentsRepository
{
  protected readonly repositoryName = 'de documentos fiscais'

  add() {
    return this.reject()
  }

  findByChargeId() {
    return this.reject()
  }

  replace() {
    return this.reject()
  }
}

export class UnavailableBillingAcceptancesRepository
  extends UnavailableBillingRepository
  implements BillingAcceptancesRepository
{
  protected readonly repositoryName = 'de aceites de cobrança'

  add() {
    return this.reject()
  }

  findLatestByEstablishmentId() {
    return this.reject()
  }
}

export class UnavailableBillingProviderEventsRepository
  extends UnavailableBillingRepository
  implements BillingProviderEventsRepository
{
  protected readonly repositoryName = 'de eventos do provedor de cobrança'

  hasProcessed() {
    return this.reject()
  }

  markProcessed() {
    return this.reject()
  }
}
