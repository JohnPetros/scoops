import type { BillingCheckout } from '@scoops/core/billing/domain/entities'
import {
  type BillingCheckoutRequest,
  type BillingProviderCustomer,
  type BillingProviderEvent,
  BillingProviderEventType,
  type BillingProviderPayment,
  type CheckoutSession,
  type PaymentMethodSnapshot,
  PaymentMethodStatus,
  PaymentMethodType,
  ScoopsCompletePlan,
} from '@scoops/core/billing/domain/structures'
import type { BillingProvider } from '@scoops/core/billing/interfaces'
import {
  BadRequestError,
  ServiceUnavailableError,
} from '@scoops/core/shared/domain/errors'
import type { TelemetryProvider } from '@scoops/core/shared/interfaces'

import type { EnvProvider } from '@/shared/provision/env/env-provider'

type JsonObject = Record<string, unknown>
type ProviderCall = Parameters<TelemetryProvider['recordProviderCall']>[0]
type ProviderOperation = ProviderCall['operation']
type PaymentStatus = BillingProviderPayment['status']
type RenewalStop = Parameters<BillingProvider['cancelSubscription']>[0]
type RenewalStopResult = Awaited<ReturnType<BillingProvider['cancelSubscription']>>
type RenewalRestart = Parameters<BillingProvider['resumeSubscription']>[0]

type AsaasRequest = {
  readonly method: 'GET' | 'POST' | 'PUT' | 'DELETE'
  readonly path: string
  readonly query?: Readonly<Record<string, string>>
  readonly body?: unknown
}

type LocatedPayment = {
  readonly payment?: JsonObject
  readonly providerSubscriptionId?: string
}

const PROVIDER_DEPENDENCY: ProviderCall['dependency'] = 'billing-provider'
const PROVIDER_REJECTED_MESSAGE =
  'O Asaas não aceitou esses dados. Confira e tente novamente.'
const PROVIDER_UNAVAILABLE_MESSAGE =
  'O Asaas não respondeu. Tente novamente em instantes.'
const PROVIDER_NOT_AVAILABLE_MESSAGE =
  'Esta operação de cobrança ainda não está disponível.'
const UNAVAILABLE_CLIENT_STATUSES: ReadonlySet<number> = new Set([401, 403, 408, 429])
const ASAAS_TIME_ZONE = 'America/Sao_Paulo'
const ASAAS_EVENT_OFFSET = '-03:00'
const SUBSCRIPTION_SCAN_PAGE_SIZE = 100
const SUBSCRIPTION_SCAN_PAGES = 5
const PENDING_PAYMENTS_PAGE_SIZE = 100
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE_ONLY_PATTERN = /^(\d{4}-\d{2}-\d{2})/
const EVENT_DATE_PATTERN = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/

const EVENT_TYPES: ReadonlyMap<string, BillingProviderEventType> = new Map<
  string,
  BillingProviderEventType
>([
  ['CHECKOUT_PAID', BillingProviderEventType.CheckoutPaid],
  ['CHECKOUT_CANCELED', BillingProviderEventType.CheckoutCancelled],
  ['CHECKOUT_EXPIRED', BillingProviderEventType.CheckoutExpired],
  ['PAYMENT_CONFIRMED', BillingProviderEventType.PaymentConfirmed],
  ['PAYMENT_RECEIVED', BillingProviderEventType.PaymentConfirmed],
  ['PAYMENT_AWAITING_RISK_ANALYSIS', BillingProviderEventType.PaymentUnderRiskAnalysis],
  ['PAYMENT_REPROVED_BY_RISK_ANALYSIS', BillingProviderEventType.PaymentDeclined],
  ['PAYMENT_CREDIT_CARD_CAPTURE_REFUSED', BillingProviderEventType.PaymentDeclined],
  [
    'PIX_AUTOMATIC_RECURRING_AUTHORIZATION_CREATED',
    BillingProviderEventType.PixAuthorizationChanged,
  ],
  [
    'PIX_AUTOMATIC_RECURRING_AUTHORIZATION_ACTIVATED',
    BillingProviderEventType.PixAuthorizationChanged,
  ],
  [
    'PIX_AUTOMATIC_RECURRING_AUTHORIZATION_CANCELLED',
    BillingProviderEventType.PixAuthorizationChanged,
  ],
  [
    'PIX_AUTOMATIC_RECURRING_AUTHORIZATION_EXPIRED',
    BillingProviderEventType.PixAuthorizationChanged,
  ],
  [
    'PIX_AUTOMATIC_RECURRING_AUTHORIZATION_REFUSED',
    BillingProviderEventType.PixAuthorizationChanged,
  ],
])

