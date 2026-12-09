import { BillingProfileFaker } from '@scoops/core/billing/domain/entities/fakers'
import { BillingHolderType, BrazilianState } from '@scoops/core/billing/domain/structures'
import type { BillingProfilesRepository } from '@scoops/core/billing/interfaces'
import { billingProfileResponseSchema } from '@scoops/validation'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { BILLING_REPOSITORIES } from '@/billing/constants'
import { BillingModuleFixture } from '@/billing/fixtures/billing-module-fixture'
import { BetterAuthFixture } from '@/identity/fixtures/better-auth-fixture'

describe('Get Billing Profile Controller [GET /billing-profile]', () => {
  const accounts = BillingModuleFixture.accounts
  let fixture: BillingModuleFixture
  let auth: BetterAuthFixture
  let profiles: BillingProfilesRepository

  beforeAll(async () => {
    auth = new BetterAuthFixture()
    fixture = await BillingModuleFixture.register(auth)
    profiles = fixture.get<BillingProfilesRepository>(BILLING_REPOSITORIES.profiles)
  })

  beforeEach(async () => fixture.reset(auth))
  afterAll(async () => fixture?.close())

  function getBillingProfile(sessionToken: string) {
    return request(fixture.app.getHttpServer())
      .get('/billing-profile')
      .set('Cookie', auth.cookieFor(sessionToken))
  }

  it("returns only the Manager's own shop billing data", async () => {
    const profile = await profiles.add(
      BillingProfileFaker.fake({
        establishmentId: accounts.establishmentId,
        holderType: BillingHolderType.Company,
        holderName: 'Gelateria Centro Ltda',
        taxId: '12ABC34501DE35',
        billingEmail: 'financeiro@gelateria.example.com',
        phone: '11987654321',
        address: {
          postalCode: '01310100',
          street: 'Avenida Paulista',
          number: 'S/N',
          complement: 'Sala 4',
          neighborhood: 'Bela Vista',
          city: 'São Paulo',
          state: BrazilianState.SP,
          country: 'BR',
        },
      }),
    )
    const foreignProfile = await profiles.add(
      BillingProfileFaker.fake({
        establishmentId: accounts.foreignEstablishmentId,
        holderName: 'Sorveteria Vizinha Ltda',
      }),
    )

    const response = await getBillingProfile(accounts.managerToken)
    const foreignResponse = await getBillingProfile(accounts.foreignManagerToken)

    expect(response.status).toBe(200)
    expect(response.body).toStrictEqual({
      id: profile.id,
      establishmentId: accounts.establishmentId,
      holderType: 'company',
      holderName: 'Gelateria Centro Ltda',
      taxId: '12ABC34501DE35',
      billingEmail: 'financeiro@gelateria.example.com',
      phone: '11987654321',
      address: {
        postalCode: '01310100',
        street: 'Avenida Paulista',
        number: 'S/N',
        complement: 'Sala 4',
        neighborhood: 'Bela Vista',
        city: 'São Paulo',
        state: 'SP',
        country: 'BR',
      },
      createdAt: profile.createdAt.toISOString(),
      updatedAt: profile.updatedAt.toISOString(),
    })
    expect(billingProfileResponseSchema.safeParse(response.body).success).toBe(true)
    expect(foreignResponse.status).toBe(200)
    expect(foreignResponse.body).toMatchObject({
      id: foreignProfile.id,
      establishmentId: accounts.foreignEstablishmentId,
      holderName: 'Sorveteria Vizinha Ltda',
    })
  })

  it('omits the optional complement when the shop has none', async () => {
    await profiles.add(
      BillingProfileFaker.fake({
        establishmentId: accounts.establishmentId,
        address: {
          ...BillingProfileFaker.fake().address,
          complement: undefined,
        },
      }),
    )

    const response = await getBillingProfile(accounts.managerToken)

    expect(response.status).toBe(200)
    expect(response.body.address).not.toHaveProperty('complement')
    expect(billingProfileResponseSchema.safeParse(response.body).success).toBe(true)
  })

  it('answers 404 while the shop has no billing data, even when another shop has', async () => {
    await profiles.add(
      BillingProfileFaker.fake({ establishmentId: accounts.foreignEstablishmentId }),
    )

    const response = await getBillingProfile(accounts.managerToken)

    expect(response.status).toBe(404)
    expect(response.body.message).toBe('Perfil de faturamento não encontrado.')
  })

  it('forbids an Operator and rejects anonymous access', async () => {
    await profiles.add(
      BillingProfileFaker.fake({ establishmentId: accounts.establishmentId }),
    )

    const operatorResponse = await getBillingProfile(accounts.operatorToken)
    const anonymousResponse = await request(fixture.app.getHttpServer()).get(
      '/billing-profile',
    )

    expect(operatorResponse.status).toBe(403)
    expect(operatorResponse.body).not.toHaveProperty('taxId')
    expect(anonymousResponse.status).toBe(401)
    expect(anonymousResponse.body).not.toHaveProperty('taxId')
  })
})
