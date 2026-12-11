import { ConsoleLogger, Injectable, type LoggerService } from '@nestjs/common'
import * as Sentry from '@sentry/nestjs'
import type { TelemetryProvider } from '@scoops/core/shared/interfaces'

export const TELEMETRY = Symbol('TELEMETRY')

const PROVIDER_OPERATIONS: readonly string[] = [
  'saveCustomer',
  'createCheckout',
  'cancelCheckout',
  'findCheckoutPayment',
  'findPaymentMethod',
  'cancelSubscription',
  'resumeSubscription',
]

@Injectable()
export class SentryTelemetry
  extends ConsoleLogger
  implements TelemetryProvider, LoggerService
{
  override log(message: unknown, ...optionalParams: unknown[]): void {
    super.log(message, ...optionalParams)
  }

  override error(message: unknown, ...optionalParams: unknown[]): void {
    super.error(message, ...optionalParams)
    this.logError({ errorClass: 'NestLoggerError' })
  }

  override warn(message: unknown, ...optionalParams: unknown[]): void {
    super.warn(message, ...optionalParams)
    if (!this.logKnownNestWarning(message)) {
      this.logWarning({ errorClass: 'NestLoggerWarning' })
    }
  }

  override debug(message: unknown, ...optionalParams: unknown[]): void {
    super.debug(message, ...optionalParams)
  }

  override verbose(message: unknown, ...optionalParams: unknown[]): void {
    super.verbose(message, ...optionalParams)
  }

  override fatal(message: unknown, ...optionalParams: unknown[]): void {
    super.fatal(message, ...optionalParams)
    this.logError({ errorClass: 'NestLoggerFatal' })
  }

  recordHttpRequest(input: {
    route: string
    method: 'GET' | 'HEAD' | 'OPTIONS' | 'PATCH' | 'POST' | 'PUT' | 'DELETE'
    statusClass: '1xx' | '2xx' | '3xx' | '4xx' | '5xx'
    durationMs: number
  }): void {
    const attributes = {
      route: getSafeRouteTemplate(input.route),
      method: input.method,
      status_class: input.statusClass,
    }

    this.runSafely(() => {
      Sentry.metrics.count('scoops.api.request.outcome', 1, { attributes })
      Sentry.metrics.distribution('scoops.api.request.duration', input.durationMs, {
        unit: 'millisecond',
        attributes,
      })
    })
  }

  recordJobRun(input: {
    functionId: string
    outcome: 'success' | 'failure'
    durationMs: number
  }): void {
    const attributes = {
      function_id: getSafeFunctionId(input.functionId),
      outcome: input.outcome,
    }

    this.runSafely(() => {
      Sentry.metrics.count('scoops.job.run.outcome', 1, { attributes })
      Sentry.metrics.distribution('scoops.job.run.duration', input.durationMs, {
        unit: 'millisecond',
        attributes,
      })
    })
  }

  recordProviderCall(
    input: Parameters<TelemetryProvider['recordProviderCall']>[0],
  ): void {
    const attributes = this.toProviderCallAttributes(input)
    const durationMs = Number.isFinite(input.durationMs)
      ? Math.max(0, input.durationMs)
      : 0

    this.runSafely(() => {
      Sentry.metrics.count('scoops.provider.call.outcome', 1, { attributes })
      Sentry.metrics.distribution('scoops.provider.call.duration', durationMs, {
        unit: 'millisecond',
        attributes,
      })
    })
  }

  logWarning(context: {
    route?: string
    method?: string
    statusClass?: string
    functionId?: string
    signal?: 'job_telemetry_failure'
    outcome?: string
    durationMs?: number
    errorClass?: string
  }): void {
    this.runSafely(() => {
      Sentry.logger.warn('Server warning', this.toSafeAttributes(context))
    })
  }

  logError(context: {
    route?: string
    method?: string
    statusClass?: string
    functionId?: string
    signal?: 'job_telemetry_failure'
    outcome?: string
    durationMs?: number
    errorClass?: string
  }): void {
    this.runSafely(() => {
      Sentry.logger.error('Server error', this.toSafeAttributes(context))
    })
  }

  captureUnexpected(
    error: unknown,
    safeContext?: {
      route?: string
      method?: string
      statusClass?: string
      functionId?: string
      signal?: 'job_telemetry_failure'
      outcome?: string
      durationMs?: number
      errorClass?: string
    },
  ): void {
    this.runSafely(() => {
      Sentry.withScope((scope) => {
        for (const [key, value] of Object.entries(
          this.toSafeAttributes(safeContext ?? {}),
        )) {
          scope.setTag(key, String(value))
        }
        scope.setTag(
          'error_class',
          getSafeErrorClass(safeContext?.errorClass ?? getErrorClass(error)),
        )
        Sentry.captureException(error)
      })
    })
  }

  private toSafeAttributes(context: {
    route?: string
    method?: string
    statusClass?: string
    functionId?: string
    signal?: 'job_telemetry_failure'
    outcome?: string
    durationMs?: number
    errorClass?: string
  }): Record<string, string | number> {
    const safeAttributes: Record<string, string | number> = {}
    const route = getSafeRouteTemplate(context.route)
    const method = getSafeHttpMethod(context.method)
    const functionId = getSafeFunctionId(context.functionId)
    const errorClass = getSafeErrorClass(context.errorClass)

    if (route) safeAttributes.route = route
    if (method) safeAttributes.method = method
    if (context.statusClass && isSafeStatusClass(context.statusClass))
      safeAttributes.status_class = context.statusClass
    if (context.functionId) safeAttributes.function_id = functionId
    if (context.signal === 'job_telemetry_failure') safeAttributes.signal = context.signal
    if (context.outcome === 'success' || context.outcome === 'failure')
      safeAttributes.outcome = context.outcome
    if (typeof context.durationMs === 'number' && Number.isFinite(context.durationMs))
      safeAttributes.duration_ms = Math.max(0, context.durationMs)
    if (context.errorClass) safeAttributes.error_class = errorClass

    return safeAttributes
  }

  private toProviderCallAttributes(
    input: Parameters<TelemetryProvider['recordProviderCall']>[0],
  ): Record<string, string> {
    const attributes: Record<string, string> = {
      dependency: input.dependency === 'billing-provider' ? input.dependency : 'unknown',
      operation: PROVIDER_OPERATIONS.includes(input.operation)
        ? input.operation
        : 'unknown',
      outcome: input.outcome === 'success' ? 'success' : 'failure',
    }

    if (input.errorClass !== undefined)
      attributes.error_class = getSafeErrorClass(input.errorClass)

    return attributes
  }

  private logKnownNestWarning(message: unknown): boolean {
    if (typeof message !== 'string' || message.length > 512) return false

    let parsed: unknown
    try {
      parsed = JSON.parse(message)
    } catch {
      return false
    }
    const ageMinutes = this.getBacklogAgeMinutes(parsed)
    if (ageMinutes === undefined) return false

    this.runSafely(() => {
      Sentry.logger.warn('Outbox pending backlog', {
        signal: 'outbox_pending_backlog',
        age_minutes: ageMinutes,
      })
    })
    return true
  }

  private getBacklogAgeMinutes(value: unknown): number | undefined {
    if (typeof value !== 'object' || value === null) return undefined

    const { signal, ageMinutes } = value as Record<string, unknown>
    if (signal !== 'outbox_pending_backlog') return undefined
    if (typeof ageMinutes !== 'number' || !Number.isFinite(ageMinutes)) return undefined

    return Math.min(Math.max(Math.floor(ageMinutes), 0), 525_600)
  }

  private runSafely(operation: () => void): void {
    try {
      operation()
    } catch {
      // TelemetryProvider must never change the application result.
    }
  }
}

