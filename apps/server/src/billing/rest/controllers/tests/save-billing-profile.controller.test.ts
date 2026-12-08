import { BillingProfileFaker } from '@scoops/core/billing/domain/entities/fakers'
import type { BillingProfilesRepository } from '@scoops/core/billing/interfaces'
import { billingProfileResponseSchema } from '@scoops/validation'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { BILLING_REPOSITORIES } from '@/billing/constants'
import { BillingModuleFixture } from '@/billing/fixtures/billing-module-fixture'
import { BetterAuthFixture } from '@/identity/fixtures/better-auth-fixture'

const ASAAS_REFUSED_MESSAGE =
  'O Asaas não aceitou esses dados. Confira e tente novamente.'

const ADDRESS = {
  postalCode: '01310-100',
  street: 'Avenida Paulista',
  number: '1578',
  neighborhood: 'Bela Vista',
  city: 'São Paulo',
  state: 'SP',
}

const INDIVIDUAL = {
  holderType: 'individual',
  holderName: 'Maria Silva',
  taxId: '123.456.789-09',
  billingEmail: 'maria@example.com',
  phone: '(11) 98765-4321',
  address: ADDRESS,
}

const COMPANY = {
  holderType: 'company',
  holderName: 'Gelateria Centro Ltda',
  taxId: '12.abc.345/01de-35',
  billingEmail: 'financeiro@gelateria.example.com',
  phone: '(11) 3456-7890',
  address: { ...ADDRESS, number: 's/n', complement: 'Sala 4' },
}