const PAYMENT_STATUSES: ReadonlyMap<string, PaymentStatus> = new Map<
  string,
  PaymentStatus
>([
  ['CONFIRMED', 'confirmed'],
  ['RECEIVED', 'confirmed'],
  ['AWAITING_RISK_ANALYSIS', 'under-risk-analysis'],
  ['REFUNDED', 'declined'],
  ['REFUND_REQUESTED', 'declined'],
  ['REFUND_IN_PROGRESS', 'declined'],
  ['CHARGEBACK_REQUESTED', 'declined'],
  ['CHARGEBACK_DISPUTE', 'declined'],
  ['AWAITING_CHARGEBACK_REVERSAL', 'declined'],
])

const PIX_AUTHORIZATION_STATUSES: ReadonlyMap<string, PaymentMethodStatus> = new Map<
  string,
  PaymentMethodStatus
>([
  ['CREATED', PaymentMethodStatus.Pending],
  ['ACTIVE', PaymentMethodStatus.Active],
  ['CANCELLED', PaymentMethodStatus.Cancelled],
  ['EXPIRED', PaymentMethodStatus.Cancelled],
  ['REFUSED', PaymentMethodStatus.Failed],
])

export class AsaasBillingProvider implements BillingProvider {
  private readonly apiUrl: string
  private readonly apiKey: string
  // Failures after which Asaas may still have applied the change.
  private readonly unconfirmedFailures = new WeakSet<Error>()

  constructor(
    envProvider: EnvProvider,
    private readonly telemetry: TelemetryProvider,
    private readonly timeoutMs: number,
  ) {
    this.apiUrl = envProvider.get('ASAAS_API_URL').replace(/\/+$/, '')
    this.apiKey = envProvider.get('ASAAS_API_KEY')
  }

  saveCustomer(
    customer: BillingProviderCustomer,
    providerCustomerId?: string,
  ): Promise<string> {
    return this.track('saveCustomer', () =>
      this.upsertCustomer(customer, providerCustomerId),
    )
  }

  createCheckout(request: BillingCheckoutRequest): Promise<CheckoutSession> {
    return this.track('createCheckout', () =>
      request.paymentMethod === PaymentMethodType.Card
        ? this.createCardCheckout(request)
        : this.createPixCheckout(request),
    )
  }

  cancelCheckout(checkout: BillingCheckout): Promise<void> {
    return this.track('cancelCheckout', () => this.cancelOpenCheckout(checkout))
  }

  findCheckoutPayment(checkout: BillingCheckout): Promise<BillingProviderPayment> {
    return this.track('findCheckoutPayment', () => this.readCheckoutPayment(checkout))
  }

  findPaymentMethod(
    providerSubscriptionId: string,
  ): Promise<PaymentMethodSnapshot | undefined> {
    return this.track('findPaymentMethod', () =>
      this.readPixAuthorization(providerSubscriptionId),
    )
  }

  parseEvent(payload: unknown): BillingProviderEvent | undefined {
    const envelope = this.asObject(payload)
    const providerEventId = this.readString(envelope, 'id')
    const providerEventType = this.readString(envelope, 'event')
    const type = providerEventType ? EVENT_TYPES.get(providerEventType) : undefined

    if (!providerEventId || !providerEventType || !type) return undefined

    return {
      providerEventId,
      type,
      providerEventType,
      occurredAt: this.parseEventDate(envelope.dateCreated),
      ...this.readEventIdentifiers(envelope),
    }
  }

  changePaymentMethod(): Promise<CheckoutSession> {
    return this.reject()
  }

  cancelSubscription(request: RenewalStop): Promise<RenewalStopResult> {
    return this.track('cancelSubscription', () => this.stopRenewal(request))
  }

  resumeSubscription(request: RenewalRestart): Promise<void> {
    return this.track('resumeSubscription', () => this.restartRenewal(request))
  }

  refundCharge(): Promise<void> {
    return this.reject()
  }