export function getOperationalRouteTemplate(value: unknown): string {
  return getSafeRouteTemplate(value) ?? 'unmatched'
}

export function getOperationalHttpMethod(
  value: unknown,
): 'GET' | 'HEAD' | 'OPTIONS' | 'PATCH' | 'POST' | 'PUT' | 'DELETE' {
  return getSafeHttpMethod(value) ?? 'GET'
}

export function getOperationalStatusClass(
  value: number,
): '1xx' | '2xx' | '3xx' | '4xx' | '5xx' {
  const statusClass = Math.floor(value / 100)
  switch (statusClass) {
    case 1:
      return '1xx'
    case 2:
      return '2xx'
    case 3:
      return '3xx'
    case 4:
      return '4xx'
    default:
      return '5xx'
  }
}

function getSafeRouteTemplate(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 120 || !value.startsWith('/'))
    return undefined

  const segments = value.split('/').slice(1)
  return segments.every(
    (segment) =>
      segment === '' ||
      /^:[a-z][a-zA-Z0-9_]{0,47}$/.test(segment) ||
      /^[a-z][a-z0-9-]{0,47}$/.test(segment),
  )
    ? value
    : undefined
}

function getSafeHttpMethod(
  value: unknown,
): 'GET' | 'HEAD' | 'OPTIONS' | 'PATCH' | 'POST' | 'PUT' | 'DELETE' | undefined {
  if (typeof value !== 'string') return undefined
  const method = value.toUpperCase()

  return ['GET', 'HEAD', 'OPTIONS', 'PATCH', 'POST', 'PUT', 'DELETE'].includes(method)
    ? (method as ReturnType<typeof getSafeHttpMethod>)
    : undefined
}

function getSafeFunctionId(value: unknown): string {
  return typeof value === 'string' &&
    /^[a-z][a-z0-9_-]{0,39}\/[a-z][a-z0-9_-]{0,79}$/.test(value)
    ? value
    : 'unregistered'
}

function getSafeErrorClass(value: unknown): string {
  return typeof value === 'string' && /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(value)
    ? value
    : 'Error'
}

function getErrorClass(error: unknown): string {
  if (!(error instanceof Error)) return 'Error'
  return getSafeErrorClass(error.constructor.name)
}

function isSafeStatusClass(
  value: string,
): value is '1xx' | '2xx' | '3xx' | '4xx' | '5xx' {
  return ['1xx', '2xx', '3xx', '4xx', '5xx'].includes(value)
}
