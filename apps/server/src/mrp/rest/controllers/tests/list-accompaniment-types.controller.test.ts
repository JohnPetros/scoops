import { ProductCategory } from '@scoops/core/mrp/domain/structures'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import type { BetterAuthFixture } from '@/identity/fixtures/better-auth-fixture'
import { MrpModuleFixture } from '@/mrp/fixtures/mrp-module-fixture'

import {
  addGlobalAccompanimentWithRows,
  createProduct,
  expectPaymentRequired,
  managerRequestAuthorization,
  operatorRequestAuthorization,
  prepareMrpFixture,
  resetMrpFixture,
} from './mrp-controller-test-helpers'

describe('List Accompaniment Types Controller [GET /accompaniment-types]', () => {
  let fixture: MrpModuleFixture
  let auth: BetterAuthFixture

  beforeAll(async () => ({ fixture, auth } = await prepareMrpFixture()))
  beforeEach(async () => resetMrpFixture(fixture, auth))
  afterAll(async () => fixture?.close())

  it('returns stable tenant-qualified pagination and live usage counts', async () => {
    const owner = await fixture.addProduct(
      createProduct({ name: 'Types Portion', categories: [ProductCategory.Portion] }),
    )
    const target = await fixture.addProduct(
      createProduct({
        name: 'Types Target',
        categories: [ProductCategory.Accompaniment],
      }),
    )
    const usedType = await fixture.addAccompanimentType({
      establishmentId: owner.establishmentId,
      name: 'Type 02',
    })
    await fixture.addProductAccompaniment({
      establishmentId: owner.establishmentId,
      productId: owner.id,
      accompanimentProductId: target.id,
      accompanimentTypeId: usedType.id,
      quantityPerPortion: 1,
    })
    for (const index of [1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      await fixture.addAccompanimentType({
        establishmentId: owner.establishmentId,
        name: `Type ${String(index).padStart(2, '0')}`,
      })
    }
    const foreignType = await fixture.addAccompanimentType({
      establishmentId: '42000000-0000-0000-0000-000000000001',
      name: 'Foreign Type',
    })

    const firstPage = await request(fixture.app.getHttpServer())
      .get('/accompaniment-types?page=1&pageSize=10')
      .set('Cookie', managerRequestAuthorization())
    const secondPage = await request(fixture.app.getHttpServer())
      .get('/accompaniment-types?page=2&pageSize=10')
      .set('Cookie', managerRequestAuthorization())

    expect(firstPage.status).toBe(200)
    expect(firstPage.body).toMatchObject({
      page: 1,
      pageSize: 10,
      total: 12,
      totalPages: 2,
    })
    expect(
      firstPage.body.items.map((item: { type: { name: string } }) => item.type.name),
    ).toEqual([
      'Type 01',
      'Type 02',
      'Type 03',
      'Type 04',
      'Type 05',
      'Type 06',
      'Type 07',
      'Type 08',
      'Type 09',
      'Type 10',
    ])
    expect(firstPage.body.items[1]).toMatchObject({
      type: { id: usedType.id },
      usageCount: 1,
    })
    expect(secondPage.status).toBe(200)
    expect(
      secondPage.body.items.map((item: { type: { name: string } }) => item.type.name),
    ).toEqual(['Type 11', 'Type 12'])
    expect(JSON.stringify(firstPage.body)).not.toContain(foreignType.id)
  })

  it('counts rows and global records referencing a type exactly once each', async () => {
    const portions = [
      await fixture.addProduct(
        createProduct({ name: 'Usage Portion A', categories: [ProductCategory.Portion] }),
      ),
      await fixture.addProduct(
        createProduct({ name: 'Usage Portion B', categories: [ProductCategory.Portion] }),
      ),
    ]
    const globalTarget = await fixture.addProduct(
      createProduct({
        name: 'Usage Global Target',
        categories: [ProductCategory.Accompaniment],
        accompanimentPrice: 2,
      }),
    )
    const individualTarget = await fixture.addProduct(
      createProduct({
        name: 'Usage Individual Target',
        categories: [ProductCategory.Accompaniment],
        accompanimentPrice: 2,
      }),
    )
    const globalOnlyTarget = await fixture.addProduct(
      createProduct({
        name: 'Usage Global Only Target',
        categories: [ProductCategory.Accompaniment],
        accompanimentPrice: 2,
      }),
    )
    const establishmentId = portions[0].establishmentId
    const mixedType = await fixture.addAccompanimentType({
      establishmentId,
      name: 'A Mixed',
    })
    const globalOnlyType = await fixture.addAccompanimentType({
      establishmentId,
      name: 'B Global Only',
    })
    const unusedType = await fixture.addAccompanimentType({
      establishmentId,
      name: 'C Unused',
    })
    await addGlobalAccompanimentWithRows(fixture, {
      target: globalTarget,
      type: mixedType,
      portions,
    })
    await fixture.addProductAccompaniment({
      establishmentId,
      productId: portions[0].id,
      accompanimentProductId: individualTarget.id,
      accompanimentTypeId: mixedType.id,
      quantityPerPortion: 1,
    })
    await addGlobalAccompanimentWithRows(fixture, {
      target: globalOnlyTarget,
      type: globalOnlyType,
      portions: [],
    })

    const response = await request(fixture.app.getHttpServer())
      .get('/accompaniment-types?page=1&pageSize=10')
      .set('Cookie', managerRequestAuthorization())

    expect(response.status).toBe(200)
    expect(response.body.total).toBe(3)
    expect(
      response.body.items.map((item: { type: { id: string }; usageCount: number }) => [
        item.type.id,
        item.usageCount,
      ]),
    ).toEqual([
      [mixedType.id, 4],
      [globalOnlyType.id, 1],
      [unusedType.id, 0],
    ])
  })

  it('normalizes search and clamps a page beyond the last page', async () => {
    await fixture.addAccompanimentType({
      establishmentId: '41000000-0000-0000-0000-000000000001',
      name: 'Chocolate Sauce',
    })

    const response = await request(fixture.app.getHttpServer())
      .get('/accompaniment-types?search=%20chocolate%20&page=99&pageSize=10')
      .set('Cookie', managerRequestAuthorization())

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({ page: 1, total: 1, totalPages: 1 })
    expect(response.body.items[0].type.name).toBe('Chocolate Sauce')
  })

  it('enforces authentication and Manager authorization', async () => {
    const anonymous = await request(fixture.app.getHttpServer()).get(
      '/accompaniment-types',
    )
    const operator = await request(fixture.app.getHttpServer())
      .get('/accompaniment-types')
      .set('Cookie', operatorRequestAuthorization())
    const malformed = await request(fixture.app.getHttpServer())
      .get('/accompaniment-types?page=0')
      .set('Cookie', managerRequestAuthorization())

    expect(anonymous.status).toBe(401)
    expect(operator.status).toBe(403)
    expect(malformed.status).toBe(422)
  })

  it('rejects the types list of a blocked shop', async () => {
    await fixture.subscriptions.replace(MrpModuleFixture.accounts.establishmentId, {
      status: 'blocked',
    })

    const response = await request(fixture.app.getHttpServer())
      .get('/accompaniment-types')
      .set('Cookie', managerRequestAuthorization())

    expectPaymentRequired(response, '/accompaniment-types')
  })
})