  createPaymentLink(): Promise<CheckoutSession> {
    return this.reject()
  }

  private readEventIdentifiers(
    envelope: JsonObject,
  ): Omit<
    BillingProviderEvent,
    'providerEventId' | 'type' | 'providerEventType' | 'occurredAt'
  > {
    const payment = this.asObject(envelope.payment)
    const checkout = this.asObject(envelope.checkout)
    const subscription = this.asObject(envelope.subscription)
    const authorization = this.asObject(
      envelope.pixAutomaticAuthorization ?? envelope.authorization,
    )

    return {
      checkoutReference: this.findCheckoutReference([
        checkout,
        payment,
        subscription,
        authorization,
      ]),
      providerCheckoutId: this.readFirstString([
        [checkout, 'id'],
        [payment, 'checkoutSession'],
      ]),
      providerPaymentId: this.readString(payment, 'id'),
      providerSubscriptionId: this.readFirstString([
        [payment, 'subscription'],
        [subscription, 'id'],
        [authorization, 'subscription'],
        [authorization, 'subscriptionId'],
        [checkout, 'subscription'],
      ]),
      providerCustomerId: this.readFirstString([
        [payment, 'customer'],
        [checkout, 'customer'],
        [subscription, 'customer'],
        [authorization, 'customer'],
        [authorization, 'customerId'],
      ]),
    }
  }

  private readFirstString(
    candidates: readonly (readonly [JsonObject, string])[],
  ): string | undefined {
    return candidates
      .map(([source, key]) => this.readString(source, key))
      .find((value) => value !== undefined)
  }

  private reject<T>(): Promise<T> {
    return Promise.reject(new ServiceUnavailableError(PROVIDER_NOT_AVAILABLE_MESSAGE))
  }

  private async track<T>(
    operation: ProviderOperation,
    run: () => Promise<T>,
  ): Promise<T> {
    const startedAt = Date.now()

    try {
      const result = await run()
      this.telemetry.recordProviderCall({
        dependency: PROVIDER_DEPENDENCY,
        operation,
        outcome: 'success',
        durationMs: Date.now() - startedAt,
      })
      return result
    } catch (error) {
      this.telemetry.recordProviderCall({
        dependency: PROVIDER_DEPENDENCY,
        operation,
        outcome: 'failure',
        durationMs: Date.now() - startedAt,
        errorClass: error instanceof Error ? error.constructor.name : 'Error',
      })
      throw error
    }
  }

  private async upsertCustomer(
    customer: BillingProviderCustomer,
    providerCustomerId?: string,
  ): Promise<string> {
    const body = this.toCustomerBody(customer)

    if (providerCustomerId && (await this.updateCustomer(providerCustomerId, body)))
      return providerCustomerId

    const foundId = await this.findCustomerId(customer.establishmentId)

    if (
      foundId &&
      foundId !== providerCustomerId &&
      (await this.updateCustomer(foundId, body))
    )
      return foundId

    return this.readId(await this.send({ method: 'POST', path: '/customers', body }))
  }

  private async updateCustomer(customerId: string, body: JsonObject): Promise<boolean> {
    const updated = await this.sendOrNotFound({
      method: 'PUT',
      path: `/customers/${encodeURIComponent(customerId)}`,
      body,
    })

    return updated !== undefined
  }

  private async findCustomerId(establishmentId: string): Promise<string | undefined> {
    const response = await this.send({
      method: 'GET',
      path: '/customers',
      query: { externalReference: establishmentId },
    })

    return this.readFirstId(this.readList(response))
  }

  private toCustomerBody(customer: BillingProviderCustomer): JsonObject {
    const phoneField = customer.phone.length > 10 ? 'mobilePhone' : 'phone'

    return {
      name: customer.name,
      cpfCnpj: customer.taxId,
      email: customer.email,
      [phoneField]: customer.phone,
      postalCode: customer.address.postalCode,
      address: customer.address.street,
      addressNumber: customer.address.number,
      province: customer.address.neighborhood,
      externalReference: customer.establishmentId,
      ...(customer.address.complement ? { complement: customer.address.complement } : {}),
    }
  }