describe('Save Billing Profile Controller [PUT /billing-profile]', () => {
  const accounts = BillingModuleFixture.accounts
  let fixture: BillingModuleFixture
  let auth: BetterAuthFixture
  let profiles: BillingProfilesRepository

  beforeAll(async () => {
    auth = new BetterAuthFixture()
    fixture = await BillingModuleFixture.register(auth)
    profiles = fixture.get<BillingProfilesRepository>(BILLING_REPOSITORIES.profiles)
  })

  beforeEach(async () => {
    fixture.asaasStub.reset()
    await fixture.reset(auth)
  })
  afterAll(async () => fixture?.close())

  function saveBillingProfile(sessionToken: string, body: unknown) {
    return request(fixture.app.getHttpServer())
      .put('/billing-profile')
      .set('Cookie', auth.cookieFor(sessionToken))
      .send(body as object)
  }

  function findProfile(establishmentId: string = accounts.establishmentId) {
    return profiles.findByEstablishmentId(establishmentId)
  }

  it('stores an individual holder without punctuation', async () => {
    const response = await saveBillingProfile(accounts.managerToken, INDIVIDUAL)

    expect(response.status).toBe(200)
    expect(billingProfileResponseSchema.safeParse(response.body).success).toBe(true)
    expect(response.body).toMatchObject({
      establishmentId: accounts.establishmentId,
      holderType: 'individual',
      holderName: 'Maria Silva',
      taxId: '12345678909',
      billingEmail: 'maria@example.com',
      phone: '11987654321',
      address: {
        postalCode: '01310100',
        street: 'Avenida Paulista',
        number: '1578',
        neighborhood: 'Bela Vista',
        city: 'São Paulo',
        state: 'SP',
        country: 'BR',
      },
    })
    expect(await findProfile()).toMatchObject({
      id: response.body.id,
      taxId: '12345678909',
      phone: '11987654321',
      address: { postalCode: '01310100', number: '1578' },
    })
  })

  it('stores an alphanumeric CNPJ in upper case and a landline phone without punctuation', async () => {
    const response = await saveBillingProfile(accounts.managerToken, COMPANY)

    expect(response.status).toBe(200)
    expect(await findProfile()).toMatchObject({
      holderType: 'company',
      taxId: '12ABC34501DE35',
      phone: '1134567890',
      address: { number: 'S/N', complement: 'Sala 4', postalCode: '01310100' },
    })
    expect(response.body.taxId).toBe('12ABC34501DE35')
  })

  it("replaces the shop's profile on the next save without touching another shop", async () => {
    const foreignProfile = await profiles.add(
      BillingProfileFaker.fake({ establishmentId: accounts.foreignEstablishmentId }),
    )

    const first = await saveBillingProfile(accounts.managerToken, INDIVIDUAL)
    const second = await saveBillingProfile(accounts.managerToken, COMPANY)

    expect(first.status).toBe(200)
    expect(second.status).toBe(200)
    expect(second.body.id).toBe(first.body.id)
    expect(await findProfile()).toMatchObject({
      id: first.body.id,
      holderType: 'company',
      holderName: 'Gelateria Centro Ltda',
      taxId: '12ABC34501DE35',
    })
    expect(await findProfile(accounts.foreignEstablishmentId)).toStrictEqual(
      foreignProfile,
    )
  })

  it.each([
    ['a CNPJ with a wrong check digit', { ...COMPANY, taxId: '11.222.333/0001-82' }],
    ['a CPF with a wrong check digit', { ...INDIVIDUAL, taxId: '123.456.789-00' }],
    ['an unknown state', { ...INDIVIDUAL, address: { ...ADDRESS, state: 'XX' } }],
    ['a phone without area code', { ...INDIVIDUAL, phone: '98765-4321' }],
    ['a 7-digit CEP', { ...INDIVIDUAL, address: { ...ADDRESS, postalCode: '0131010' } }],
    [
      'a number that is not digits or S/N',
      {
        ...INDIVIDUAL,
        address: { ...ADDRESS, number: 'abc' },
      },
    ],
    ['a missing holder type', { ...INDIVIDUAL, holderType: undefined }],
  ])('rejects %s and saves nothing', async (_description, body) => {
    const response = await saveBillingProfile(accounts.managerToken, body)

    expect(response.status).toBe(422)
    expect(await findProfile()).toBeUndefined()
    expect(fixture.asaasStub.requests).toHaveLength(0)
  })

  describe('with an Asaas customer', () => {
    const PROVIDER_CUSTOMER_ID = 'cus_existing_000001'
    let previous: Awaited<ReturnType<typeof findProfile>>

    beforeEach(async () => {
      await fixture.seedSubscription({ providerCustomerId: PROVIDER_CUSTOMER_ID })
      previous = await profiles.add(
        BillingProfileFaker.fake({ establishmentId: accounts.establishmentId }),
      )
    })

    it('updates the Asaas customer and replaces the profile', async () => {
      const response = await saveBillingProfile(accounts.managerToken, INDIVIDUAL)

      const updates = fixture.asaasStub.requestsTo('PUT /customers/:id')
      expect(response.status).toBe(200)
      expect(updates).toHaveLength(1)
      expect(updates[0]).toMatchObject({
        path: `/customers/${PROVIDER_CUSTOMER_ID}`,
        body: {
          name: 'Maria Silva',
          cpfCnpj: '12345678909',
          email: 'maria@example.com',
          mobilePhone: '11987654321',
          postalCode: '01310100',
          address: 'Avenida Paulista',
          addressNumber: '1578',
          province: 'Bela Vista',
          externalReference: accounts.establishmentId,
        },
      })
      expect(fixture.asaasStub.requestsTo('POST /customers')).toHaveLength(0)
      expect(await findProfile()).toMatchObject({
        id: previous?.id,
        holderName: 'Maria Silva',
        taxId: '12345678909',
      })
    })

    it('creates the Asaas customer again and saves the profile when Asaas no longer finds it', async () => {
      fixture.asaasStub.respondOnce('PUT /customers/:id', {
        status: 404,
        body: { errors: [{ code: 'invalid_object', description: 'Não encontrado.' }] },
      })

      const response = await saveBillingProfile(accounts.managerToken, INDIVIDUAL)

      expect(response.status).toBe(200)
      expect(
        fixture.asaasStub.requestsTo('PUT /customers/:id').map(({ path }) => path),
      ).toEqual([`/customers/${PROVIDER_CUSTOMER_ID}`])
      expect(fixture.asaasStub.requestsTo('GET /customers')[0].query).toStrictEqual({
        externalReference: accounts.establishmentId,
      })
      expect(fixture.asaasStub.requestsTo('POST /customers')).toHaveLength(1)
      expect(fixture.asaasStub.requestsTo('POST /customers')[0].body).toMatchObject({
        cpfCnpj: '12345678909',
        externalReference: accounts.establishmentId,
      })
      expect(await findProfile()).toMatchObject({
        id: previous?.id,
        holderName: 'Maria Silva',
        taxId: '12345678909',
      })
    })

    it('answers 503 and keeps the profile when Asaas is unavailable', async () => {
      fixture.asaasStub.fail('PUT /customers/:id')

      const response = await saveBillingProfile(accounts.managerToken, INDIVIDUAL)

      expect(response.status).toBe(503)
      expect(JSON.stringify(response.body)).not.toContain(
        BillingModuleFixture.asaas.apiKey,
      )
      expect(await findProfile()).toStrictEqual(previous)
    })

    it('answers 503 and keeps the profile when Asaas does not answer in time', async () => {
      fixture.asaasStub.hang('PUT /customers/:id')

      const response = await saveBillingProfile(accounts.managerToken, INDIVIDUAL)

      expect(response.status).toBe(503)
      expect(await findProfile()).toStrictEqual(previous)
    })

    it('answers 400 and keeps the profile when Asaas refuses the data', async () => {
      fixture.asaasStub.reject('PUT /customers/:id')

      const response = await saveBillingProfile(accounts.managerToken, INDIVIDUAL)

      expect(response.status).toBe(400)
      expect(response.body.message).toBe(ASAAS_REFUSED_MESSAGE)
      expect(await findProfile()).toStrictEqual(previous)
    })
  })

  it('sends nothing to Asaas while the shop has no Asaas customer', async () => {
    await fixture.seedSubscription()

    const response = await saveBillingProfile(accounts.managerToken, INDIVIDUAL)

    expect(response.status).toBe(200)
    expect(fixture.asaasStub.requests).toHaveLength(0)
  })

  it('forbids an Operator and rejects anonymous access without saving', async () => {
    const operatorResponse = await saveBillingProfile(accounts.operatorToken, INDIVIDUAL)
    const anonymousResponse = await request(fixture.app.getHttpServer())
      .put('/billing-profile')
      .send(INDIVIDUAL)

    expect(operatorResponse.status).toBe(403)
    expect(anonymousResponse.status).toBe(401)
    expect(await findProfile()).toBeUndefined()
    expect(fixture.asaasStub.requests).toHaveLength(0)
  })
})
