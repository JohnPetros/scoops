import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import type { BetterAuthFixture } from '@/identity/fixtures/better-auth-fixture'
import { MrpModuleFixture } from '@/mrp/fixtures/mrp-module-fixture'
import { DatetimeProvider } from '@/shared/provision/datetime/datetime-provider'

import {
  createProduct,
  foreignManagerRequestAuthorization,
  managerRequestAuthorization,
  operatorRequestAuthorization,
  prepareMrpFixture,
  resetMrpFixture,
} from './mrp-controller-test-helpers'

describe('List Products Controller [GET /products]', () => {
  let fixture: MrpModuleFixture
  let auth: BetterAuthFixture

  beforeAll(async () => ({ fixture, auth } = await prepareMrpFixture()))
  beforeEach(async () => resetMrpFixture(fixture, auth))
  afterAll(async () => fixture?.close())

  it('filters portions by the accompaniment product within the tenant', async () => {
    const accompaniment = await fixture.addProduct(createProduct({ name: 'Syrup' }))
    const used = await fixture.addProduct(createProduct({ name: 'Sundae' }))
    const unused = await fixture.addProduct(createProduct({ name: 'Other Sundae' }))
    const foreignUsed = await fixture.addProduct(
      createProduct({
        establishmentId: '42000000-0000-0000-0000-000000000001',
        name: 'Foreign Sundae',
      }),
    )
    const type = await fixture.addAccompanimentType({
      establishmentId: used.establishmentId,
      name: 'Topping',
    })
    await fixture.addProductAccompaniment({
      establishmentId: used.establishmentId,
      productId: used.id,
      accompanimentProductId: accompaniment.id,
      accompanimentTypeId: type.id,
      quantityPerPortion: 1,
    })

    const response = await request(fixture.app.getHttpServer())
      .get(`/products?usedAsAccompanimentId=${accompaniment.id}&page=1&pageSize=20`)
      .set('Cookie', managerRequestAuthorization())
    const anonymous = await request(fixture.app.getHttpServer()).get(
      `/products?usedAsAccompanimentId=${accompaniment.id}&page=1&pageSize=20`,
    )
    const operator = await request(fixture.app.getHttpServer())
      .get(`/products?usedAsAccompanimentId=${accompaniment.id}&page=1&pageSize=20`)
      .set('Cookie', operatorRequestAuthorization())
    const foreign = await request(fixture.app.getHttpServer())
      .get(`/products?usedAsAccompanimentId=${accompaniment.id}&page=1&pageSize=20`)
      .set('Cookie', foreignManagerRequestAuthorization())
    const operatorSearch = await request(fixture.app.getHttpServer())
      .get('/products?search=Sundae&page=1&pageSize=20')
      .set('Cookie', operatorRequestAuthorization())
    const foreignTenantSearch = await request(fixture.app.getHttpServer())
      .get('/products?search=Sundae&page=1&pageSize=20')
      .set('Cookie', foreignManagerRequestAuthorization())

    expect(response.status).toBe(200)
    expect(
      response.body.items.map((item: { product: { id: string } }) => item.product.id),
    ).toEqual([used.id])
    expect(
      response.body.items.map((item: { product: { id: string } }) => item.product.id),
    ).not.toContain(unused.id)
    expect(anonymous.status).toBe(401)
    expect(operator.status).toBe(200)
    expect(
      operator.body.items.map((item: { product: { id: string } }) => item.product.id),
    ).toEqual([used.id])
    expect(foreign.status).toBe(200)
    expect(foreign.body.items).toEqual([])
    expect(operatorSearch.status).toBe(200)
    expect(
      operatorSearch.body.items.map(
        (item: { product: { id: string } }) => item.product.id,
      ),
    ).toEqual(expect.arrayContaining([used.id, unused.id]))
    expect(
      operatorSearch.body.items.map(
        (item: { product: { id: string } }) => item.product.id,
      ),
    ).not.toContain(foreignUsed.id)
    expect(foreignTenantSearch.status).toBe(200)
    expect(
      foreignTenantSearch.body.items.map(
        (item: { product: { id: string } }) => item.product.id,
      ),
    ).toEqual([foreignUsed.id])
  })

  it('rejects every MRP route of a blocked shop without changing its data', async () => {
    const { establishmentId } = MrpModuleFixture.accounts
    const product = await fixture.addProduct(createProduct({ name: 'Preserved Syrup' }))
    await fixture.subscriptions.replace(establishmentId, { status: 'blocked' })
    const server = fixture.app.getHttpServer()

    for (const cookie of [
      managerRequestAuthorization(),
      operatorRequestAuthorization(),
    ]) {
      const products = await request(server).get('/products').set('Cookie', cookie)

      expectPaymentRequired(products, '/products')
    }

    const types = await request(server)
      .get('/accompaniment-types')
      .set('Cookie', managerRequestAuthorization())
    const createdType = await request(server)
      .post('/accompaniment-types')
      .set('Cookie', managerRequestAuthorization())
      .send({ name: 'Blocked Topping' })
    const removedProduct = await request(server)
      .delete(`/products/${product.id}`)
      .set('Cookie', managerRequestAuthorization())
    const foreign = await request(server)
      .get('/products')
      .set('Cookie', foreignManagerRequestAuthorization())

    expectPaymentRequired(types, '/accompaniment-types')
    expectPaymentRequired(createdType, '/accompaniment-types')
    expectPaymentRequired(removedProduct, `/products/${product.id}`)
    await expect(
      fixture.accompanimentTypes.findByName(establishmentId, 'Blocked Topping'),
    ).resolves.toBeUndefined()
    await expect(
      fixture.products.findById(establishmentId, product.id),
    ).resolves.toMatchObject({ name: 'Preserved Syrup', status: product.status })
    expect(foreign.status).toBe(200)
  })

  it('removes access from an open session once the trial end passes', async () => {
    const { establishmentId } = MrpModuleFixture.accounts
    const subscription =
      await fixture.subscriptions.findByEstablishmentId(establishmentId)
    const trialEndsAt = subscription?.trialEndsAt?.getTime() ?? Number.NaN
    const cookie = managerRequestAuthorization()
    const clock = vi.spyOn(DatetimeProvider.prototype, 'now')

    try {
      clock.mockReturnValue(new Date(trialEndsAt - 1))
      const beforeEnd = await request(fixture.app.getHttpServer())
        .get('/products')
        .set('Cookie', cookie)
      clock.mockReturnValue(new Date(trialEndsAt))
      const atEnd = await request(fixture.app.getHttpServer())
        .get('/products')
        .set('Cookie', cookie)

      expect(beforeEnd.status).toBe(200)
      expectPaymentRequired(atEnd, '/products')
    } finally {
      clock.mockRestore()
    }
  })

  it('rejects a shop whose trial is still being prepared', async () => {
    await fixture.subscriptions.removeAll()

    for (const cookie of [
      managerRequestAuthorization(),
      operatorRequestAuthorization(),
    ]) {
      const response = await request(fixture.app.getHttpServer())
        .get('/products')
        .set('Cookie', cookie)

      expectPaymentRequired(response, '/products')
    }
  })
})

function expectPaymentRequired(response: request.Response, path: string) {
  expect(response.status).toBe(402)
  expect(response.body).toEqual({
    statusCode: 402,
    title: 'Pagamento Necessário',
    message: expect.any(String),
    timestamp: expect.any(String),
    path,
  })
}