  private async createCardCheckout(
    request: BillingCheckoutRequest,
  ): Promise<CheckoutSession> {
    const response = await this.send({
      method: 'POST',
      path: '/checkouts',
      body: this.toCardCheckoutBody(request),
    })
    const providerCheckoutId = this.readId(response)

    return {
      url: this.readString(response, 'link') ?? this.buildCheckoutUrl(providerCheckoutId),
      providerCheckoutId,
    }
  }

  private toCardCheckoutBody(request: BillingCheckoutRequest): JsonObject {
    return {
      billingTypes: ['CREDIT_CARD'],
      chargeTypes: ['RECURRENT'],
      minutesToExpire: request.minutesToExpire,
      externalReference: request.checkoutId,
      customer: request.providerCustomerId,
      callback: {
        successUrl: request.returnUrls.success,
        cancelUrl: request.returnUrls.cancelled,
        expiredUrl: request.returnUrls.expired,
      },
      items: [{ name: ScoopsCompletePlan.name, quantity: 1, value: request.amount }],
      subscription: {
        cycle: 'MONTHLY',
        nextDueDate: this.formatBusinessDate(request.firstDueDate),
      },
    }
  }

  private async createPixCheckout(
    request: BillingCheckoutRequest,
  ): Promise<CheckoutSession> {
    const providerSubscriptionId = await this.createPixSubscription(request)

    try {
      return await this.openPixInvoice(request, providerSubscriptionId)
    } catch (error) {
      await this.discardSubscription(providerSubscriptionId)
      throw error
    }
  }

  private async createPixSubscription(request: BillingCheckoutRequest): Promise<string> {
    try {
      return this.readId(
        await this.send({
          method: 'POST',
          path: '/subscriptions',
          body: {
            customer: request.providerCustomerId,
            billingType: 'PIX',
            cycle: 'MONTHLY',
            value: request.amount,
            nextDueDate: this.formatBusinessDate(request.firstDueDate),
            description: ScoopsCompletePlan.name,
            externalReference: request.checkoutId,
          },
        }),
      )
    } catch (error) {
      if (error instanceof ServiceUnavailableError)
        await this.discardUnconfirmedSubscription(request.checkoutId)

      throw error
    }
  }

  private async openPixInvoice(
    request: BillingCheckoutRequest,
    providerSubscriptionId: string,
  ): Promise<CheckoutSession> {
    const payment = await this.findFirstSubscriptionPayment(providerSubscriptionId)
    const providerPaymentId = payment ? this.readId(payment) : undefined

    if (!payment || !providerPaymentId) throw this.unavailable()

    const updated = await this.sendAutomaticReturn(providerPaymentId, request)
    const url =
      this.readString(updated ?? {}, 'invoiceUrl') ??
      this.readString(payment, 'invoiceUrl')

    if (!url) throw this.unavailable()

    return { url, providerSubscriptionId, providerPaymentId }
  }

  private discardSubscription(providerSubscriptionId: string): Promise<void> {
    return this.cleanUp('cancelCheckout', () =>
      this.deleteSubscription(providerSubscriptionId),
    )
  }

  private discardUnconfirmedSubscription(checkoutId: string): Promise<void> {
    return this.cleanUp('cancelCheckout', async () => {
      const providerSubscriptionId = await this.findSubscriptionId(checkoutId)

      if (providerSubscriptionId) await this.deleteSubscription(providerSubscriptionId)
    })
  }

  private async findSubscriptionId(checkoutId: string): Promise<string | undefined> {
    const response = await this.send({
      method: 'GET',
      path: '/subscriptions',
      query: { externalReference: checkoutId },
    })

    return this.readFirstId(
      this.readList(response).filter(
        (subscription) =>
          this.readString(subscription, 'externalReference') === checkoutId,
      ),
    )
  }

  private async deleteSubscription(providerSubscriptionId: string): Promise<void> {
    await this.sendOrNotFound({
      method: 'DELETE',
      path: `/subscriptions/${encodeURIComponent(providerSubscriptionId)}`,
    })
  }

  private async cleanUp(
    operation: ProviderOperation,
    run: () => Promise<void>,
  ): Promise<void> {
    const startedAt = Date.now()

    try {
      await run()
    } catch (error) {
      this.telemetry.recordProviderCall({
        dependency: PROVIDER_DEPENDENCY,
        operation,
        outcome: 'failure',
        durationMs: Date.now() - startedAt,
        errorClass: error instanceof Error ? error.constructor.name : 'Error',
      })
    }
  }

