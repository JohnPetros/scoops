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

import { comboCreate } from './combo-controller-test-helpers'
import { expectPaymentRequired } from './pdv-controller-test-helpers'

describe('List Combos Controller [GET /discounts]', () => {
  let fixture: PdvModuleFixture
  let auth: BetterAuthFixture

  beforeAll(async () => ({ fixture, auth } = await preparePdvFixture()))
  beforeEach(async () => resetPdvFixture(fixture, auth))
  afterAll(async () => fixture?.close())

  it('returns a paged tenant-scoped Combo projection for Managers', async () => {
    const first = await fixture.addCombo(comboCreate({ name: 'First Combo' }))
    const second = await fixture.addCombo(comboCreate({ name: 'Second Combo' }))
    await fixture.addCombo(
      comboCreate({
        establishmentId: '44000000-0000-0000-0000-000000000001',
        name: 'Foreign Combo',
      }),
    )

    const response = await request(fixture.app.getHttpServer())
      .get('/discounts?status=inactive&page=1&pageSize=10')
      .set('Cookie', managerRequestAuthorization())
    const operator = await request(fixture.app.getHttpServer())
      .get('/discounts?status=inactive&page=1&pageSize=10')
      .set('Cookie', operatorRequestAuthorization())

    expect(response.status).toBe(200)
    expect(response.headers['content-type']).toMatch(/json/)
    expect(response.body).toMatchObject({
      page: 1,
      pageSize: 10,
      total: 2,
      totalPages: 1,
    })
    expect(
      response.body.items.map((item: { combo: { id: string } }) => item.combo.id),
    ).toEqual(expect.arrayContaining([first.id, second.id]))
    expect(
      response.body.items.every(
        (item: { combo: { establishmentId: string } }) =>
          item.combo.establishmentId === '43000000-0000-0000-0000-000000000001',
      ),
    ).toBe(true)
    expect(operator.status).toBe(200)
    expect(
      operator.body.items.every(
        (item: { combo: { establishmentId: string } }) =>
          item.combo.establishmentId === '43000000-0000-0000-0000-000000000001',
      ),
    ).toBe(true)
  })

  it('enforces authentication, Manager authorization, and query validation', async () => {
    const anonymous = await request(fixture.app.getHttpServer()).get('/discounts')
    const operator = await request(fixture.app.getHttpServer())
      .get('/discounts')
      .set('Cookie', operatorRequestAuthorization())
    const foreign = await request(fixture.app.getHttpServer())
      .get('/discounts')
      .set('Cookie', foreignManagerRequestAuthorization())
    const invalid = await request(fixture.app.getHttpServer())
      .get('/discounts?page=0')
      .set('Cookie', managerRequestAuthorization())

    expect(anonymous.status).toBe(401)
    expect(operator.status).toBe(200)
    expect(foreign.status).toBe(200)
    expect(invalid.status).toBe(422)
  })

  it('rejects the discounts list of a blocked shop', async () => {
    await fixture.subscriptions.replace(PdvModuleFixture.accounts.establishmentId, {
      status: 'blocked',
    })

    for (const cookie of [
      managerRequestAuthorization(),
      operatorRequestAuthorization(),
    ]) {
      const response = await request(fixture.app.getHttpServer())
        .get('/discounts')
        .set('Cookie', cookie)

      expectPaymentRequired(response, '/discounts')
    }
  })
})
