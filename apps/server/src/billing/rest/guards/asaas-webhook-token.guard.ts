import { createHash, timingSafeEqual } from 'node:crypto'

import { CanActivate, Inject, Injectable, type ExecutionContext } from '@nestjs/common'
import { AuthorizationError } from '@scoops/core/shared/domain/errors'

import { EnvProvider } from '@/shared/provision/env/env-provider'

const TOKEN_HEADER = 'asaas-access-token'

@Injectable()
export class AsaasWebhookTokenGuard implements CanActivate {
  private readonly expectedDigest: Buffer

  constructor(@Inject(EnvProvider) envProvider: EnvProvider) {
    this.expectedDigest = this.digest(envProvider.get('ASAAS_WEBHOOK_TOKEN'))
  }

  canActivate(context: ExecutionContext): boolean {
    const { headers } = context
      .switchToHttp()
      .getRequest<{ headers: Record<string, string | string[] | undefined> }>()
    const received = headers[TOKEN_HEADER]
    const token = typeof received === 'string' ? received : ''

    if (!timingSafeEqual(this.digest(token), this.expectedDigest)) {
      throw new AuthorizationError('O token do webhook é inválido.')
    }

    return true
  }

  private digest(value: string): Buffer {
    return createHash('sha256').update(value).digest()
  }
}