  private async cancelOpenCheckout(checkout: BillingCheckout): Promise<void> {
    if (checkout.paymentMethod === PaymentMethodType.Card) {
      if (!checkout.providerCheckoutId) return
      await this.sendCancellation({
        method: 'POST',
        path: `/checkouts/${encodeURIComponent(checkout.providerCheckoutId)}/cancel`,
        body: {},
      })
      return
    }

    if (!checkout.providerSubscriptionId) return
    await this.sendCancellation({
      method: 'DELETE',
      path: `/subscriptions/${encodeURIComponent(checkout.providerSubscriptionId)}`,
    })
  }

  private async stopRenewal({
    providerSubscriptionId,
    lastAccessDate,
  }: RenewalStop): Promise<RenewalStopResult> {
    const removedPaymentIds: string[] = []

    try {
      const paymentIds = await this.findPendingPaymentIds(
        providerSubscriptionId,
        this.formatCalendarDate(lastAccessDate),
      )

      for (const paymentId of paymentIds)
        await this.attemptChange(
          () => this.removePayment(paymentId),
          () => removedPaymentIds.push(paymentId),
        )

      await this.changeEndDate('cancelSubscription', providerSubscriptionId, {
        endDate: this.formatPreviousDay(lastAccessDate),
        previousEndDate: null,
      })

      return { removedPaymentIds }
    } catch {
      for (const paymentId of removedPaymentIds)
        await this.cleanUp('cancelSubscription', async () => {
          await this.restorePayment(paymentId)
        })

      throw this.unavailable()
    }
  }

  private async restartRenewal({
    providerSubscriptionId,
    removedPaymentIds,
  }: RenewalRestart): Promise<void> {
    const restoredPaymentIds: string[] = []
    const dueDates: string[] = []

    try {
      for (const paymentId of removedPaymentIds) {
        const payment = await this.attemptChange(
          () => this.restorePayment(paymentId),
          () => restoredPaymentIds.push(paymentId),
        )
        dueDates.push(this.readDueDate(payment))
      }

      await this.changeEndDate('resumeSubscription', providerSubscriptionId, {
        endDate: null,
        previousEndDate:
          removedPaymentIds.length > 0
            ? this.findDayBeforeFirst(dueDates)
            : await this.readEndDate(providerSubscriptionId),
      })
    } catch {
      for (const paymentId of restoredPaymentIds)
        await this.cleanUp('resumeSubscription', () => this.removePayment(paymentId))

      throw this.unavailable()
    }
  }

  // Marks the change for undoing when Asaas confirmed it or may have applied it.
  private async attemptChange<T>(
    change: () => Promise<T>,
    markForUndo: () => void,
  ): Promise<T> {
    try {
      const result = await change()
      markForUndo()
      return result
    } catch (error) {
      if (this.isUnconfirmed(error)) markForUndo()

      throw error
    }
  }

  private async changeEndDate(
    operation: ProviderOperation,
    providerSubscriptionId: string,
    change: {
      readonly endDate: string | null
      readonly previousEndDate: string | null | undefined
    },
  ): Promise<void> {
    try {
      await this.saveEndDate(providerSubscriptionId, change.endDate)
    } catch (error) {
      const { previousEndDate } = change

      if (previousEndDate !== undefined && this.isUnconfirmed(error))
        await this.cleanUp(operation, () =>
          this.saveEndDate(providerSubscriptionId, previousEndDate),
        )

      throw error
    }
  }

  private async findPendingPaymentIds(
    providerSubscriptionId: string,
    firstDueDate: string,
  ): Promise<string[]> {
    const response = await this.send({
      method: 'GET',
      path: '/payments',
      query: {
        subscription: providerSubscriptionId,
        status: 'PENDING',
        limit: String(PENDING_PAYMENTS_PAGE_SIZE),
      },
    })

    return this.readList(response)
      .filter(
        (payment) =>
          payment.deleted !== true &&
          this.readString(payment, 'subscription') === providerSubscriptionId &&
          this.readDueDate(payment) >= firstDueDate,
      )
      .sort((first, second) =>
        this.readDueDate(first).localeCompare(this.readDueDate(second)),
      )
      .map((payment) => this.readId(payment))
  }

