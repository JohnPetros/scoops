import type {
  ChargesRepository,
  FiscalDocumentsRepository,
} from '@scoops/core/billing/interfaces'
import { ServiceUnavailableError } from '@scoops/core/shared/domain/errors'

// Temporary: renewal changes (#86) and PRQ-10 and PRQ-11 replace these two classes.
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
