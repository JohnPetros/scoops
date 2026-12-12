import {
  createServer,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http'
import type { AddressInfo } from 'node:net'

type JsonObject = Record<string, unknown>

export type AsaasStubRequest = {
  readonly method: string
  readonly path: string
  readonly query: Readonly<Record<string, string>>
  readonly params: Readonly<Record<string, string>>
  readonly headers: IncomingHttpHeaders
  readonly body: unknown
}

export type AsaasStubResponse = {
  readonly status?: number
  readonly body?: unknown
  readonly hang?: boolean
}

export type AsaasStubResponder = (request: AsaasStubRequest) => AsaasStubResponse

type AsaasStubScript = AsaasStubResponse | AsaasStubResponder

type StubRoute = {
  readonly key: string
  readonly method: string
  readonly pattern: RegExp
  readonly names: readonly string[]
  readonly specificity: number
}

type RouteScript = {
  readonly route: StubRoute
  readonly once: AsaasStubScript[]
  persistent?: AsaasStubScript
}

type DefaultRoute = {
  readonly route: StubRoute
  readonly responder: AsaasStubResponder
}

type PaymentReadBackOptions = {
  readonly nextDueDate?: string
  readonly checkoutSession?: string
}

const API_PREFIX = '/v3'
const FIRST_DATE = '2026-06-05'

export class AsaasStubServer {
  private readonly recorded: AsaasStubRequest[] = []
  private readonly scripts = new Map<string, RouteScript>()
  private readonly hanging = new Set<ServerResponse>()
  private readonly counters = new Map<string, number>()
  private readonly subscriptionPayments = new Map<string, string>()
  private readonly storedPayments = new Map<string, JsonObject>()
  private readonly defaultRoutes: readonly DefaultRoute[]

  private constructor(private readonly server: Server) {
    this.defaultRoutes = this.buildDefaultRoutes()
    this.server.on('request', (request, response) => {
      void this.handle(request, response)
    })
  }

  static async register(): Promise<AsaasStubServer> {
    const stub = new AsaasStubServer(createServer())

    await new Promise<void>((resolve, reject) => {
      stub.server.once('error', reject)
      stub.server.listen(0, '127.0.0.1', () => resolve())
    })

    return stub
  }

  get origin(): string {
    const { port } = this.server.address() as AddressInfo

    return `http://127.0.0.1:${port}`
  }

  get url(): string {
    return `${this.origin}${API_PREFIX}`
  }

  get requests(): readonly AsaasStubRequest[] {
    return [...this.recorded]
  }

  requestsTo(route: string): readonly AsaasStubRequest[] {
    const { method, pattern } = this.compileRoute(route)

    return this.recorded.filter(
      (request) => request.method === method && pattern.test(request.path),
    )
  }

  respond(route: string, script: AsaasStubScript): void {
    this.scriptFor(route).persistent = script
  }

  respondOnce(route: string, ...scripts: AsaasStubScript[]): void {
    this.scriptFor(route).once.push(...scripts)
  }

  fail(route: string, status = 500): void {
    this.respond(route, { status, body: this.errorBody('stub_failure') })
  }

  reject(route: string, status = 400, description = 'Dados recusados pelo stub.'): void {
    this.respond(route, { status, body: this.errorBody('invalid_object', description) })
  }

  hang(route: string): void {
    this.respond(route, { hang: true })
  }

  // The change reaches the stored state, but the answer never arrives.
  hangOnceAfterApplying(route: string): void {
    this.respondOnce(route, (request) => {
      this.defaultResponse(request)

      return { hang: true }
    })
  }

  respondWithPayment(
    payment: JsonObject,
    options: PaymentReadBackOptions = {},
  ): JsonObject {
    const body = this.payment(payment)
    const subscriptionId = String(body.subscription)

    this.respond('GET /payments/:id', { body })
    this.respond('GET /subscriptions/:id/payments', { body: this.list([body]) })
    this.respond('GET /subscriptions/:id', {
      body: this.subscription({ id: subscriptionId, nextDueDate: options.nextDueDate }),
    })

    if (options.checkoutSession) {
      this.respond('GET /subscriptions', {
        body: this.list([
          this.subscription({
            id: 'sub_other_shop_000001',
            checkoutSession: '00000000-0000-4000-8000-0000000000aa',
          }),
          this.subscription({
            id: subscriptionId,
            checkoutSession: options.checkoutSession,
            nextDueDate: options.nextDueDate,
          }),
        ]),
      })
    }

    return body
  }

  payment(overrides: JsonObject = {}): JsonObject {
    const id = String(overrides.id ?? this.nextId('pay'))

    return {
      object: 'payment',
      id,
      subscription: 'sub_stub_000001',
      customer: 'cus_stub_000001',
      status: 'PENDING',
      billingType: 'PIX',
      dateCreated: FIRST_DATE,
      dueDate: FIRST_DATE,
      invoiceUrl: `${this.origin}/i/${id}`,
      deleted: false,
      ...overrides,
    }
  }

  storePayment(overrides: JsonObject = {}): JsonObject {
    const payment = this.payment(overrides)
    this.storedPayments.set(String(payment.id), payment)

    return payment
  }

  findStoredPayment(paymentId: string): JsonObject | undefined {
    return this.storedPayments.get(paymentId)
  }

  subscription(overrides: JsonObject = {}): JsonObject {
    return {
      object: 'subscription',
      id: this.nextId('sub'),
      customer: 'cus_stub_000001',
      status: 'ACTIVE',
      cycle: 'MONTHLY',
      deleted: false,
      ...overrides,
    }
  }

  respondWithSubscriptionPages(pages: readonly (readonly JsonObject[])[]): void {
    this.respond('GET /subscriptions', ({ query }) => {
      const limit = Number(query.limit ?? 10)
      const index = Math.floor(Number(query.offset ?? 0) / limit)

      return {
        body: {
          ...this.list(pages[index] ?? []),
          hasMore: index < pages.length - 1,
        },
      }
    })
  }

  list(items: readonly unknown[]): JsonObject {
    return {
      object: 'list',
      hasMore: false,
      totalCount: items.length,
      limit: 10,
      offset: 0,
      data: items,
    }
  }

  reset(): void {
    this.recorded.length = 0
    this.scripts.clear()
    this.counters.clear()
    this.subscriptionPayments.clear()
    this.storedPayments.clear()
    this.releaseHanging()
  }

  async close(): Promise<void> {
    this.releaseHanging()
    this.server.closeAllConnections()

    await new Promise<void>((resolve) => this.server.close(() => resolve()))
  }

  private async handle(request: IncomingMessage, response: ServerResponse) {
    const recorded = await this.record(request)
    const script = this.safelyPickScript(recorded)

    if (script.hang) {
      this.hold(response)
      return
    }

    response.writeHead(script.status ?? 200, { 'content-type': 'application/json' })
    response.end(script.body === undefined ? '' : JSON.stringify(script.body))
  }

  private async record(request: IncomingMessage): Promise<AsaasStubRequest> {
    const url = new URL(request.url ?? '/', this.origin)
    const path = url.pathname.startsWith(API_PREFIX)
      ? url.pathname.slice(API_PREFIX.length)
      : url.pathname
    const matched = this.matchDefaultRoute(request.method ?? 'GET', path)
    const recorded: AsaasStubRequest = {
      method: request.method ?? 'GET',
      path,
      query: Object.fromEntries(url.searchParams),
      params: matched?.params ?? {},
      headers: request.headers,
      body: await this.readBody(request),
    }

    this.recorded.push(recorded)

    return recorded
  }

  private async readBody(request: IncomingMessage): Promise<unknown> {
    const chunks: Buffer[] = []

    for await (const chunk of request) chunks.push(Buffer.from(chunk))

    const text = Buffer.concat(chunks).toString('utf8')

    if (!text) return undefined

    try {
      return JSON.parse(text)
    } catch {
      return text
    }
  }

  private safelyPickScript(request: AsaasStubRequest): AsaasStubResponse {
    try {
      return this.pickScript(request)
    } catch {
      return { status: 500, body: this.errorBody('stub_error') }
    }
  }

  private pickScript(request: AsaasStubRequest): AsaasStubResponse {
    const candidates = [...this.scripts.values()]
      .map((script) => ({ script, match: this.match(script.route, request) }))
      .filter((candidate) => candidate.match !== undefined)
      .sort(
        (first, second) =>
          first.script.route.specificity - second.script.route.specificity,
      )
    const queued = candidates.find(({ script }) => script.once.length > 0)
    const persistent = candidates.find(({ script }) => script.persistent !== undefined)
    const chosen = queued
      ? { script: queued.script.once.shift(), params: queued.match }
      : { script: persistent?.script.persistent, params: persistent?.match }

    return this.resolve(chosen.script, request, chosen.params)
  }

  private resolve(
    script: AsaasStubScript | undefined,
    request: AsaasStubRequest,
    params: Readonly<Record<string, string>> | undefined,
  ): AsaasStubResponse {
    if (script === undefined) return this.defaultResponse(request)

    return typeof script === 'function'
      ? script({ ...request, params: params ?? {} })
      : script
  }

  private defaultResponse(request: AsaasStubRequest): AsaasStubResponse {
    const matched = this.matchDefaultRoute(request.method, request.path)

    if (!matched) return { status: 404, body: this.errorBody('not_found') }

    return matched.responder({ ...request, params: matched.params })
  }

  private matchDefaultRoute(
    method: string,
    path: string,
  ): { responder: AsaasStubResponder; params: Record<string, string> } | undefined {
    for (const { route, responder } of this.defaultRoutes) {
      const params = this.match(route, { method, path })

      if (params) return { responder, params }
    }

    return undefined
  }

  private match(
    route: StubRoute,
    request: { readonly method: string; readonly path: string },
  ): Record<string, string> | undefined {
    if (route.method !== request.method) return undefined

    const result = route.pattern.exec(request.path)

    if (!result) return undefined

    return Object.fromEntries(route.names.map((name, index) => [name, result[index + 1]]))
  }

  private scriptFor(routeKey: string): RouteScript {
    const route = this.compileRoute(routeKey)
    const existing = this.scripts.get(route.key)

    if (existing) return existing

    const created: RouteScript = { route, once: [] }
    this.scripts.set(route.key, created)

    return created
  }

  private compileRoute(key: string): StubRoute {
    const [method, path] = key.split(' ')
    const segments = path.split('/').filter(Boolean)
    const names = segments
      .filter((segment) => segment.startsWith(':'))
      .map((segment) => segment.slice(1))
    const source = segments
      .map((segment) => (segment.startsWith(':') ? '([^/]+)' : this.escape(segment)))
      .join('/')

    return {
      key,
      method,
      pattern: new RegExp(`^/${source}$`),
      names,
      specificity: names.length,
    }
  }

  private escape(segment: string): string {
    return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }

  private hold(response: ServerResponse): void {
    this.hanging.add(response)
    response.once('close', () => this.hanging.delete(response))
  }

  private releaseHanging(): void {
    for (const response of this.hanging) response.destroy()

    this.hanging.clear()
  }

  private nextId(prefix: string): string {
    const count = (this.counters.get(prefix) ?? 0) + 1
    this.counters.set(prefix, count)

    return `${prefix}_stub_${String(count).padStart(6, '0')}`
  }

  private errorBody(code: string, description = 'Erro simulado pelo stub.'): JsonObject {
    return { errors: [{ code, description }] }
  }

  private asObject(value: unknown): JsonObject {
    return typeof value === 'object' && value !== null ? (value as JsonObject) : {}
  }

  private buildDefaultRoutes(): readonly DefaultRoute[] {
    const responders: readonly (readonly [string, AsaasStubResponder])[] = [
      ['GET /customers', () => ({ body: this.list([]) })],
      ['POST /customers', (request) => this.createCustomer(request)],
      ['PUT /customers/:id', (request) => this.updateCustomer(request)],
      ['POST /checkouts', () => ({ body: { id: this.nextId('chk') } })],
      [
        'POST /checkouts/:id/cancel',
        (request) => ({ body: { id: request.params.id, status: 'CANCELED' } }),
      ],
      ['POST /subscriptions', (request) => this.createSubscription(request)],
      ['GET /subscriptions', () => ({ body: this.list([]) })],
      [
        'GET /subscriptions/:id',
        (request) => ({ body: this.subscription({ id: request.params.id }) }),
      ],
      [
        'GET /subscriptions/:id/payments',
        (request) => this.listSubscriptionPayments(request),
      ],
      [
        'PUT /subscriptions/:id',
        (request) => ({
          body: this.subscription({
            ...this.asObject(request.body),
            id: request.params.id,
          }),
        }),
      ],
      [
        'DELETE /subscriptions/:id',
        (request) => ({ body: { deleted: true, id: request.params.id } }),
      ],
      ['GET /payments', (request) => this.listStoredPayments(request)],
      [
        'GET /payments/:id',
        (request) => ({
          body:
            this.storedPayments.get(request.params.id) ??
            this.payment({ id: request.params.id }),
        }),
      ],
      ['DELETE /payments/:id', (request) => this.removeStoredPayment(request)],
      ['POST /payments/:id/restore', (request) => this.restoreStoredPayment(request)],
      [
        'PUT /payments/:id',
        (request) => ({
          body: this.payment({
            id: request.params.id,
            ...this.asObject(request.body),
          }),
        }),
      ],
      ['GET /pix/automatic/authorizations', () => ({ body: this.list([]) })],
    ]

    return responders.map(([key, responder]) => ({
      route: this.compileRoute(key),
      responder,
    }))
  }

  private listStoredPayments({ query }: AsaasStubRequest): AsaasStubResponse {
    return {
      body: this.list(
        [...this.storedPayments.values()].filter(
          (payment) =>
            payment.deleted !== true &&
            (!query.subscription || payment.subscription === query.subscription) &&
            (!query.status || payment.status === query.status),
        ),
      ),
    }
  }

  private removeStoredPayment({ params }: AsaasStubRequest): AsaasStubResponse {
    const payment = this.storedPayments.get(params.id)

    if (!payment || payment.deleted === true)
      return { status: 404, body: this.errorBody('not_found') }

    this.storedPayments.set(params.id, { ...payment, deleted: true })

    return { body: { deleted: true, id: params.id } }
  }

  private restoreStoredPayment({ params }: AsaasStubRequest): AsaasStubResponse {
    const payment = this.storedPayments.get(params.id)

    if (!payment) return { status: 404, body: this.errorBody('not_found') }

    if (payment.deleted !== true)
      return {
        status: 400,
        body: this.errorBody('invalid_action', 'A cobrança não está removida.'),
      }

    const restored = { ...payment, deleted: false }
    this.storedPayments.set(params.id, restored)

    return { body: restored }
  }

  private createCustomer(request: AsaasStubRequest): AsaasStubResponse {
    return {
      body: {
        object: 'customer',
        id: this.nextId('cus'),
        ...this.asObject(request.body),
      },
    }
  }

  private updateCustomer(request: AsaasStubRequest): AsaasStubResponse {
    return {
      body: { object: 'customer', ...this.asObject(request.body), id: request.params.id },
    }
  }

  private createSubscription(request: AsaasStubRequest): AsaasStubResponse {
    const body = this.asObject(request.body)
    const id = this.nextId('sub')

    this.subscriptionPayments.set(id, this.nextId('pay'))

    return {
      body: this.subscription({
        id,
        customer: body.customer,
        billingType: body.billingType,
        nextDueDate: body.nextDueDate,
        externalReference: body.externalReference,
      }),
    }
  }

  private listSubscriptionPayments(request: AsaasStubRequest): AsaasStubResponse {
    const paymentId = this.subscriptionPayments.get(request.params.id)

    return {
      body: this.list(
        paymentId
          ? [this.payment({ id: paymentId, subscription: request.params.id })]
          : [],
      ),
    }
  }
}