  private async removePayment(paymentId: string): Promise<void> {
    try {
      await this.sendOrNotFound({
        method: 'DELETE',
        path: `/payments/${encodeURIComponent(paymentId)}`,
      })
    } catch (error) {
      if (!(await this.findPaymentAlreadyChanged(error, paymentId, true))) throw error
    }
  }

  private async restorePayment(paymentId: string): Promise<JsonObject> {
    try {
      return await this.send({
        method: 'POST',
        path: `/payments/${encodeURIComponent(paymentId)}/restore`,
        body: {},
      })
    } catch (error) {
      const payment = await this.findPaymentAlreadyChanged(error, paymentId, false)

      if (!payment) throw error

      return payment
    }
  }

  private async findPaymentAlreadyChanged(
    refusal: unknown,
    paymentId: string,
    isRemoved: boolean,
  ): Promise<JsonObject | undefined> {
    if (!(refusal instanceof BadRequestError)) return undefined

    const payment = await this.sendOrNotFound({
      method: 'GET',
      path: `/payments/${encodeURIComponent(paymentId)}`,
    })

    return payment?.deleted === isRemoved ? payment : undefined
  }

  private async readEndDate(providerSubscriptionId: string): Promise<string | undefined> {
    const subscription = await this.send({
      method: 'GET',
      path: `/subscriptions/${encodeURIComponent(providerSubscriptionId)}`,
    })

    return this.readString(subscription, 'endDate')
  }

  private async saveEndDate(
    providerSubscriptionId: string,
    endDate: string | null,
  ): Promise<void> {
    await this.send({
      method: 'PUT',
      path: `/subscriptions/${encodeURIComponent(providerSubscriptionId)}`,
      body: { endDate },
    })
  }

  private async sendAutomaticReturn(
    providerPaymentId: string,
    request: BillingCheckoutRequest,
  ): Promise<JsonObject | undefined> {
    try {
      return await this.send({
        method: 'PUT',
        path: `/payments/${encodeURIComponent(providerPaymentId)}`,
        body: {
          callback: { successUrl: request.returnUrls.success, autoRedirect: true },
        },
      })
    } catch (error) {
      if (error instanceof BadRequestError) return undefined

      throw error
    }
  }

  private async sendCancellation(request: AsaasRequest): Promise<void> {
    try {
      await this.sendOrNotFound(request)
    } catch (error) {
      if (!(error instanceof BadRequestError)) throw error
    }
  }

  private async readCheckoutPayment(
    checkout: BillingCheckout,
  ): Promise<BillingProviderPayment> {
    const { payment, providerSubscriptionId } = await this.locatePayment(checkout)

    if (!payment) return { status: 'pending', providerSubscriptionId }

    const status = this.toPaymentStatus(payment)
    const result: BillingProviderPayment = {
      status,
      providerPaymentId: this.readString(payment, 'id'),
      providerSubscriptionId,
    }

    if (status !== 'confirmed') return result

    return {
      ...result,
      confirmedAt: this.parseDateOnly(
        this.readString(payment, 'confirmedDate') ??
          this.readString(payment, 'clientPaymentDate') ??
          this.readString(payment, 'paymentDate'),
      ),
      nextDueDate: await this.readNextDueDate(providerSubscriptionId),
      paymentMethod: this.toPaymentMethodSnapshot(checkout, payment),
    }
  }

  private async locatePayment(checkout: BillingCheckout): Promise<LocatedPayment> {
    if (checkout.providerPaymentId) {
      const payment = await this.sendOrNotFound({
        method: 'GET',
        path: `/payments/${encodeURIComponent(checkout.providerPaymentId)}`,
      })

      return {
        payment,
        providerSubscriptionId:
          this.readString(payment ?? {}, 'subscription') ??
          checkout.providerSubscriptionId,
      }
    }

    const providerSubscriptionId =
      checkout.providerSubscriptionId ?? (await this.findCheckoutSubscriptionId(checkout))

    if (!providerSubscriptionId) return {}

    return {
      payment: await this.findFirstSubscriptionPayment(providerSubscriptionId),
      providerSubscriptionId,
    }
  }

