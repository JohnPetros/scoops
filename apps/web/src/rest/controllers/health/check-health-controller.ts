import type { Controller } from '@scoops/core/shared/interfaces'

export const CheckHealthController = (mode: string | undefined): Controller => {
  return {
    async handle(http) {
      http.setHeader('Cache-Control', 'no-store')

      return http.send({
        status: 'ok',
        mode: mode ?? 'unknown',
        timestamp: new Date().toISOString(),
      })
    },
  }
}
