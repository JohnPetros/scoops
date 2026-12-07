import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import type { BetterAuthFixture } from '@/identity/fixtures/better-auth-fixture'
import {
  PdvModuleFixture,
  foreignManagerRequestAuthorization,
  managerRequestAuthorization,
  operatorRequestAuthorization,
  preparePdvFixture,
  resetPdvFixture,
} from '@/pdv/fixtures/pdv-module-fixture'

import { expectPaymentRequired } from './pdv-controller-test-helpers'

describe('Create Sales Channel Controller [POST /sales-channels]', () => {
  let fixture: PdvModuleFixture
  let auth: BetterAuthFixture

  beforeAll(async () => ({ fixture, auth } = await preparePdvFixture()))
  beforeEach(async () => resetPdvFixture(fixture, auth))
  afterAll(async () => fixture?.close())

  it('creates a channel, validates constraints, and enforces tenant/profile access', async () => {
    const response = await request(fixture.app.getHttpServer())
      .post('/sales-channels')
      .set('Cookie', managerRequestAuthorization())
      .send({ name: '  Delivery próprio  ', percentage: 12.5, status: 'active' })

    expect(response.status).toBe(201)
    expect(response.body).toMatchObject({
      establishmentId: '43000000-0000-0000-0000-000000000001',
      name: 'Delivery próprio',
      percentage: 12.5,
      status: 'active',
    })
    expect(
      await fixture.salesChannels.findMany('43000000-0000-0000-0000-000000000001'),
    ).toHaveLength(1)

    const anonymous = await request(fixture.app.getHttpServer())
      .post('/sales-channels')
      .send({
        name: 'Anonymous',
        percentage: 1,
        status: 'active',
      })
    const operator = await request(fixture.app.getHttpServer())
      .post('/sales-channels')
      .set('Cookie', operatorRequestAuthorization())
      .send({ name: 'Operator', percentage: 1, status: 'active' })
    const invalid = await request(fixture.app.getHttpServer())
      .post('/sales-channels')
      .set('Cookie', managerRequestAuthorization())
      .send({ name: 'x', percentage: 1.001, status: 'active' })
    const foreign = await request(fixture.app.getHttpServer())
      .post('/sales-channels')
      .set('Cookie', foreignManagerRequestAuthorization())
      .send({ name: 'Foreign', percentage: 1, status: 'active' })

    expect(anonymous.status).toBe(401)
    expect(operator.status).toBe(403)
    expect(invalid.status).toBe(422)
    expect(foreign.status).toBe(201)
  })

  it('resolves a normalized-name race with one success and one conflict per tenant', async () => {
    const responses = await Promise.all(
      [1, 2].map((index) =>
        request(fixture.app.getHttpServer())
          .post('/sales-channels')
          .set('Cookie', managerRequestAuthorization())
          .send({
            name: `  Marketplace ${index === 1 ? 'A' : 'A'}  `,
            percentage: 2.5,
            status: 'active',
          }),
      ),
    )

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409])

    const foreign = await request(fixture.app.getHttpServer())
      .post('/sales-channels')
      .set('Cookie', foreignManagerRequestAuthorization())
      .send({ name: 'Marketplace A', percentage: 2.5, status: 'active' })
    expect(foreign.status).toBe(201)
  })

  it('rejects a blocked shop without creating the channel', async () => {
    const { establishmentId } = PdvModuleFixture.accounts
    await fixture.subscriptions.replace(establishmentId, { status: 'blocked' })

    const response = await request(fixture.app.getHttpServer())
      .post('/sales-channels')
      .set('Cookie', managerRequestAuthorization())
      .send({ name: 'Blocked Channel', percentage: 5 })

    expectPaymentRequired(response, '/sales-channels')
    await expect(fixture.salesChannels.findMany(establishmentId)).resolves.toEqual([])
  })
})