  private async findCheckoutSubscriptionId(
    checkout: BillingCheckout,
  ): Promise<string | undefined> {
    const { providerCheckoutId } = checkout

    if (checkout.paymentMethod !== PaymentMethodType.Card || !providerCheckoutId)
      return undefined

    for (let page = 0; page < SUBSCRIPTION_SCAN_PAGES; page += 1) {
      const response = await this.send({
        method: 'GET',
        path: '/subscriptions',
        query: {
          limit: String(SUBSCRIPTION_SCAN_PAGE_SIZE),
          offset: String(page * SUBSCRIPTION_SCAN_PAGE_SIZE),
        },
      })
      const match = this.readList(response).find(
        (subscription) =>
          subscription.deleted !== true &&
          this.readString(subscription, 'checkoutSession') === providerCheckoutId,
      )

      if (match) return this.readId(match)

      if (response.hasMore !== true) return undefined
    }

    return undefined
  }

  private async findFirstSubscriptionPayment(
    providerSubscriptionId: string,
  ): Promise<JsonObject | undefined> {
    const response = await this.sendOrNotFound({
      method: 'GET',
      path: `/subscriptions/${encodeURIComponent(providerSubscriptionId)}/payments`,
    })
    const payments = this.readList(response ?? {})
      .filter((payment) => payment.deleted !== true)
      .sort((first, second) => this.compareCreation(first, second))

    return payments[0]
  }

  private async readNextDueDate(
    providerSubscriptionId: string | undefined,
  ): Promise<Date | undefined> {
    if (!providerSubscriptionId) return undefined

    const subscription = await this.sendOrNotFound({
      method: 'GET',
      path: `/subscriptions/${encodeURIComponent(providerSubscriptionId)}`,
    })

    return this.parseDateOnly(this.readString(subscription ?? {}, 'nextDueDate'))
  }

  private async readPixAuthorization(
    providerSubscriptionId: string,
  ): Promise<PaymentMethodSnapshot | undefined> {
    const response = await this.sendOrNotFound({
      method: 'GET',
      path: '/pix/automatic/authorizations',
      query: { subscriptionId: providerSubscriptionId },
    })
    const [authorization] = this.readList(response ?? {})
    const status = PIX_AUTHORIZATION_STATUSES.get(
      this.readString(authorization ?? {}, 'status') ?? '',
    )

    return status ? { type: PaymentMethodType.AutomaticPix, status } : undefined
  }

  private toPaymentStatus(payment: JsonObject): PaymentStatus {
    if (payment.deleted === true) return 'declined'

    return PAYMENT_STATUSES.get(this.readString(payment, 'status') ?? '') ?? 'pending'
  }

  private toPaymentMethodSnapshot(
    checkout: BillingCheckout,
    payment: JsonObject,
  ): PaymentMethodSnapshot {
    if (checkout.paymentMethod !== PaymentMethodType.Card)
      return {
        type: PaymentMethodType.AutomaticPix,
        status: PaymentMethodStatus.Pending,
      }

    const card = this.asObject(payment.creditCard)
    const number = this.readString(card, 'creditCardNumber')

    return {
      type: PaymentMethodType.Card,
      status: PaymentMethodStatus.Active,
      brand: this.readString(card, 'creditCardBrand'),
      lastFourDigits: number?.slice(-4),
      expirationMonth: this.readNumber(card, 'expirationMonth'),
      expirationYear: this.readNumber(card, 'expirationYear'),
    }
  }

  private async send(request: AsaasRequest): Promise<JsonObject> {
    const body = await this.sendOrNotFound(request)

    if (!body) throw new BadRequestError(PROVIDER_REJECTED_MESSAGE)

    return body
  }

  private async sendOrNotFound(request: AsaasRequest): Promise<JsonObject | undefined> {
    const response = await this.fetchFromAsaas(request)

    if (response.status === 404) return undefined
    if (response.status >= 500) throw this.unconfirmed()
    if (UNAVAILABLE_CLIENT_STATUSES.has(response.status)) throw this.unavailable()
    if (response.status >= 400) throw new BadRequestError(PROVIDER_REJECTED_MESSAGE)

    return response.body
  }

