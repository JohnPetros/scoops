import type request from 'supertest'
import { expect } from 'vitest'

export function expectPaymentRequired(response: request.Response, path: string) {
  expect(response.status).toBe(402)
  expect(response.body).toEqual({
    statusCode: 402,
    title: 'Pagamento Necessário',
    message: expect.any(String),
    timestamp: expect.any(String),
    path,
  })
}
