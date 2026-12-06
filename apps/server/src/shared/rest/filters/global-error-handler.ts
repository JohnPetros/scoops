import {
  Catch,
  HttpException,
  HttpStatus,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common'
import { HttpAdapterHost } from '@nestjs/core'
import {
  AppError,
  AuthorizationError,
  BadRequestError,
  ConflictError,
  NotFoundError,
  PaymentRequiredError,
  ServiceUnavailableError,
  TooManyRequestsError,
} from '@scoops/core/shared/domain/errors'
import type { TelemetryProvider } from '@scoops/core/shared/interfaces'

import {
  getOperationalHttpMethod,
  getOperationalRouteTemplate,
  getOperationalStatusClass,
} from '@/shared/provision/telemetry/sentry-telemetry-provider'

const APP_ERROR_STATUS_CODES = [
  [NotFoundError, HttpStatus.NOT_FOUND],
  [AuthorizationError, HttpStatus.UNAUTHORIZED],
  [BadRequestError, HttpStatus.BAD_REQUEST],
  [PaymentRequiredError, HttpStatus.PAYMENT_REQUIRED],
  [ConflictError, HttpStatus.CONFLICT],
  [TooManyRequestsError, HttpStatus.TOO_MANY_REQUESTS],
  [ServiceUnavailableError, HttpStatus.SERVICE_UNAVAILABLE],
] as const

export type ErrorResponse = {
  readonly statusCode: number
  readonly title: string
  readonly message: string
  readonly timestamp: string
  readonly path: string
}

@Catch()
export class GlobalErrorHandler implements ExceptionFilter {
  constructor(
    private readonly httpAdapterHost: HttpAdapterHost,
    private readonly telemetry: TelemetryProvider,
  ) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const { httpAdapter } = this.httpAdapterHost
    const context = host.switchToHttp()
    const request = context.getRequest<{
      url: string
      method?: string
      route?: { path?: unknown }
    }>()
    const response = context.getResponse()
    const errorResponse = this.createErrorResponse(exception, request.url)

    if (!(exception instanceof AppError) && !(exception instanceof HttpException)) {
      const safeContext = {
        route: getOperationalRouteTemplate(request.route?.path),
        method: getOperationalHttpMethod(request.method),
        statusClass: getOperationalStatusClass(errorResponse.statusCode),
        errorClass: this.getErrorClass(exception),
      }
      this.telemetry.captureUnexpected(exception, safeContext)
      this.telemetry.logError(safeContext)
    }

    httpAdapter.reply(response, errorResponse, errorResponse.statusCode)
  }

  private getErrorClass(exception: unknown): string {
    if (!(exception instanceof Error)) return 'Error'
    return /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(exception.constructor.name)
      ? exception.constructor.name
      : 'Error'
  }

  private createErrorResponse(exception: unknown, path: string): ErrorResponse {
    const timestamp = new Date().toISOString()

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus()
      const exceptionResponse = exception.getResponse()

      return {
        statusCode,
        title: this.getHttpErrorTitle(exceptionResponse, statusCode),
        message: this.getHttpErrorMessage(exceptionResponse, exception.message),
        timestamp,
        path,
      }
    }

    if (exception instanceof AppError) {
      const statusCode = this.getAppErrorStatusCode(exception)
      return this.createSharedErrorResponse(exception, statusCode, path)
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      title: 'Erro Interno da Aplicação',
      message: 'Ocorreu um erro inesperado.',
      timestamp,
      path,
    }
  }

  private getAppErrorStatusCode(exception: AppError): HttpStatus {
    const match = APP_ERROR_STATUS_CODES.find(
      ([errorClass]) => exception instanceof errorClass,
    )

    return match?.[1] ?? HttpStatus.INTERNAL_SERVER_ERROR
  }

  private createSharedErrorResponse(
    exception: AppError,
    statusCode: number,
    path: string,
  ): ErrorResponse {
    return {
      statusCode,
      title: exception.title,
      message: exception.message,
      timestamp: new Date().toISOString(),
      path,
    }
  }

  private getHttpErrorTitle(exceptionResponse: unknown, statusCode: number) {
    if (this.isRecord(exceptionResponse) && typeof exceptionResponse.error === 'string') {
      return exceptionResponse.error
    }

    return HttpStatus[statusCode] ?? 'Erro HTTP'
  }

  private getHttpErrorMessage(exceptionResponse: unknown, fallback: string) {
    if (typeof exceptionResponse === 'string') return exceptionResponse

    if (!this.isRecord(exceptionResponse)) return fallback

    const message = exceptionResponse.message

    if (Array.isArray(message)) return message.join('; ')
    if (typeof message === 'string') return message

    return fallback
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null
  }
}