  private async fetchFromAsaas(
    request: AsaasRequest,
  ): Promise<{ status: number; body: JsonObject }> {
    try {
      const response = await fetch(this.buildUrl(request), {
        method: request.method,
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'user-agent': 'Scoops',
          access_token: this.apiKey,
        },
        body: request.body === undefined ? undefined : JSON.stringify(request.body),
        signal: AbortSignal.timeout(this.timeoutMs),
      })

      return { status: response.status, body: this.parseBody(await response.text()) }
    } catch {
      throw this.unconfirmed()
    }
  }

  private buildUrl(request: AsaasRequest): URL {
    const url = new URL(`${this.apiUrl}${request.path}`)

    for (const [name, value] of Object.entries(request.query ?? {}))
      url.searchParams.set(name, value)

    return url
  }

  private buildCheckoutUrl(providerCheckoutId: string): string {
    const api = new URL(this.apiUrl)
    const host = api.host.replace(/^api[-.]/, '')

    return `${api.protocol}//${host}/checkoutSession/show?id=${encodeURIComponent(providerCheckoutId)}`
  }

  private unavailable(): ServiceUnavailableError {
    return new ServiceUnavailableError(PROVIDER_UNAVAILABLE_MESSAGE)
  }

  private unconfirmed(): ServiceUnavailableError {
    const failure = this.unavailable()
    this.unconfirmedFailures.add(failure)

    return failure
  }

  private isUnconfirmed(error: unknown): boolean {
    return error instanceof Error && this.unconfirmedFailures.has(error)
  }

  private parseBody(text: string): JsonObject {
    try {
      return this.asObject(JSON.parse(text))
    } catch {
      return {}
    }
  }

  private asObject(value: unknown): JsonObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as JsonObject)
      : {}
  }

  private readString(source: JsonObject, key: string): string | undefined {
    const value = source[key]

    return typeof value === 'string' && value.length > 0 ? value : undefined
  }

  private readNumber(source: JsonObject, key: string): number | undefined {
    const value = source[key]
    const parsed = typeof value === 'string' && value.trim() ? Number(value) : value

    return typeof parsed === 'number' && Number.isInteger(parsed) ? parsed : undefined
  }

  private readId(source: JsonObject): string {
    const id = this.readString(source, 'id')

    if (!id) throw this.unavailable()

    return id
  }

  private readList(source: JsonObject): JsonObject[] {
    const { data } = source

    return Array.isArray(data) ? data.map((item) => this.asObject(item)) : []
  }

  private readFirstId(items: readonly JsonObject[]): string | undefined {
    return items
      .filter((item) => item.deleted !== true)
      .map((item) => this.readString(item, 'id'))
      .find((id) => id !== undefined)
  }

  private compareCreation(first: JsonObject, second: JsonObject): number {
    return this.creationKey(first).localeCompare(this.creationKey(second))
  }

  private creationKey(payment: JsonObject): string {
    return `${this.readString(payment, 'dateCreated') ?? ''}|${this.readString(payment, 'dueDate') ?? ''}`
  }

  private findCheckoutReference(sources: readonly JsonObject[]): string | undefined {
    return sources
      .map((source) => this.readString(source, 'externalReference'))
      .find((reference) => reference !== undefined && UUID_PATTERN.test(reference))
  }

  private parseDateOnly(value: string | undefined): Date | undefined {
    const match = value ? DATE_ONLY_PATTERN.exec(value) : null
    const date = match ? new Date(`${match[1]}T00:00:00.000Z`) : undefined

    return date && !Number.isNaN(date.getTime()) ? date : undefined
  }

  private readDueDate(payment: JsonObject): string {
    return this.readString(payment, 'dueDate') ?? ''
  }

  private formatCalendarDate(date: Date): string {
    return date.toISOString().slice(0, 10)
  }

  private formatPreviousDay(date: Date): string {
    return this.formatCalendarDate(new Date(date.getTime() - DAY_IN_MILLISECONDS))
  }

  private findDayBeforeFirst(dueDates: readonly string[]): string | undefined {
    const [first] = dueDates.filter(Boolean).sort()
    const date = this.parseDateOnly(first)

    return date ? this.formatPreviousDay(date) : undefined
  }

  private parseEventDate(value: unknown): Date {
    const match = typeof value === 'string' ? EVENT_DATE_PATTERN.exec(value) : null
    const date = match
      ? new Date(`${match[1]}T${match[2]}${ASAAS_EVENT_OFFSET}`)
      : undefined

    return date && !Number.isNaN(date.getTime()) ? date : new Date()
  }

  private formatBusinessDate(date: Date): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: ASAAS_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date)
  }
}
