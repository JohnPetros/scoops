import type { BillingCheckout } from '#billing/domain/entities/billing-checkout.ts'
import type { BillingProfile } from '#billing/domain/entities/billing-profile.ts'
import type { Subscription } from '#billing/domain/entities/subscription.ts'
import { BillingCheckoutStartedEvent } from '#billing/domain/events/billing-checkout-started-event.ts'
import { BillingAccessStrategy } from '#billing/domain/strategies/billing-access-strategy.ts'
import type { BillingCheckoutRequest } from '#billing/domain/structures/billing-checkout-request.ts'
import { BillingCheckoutStatus } from '#billing/domain/structures/billing-checkout-status.ts'
import { BillingLegalDocumentVersions } from '#billing/domain/structures/billing-legal-document-versions.ts'
import { ScoopsCompletePlan } from '#billing/domain/structures/billing-plan.ts'
import type { BillingProviderCustomer } from '#billing/domain/structures/billing-provider-customer.ts'
import type { CheckoutSession } from '#billing/domain/structures/checkout-session.ts'
import type { PaymentMethodType } from '#billing/domain/structures/payment-method-type.ts'
import { SubscriptionStatus } from '#billing/domain/structures/subscription-status.ts'
import type {
  BillingDatabase,
  BillingDatabaseRepositories,
} from '#billing/interfaces/billing-database.ts'
import type { BillingProvider } from '#billing/interfaces/billing-provider.ts'
import { ConflictError } from '#shared/domain/errors/index.ts'
import type { DatetimeProvider } from '#shared/interfaces/datetime-provider.ts'
import type { UseCase } from '#shared/interfaces/use-case.ts'

type Request = {
  establishmentId: string
  userId: string
  ipAddress: string
  paymentMethod: PaymentMethodType
  termsAccepted: true
  returnUrls: BillingCheckoutRequest['returnUrls']
}

type Response = {
  checkoutUrl: string
}

type Context = {
  profile?: BillingProfile
  subscription?: Subscription
  openCheckout?: BillingCheckout
}

type Attempt = {
  profile: BillingProfile
  subscription: Subscription
  checkout: BillingCheckout
}

type ProviderSession = {
  providerCustomerId: string
  session: CheckoutSession
}

const CHECKOUT_DURATION_IN_MINUTES = 60
const CHECKOUT_DURATION_IN_MILLISECONDS = CHECKOUT_DURATION_IN_MINUTES * 60 * 1000
const CANNOT_START_MESSAGE = 'Esta loja não pode iniciar uma assinatura agora.'
const PREPARING_MESSAGE =
  'Um pagamento já está sendo preparado. Tente novamente em instantes.'
const PROCESSING_MESSAGE =
  'Seu pagamento anterior já está sendo processado. Aguarde a confirmação.'

export class StartBillingCheckoutUseCase implements UseCase<Request, Response> {
  private readonly billingAccess = new BillingAccessStrategy()

  constructor(
    private readonly database: BillingDatabase,
    private readonly billingProvider: BillingProvider,
    private readonly datetimeProvider: DatetimeProvider,
  ) {}

  async execute(request: Request): Promise<Response> {
    const now = this.datetimeProvider.now()
    const { profile, subscription, openCheckout } = await this.loadContext(
      request.establishmentId,
    )

    if (!profile || !this.canStart(subscription, now)) {
      throw new ConflictError(CANNOT_START_MESSAGE)
    }

    if (openCheckout) {
      const reusedUrl = await this.reuseOrCancel(request, openCheckout, now)

      if (reusedUrl) return { checkoutUrl: reusedUrl }
    }

    const checkout = await this.openCheckout(request, subscription, now)
    const { providerCustomerId, session } = await this.createSession(
      request,
      { profile, subscription, checkout },
      now,
    )

    await this.storeSession(checkout, providerCustomerId, session, now)

    return { checkoutUrl: session.url }
  }

  private loadContext(establishmentId: string): Promise<Context> {
    return this.database.run(
      async ({
        billingProfilesRepository,
        subscriptionsRepository,
        billingCheckoutsRepository,
      }) => ({
        profile: await billingProfilesRepository.findByEstablishmentId(establishmentId),
        subscription:
          await subscriptionsRepository.findByEstablishmentId(establishmentId),
        openCheckout:
          await billingCheckoutsRepository.findOpenByEstablishmentId(establishmentId),
      }),
    )
  }

  private canStart(
    subscription: Subscription | undefined,
    now: Date,
  ): subscription is Subscription {
    const { status } = this.billingAccess.execute({ subscription, now })

    return status === SubscriptionStatus.Trial || status === SubscriptionStatus.Blocked
  }

  private async reuseOrCancel(
    request: Request,
    openCheckout: BillingCheckout,
    now: Date,
  ): Promise<string | undefined> {
    if (!openCheckout.url) throw new ConflictError(PREPARING_MESSAGE)

    if (this.isReusable(request, openCheckout, now)) {
      await this.database.run(({ billingAcceptancesRepository }) =>
        billingAcceptancesRepository.add(this.toAcceptance(request, now)),
      )

      return openCheckout.url
    }

    const payment = await this.billingProvider.findCheckoutPayment(openCheckout)

    if (payment.status === 'confirmed' || payment.status === 'under-risk-analysis') {
      throw new ConflictError(PROCESSING_MESSAGE)
    }

    await this.billingProvider.cancelCheckout(openCheckout)
    const closedAs = await this.closeAsCancelled(openCheckout.id, now)

    if (closedAs === BillingCheckoutStatus.Paid) {
      throw new ConflictError(PROCESSING_MESSAGE)
    }

    return undefined
  }

  private isReusable(
    request: Request,
    openCheckout: BillingCheckout,
    now: Date,
  ): boolean {
    return (
      openCheckout.paymentMethod === request.paymentMethod &&
      openCheckout.expiresAt.getTime() > now.getTime()
    )
  }

  private toAcceptance(request: Request, now: Date) {
    return {
      establishmentId: request.establishmentId,
      userId: request.userId,
      termsVersion: BillingLegalDocumentVersions.termsOfUse,
      privacyVersion: BillingLegalDocumentVersions.privacyPolicy,
      ipAddress: request.ipAddress,
      acceptedAt: now,
    }
  }

  private async openCheckout(
    request: Request,
    subscription: Subscription,
    now: Date,
  ): Promise<BillingCheckout> {
    try {
      return await this.database.run((repositories) =>
        this.addCheckout(repositories, request, subscription, now),
      )
    } catch (error) {
      if (error instanceof ConflictError) throw new ConflictError(PREPARING_MESSAGE)

      throw error
    }
  }

  private async addCheckout(
    {
      billingAcceptancesRepository,
      billingCheckoutsRepository,
      eventsRepository,
    }: BillingDatabaseRepositories,
    request: Request,
    subscription: Subscription,
    now: Date,
  ): Promise<BillingCheckout> {
    await billingAcceptancesRepository.add(this.toAcceptance(request, now))
    const checkout = await billingCheckoutsRepository.add({
      establishmentId: request.establishmentId,
      paymentMethod: request.paymentMethod,
      status: BillingCheckoutStatus.Open,
      previousSubscriptionStatus: this.getPreviousStatus(subscription, now),
      expiresAt: new Date(now.getTime() + CHECKOUT_DURATION_IN_MILLISECONDS),
    })
    await eventsRepository.add(
      new BillingCheckoutStartedEvent({
        checkoutId: checkout.id,
        establishmentId: checkout.establishmentId,
        expiresAt: checkout.expiresAt,
      }),
    )

    return checkout
  }

  private getPreviousStatus(
    subscription: Subscription,
    now: Date,
  ): BillingCheckout['previousSubscriptionStatus'] {
    const { status } = this.billingAccess.execute({ subscription, now })

    return status === SubscriptionStatus.Blocked
      ? SubscriptionStatus.Blocked
      : SubscriptionStatus.Trial
  }

  private async createSession(
    request: Request,
    { profile, subscription, checkout }: Attempt,
    now: Date,
  ): Promise<ProviderSession> {
    try {
      const providerCustomerId = await this.billingProvider.saveCustomer(
        this.toProviderCustomer(profile),
        subscription.providerCustomerId,
      )
      const session = await this.billingProvider.createCheckout({
        checkoutId: checkout.id,
        paymentMethod: request.paymentMethod,
        providerCustomerId,
        amount: ScoopsCompletePlan.monthlyPrice,
        firstDueDate: now,
        minutesToExpire: CHECKOUT_DURATION_IN_MINUTES,
        returnUrls: request.returnUrls,
      })

      return { providerCustomerId, session }
    } catch (error) {
      await this.closeAsCancelled(checkout.id, now)

      throw error
    }
  }

  private async storeSession(
    checkout: BillingCheckout,
    providerCustomerId: string,
    session: CheckoutSession,
    now: Date,
  ): Promise<void> {
    try {
      await this.database.run(
        async ({ billingCheckoutsRepository, subscriptionsRepository }) => {
          await billingCheckoutsRepository.replace(checkout.id, {
            url: session.url,
            providerCheckoutId: session.providerCheckoutId,
            providerSubscriptionId: session.providerSubscriptionId,
            providerPaymentId: session.providerPaymentId,
          })
          await subscriptionsRepository.replace(checkout.establishmentId, {
            providerCustomerId,
          })
        },
      )
    } catch (error) {
      await this.discardSession(checkout, session, now)

      throw error
    }
  }

  private async discardSession(
    checkout: BillingCheckout,
    session: CheckoutSession,
    now: Date,
  ): Promise<void> {
    const closedAs = await this.ignoreFailure(() =>
      this.closeAsCancelled(checkout.id, now),
    )

    if (closedAs === BillingCheckoutStatus.Paid) return

    await this.ignoreFailure(() =>
      this.billingProvider.cancelCheckout({
        ...checkout,
        url: session.url,
        providerCheckoutId: session.providerCheckoutId,
        providerSubscriptionId: session.providerSubscriptionId,
        providerPaymentId: session.providerPaymentId,
      }),
    )
  }

  private ignoreFailure<Result>(
    operation: () => Promise<Result>,
  ): Promise<Result | undefined> {
    return Promise.resolve()
      .then(operation)
      .catch(() => undefined)
  }

  private closeAsCancelled(
    checkoutId: string,
    now: Date,
  ): Promise<BillingCheckoutStatus | undefined> {
    return this.database.run(async ({ billingCheckoutsRepository }) => {
      const current = await billingCheckoutsRepository.findById(checkoutId)

      if (current?.status !== BillingCheckoutStatus.Open) return current?.status

      await billingCheckoutsRepository.replace(checkoutId, {
        status: BillingCheckoutStatus.Cancelled,
        settledAt: now,
      })

      return BillingCheckoutStatus.Cancelled
    })
  }

  private toProviderCustomer(profile: BillingProfile): BillingProviderCustomer {
    return {
      establishmentId: profile.establishmentId,
      holderType: profile.holderType,
      name: profile.holderName,
      taxId: profile.taxId,
      email: profile.billingEmail,
      phone: profile.phone,
      address: profile.address,
    }
  }
}
