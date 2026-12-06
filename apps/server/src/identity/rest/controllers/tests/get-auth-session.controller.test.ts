import type { Establishment, User } from '@scoops/core/identity/domain/entities'
import {
  EstablishmentStatus,
  UserProfile,
  UserStatus,
} from '@scoops/core/identity/domain/structures'
import { IDENTITY_PROVIDERS, IDENTITY_REPOSITORIES } from '@/identity/constants'
import { getTrustedOrigins } from '@/identity/provision/auth'
import { EnvProvider } from '@/shared/provision/env/env-provider'
import type {
  EstablishmentsRepository,
  UsersRepository,
} from '@scoops/core/identity/interfaces'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { IdentityModuleFixture } from '@/identity/fixtures/identity-module-fixture'
import { BetterAuthFixture } from '@/identity/fixtures/better-auth-fixture'

const managerId = '00000000-0000-0000-0000-000000000001'
const establishmentId = '10000000-0000-0000-0000-000000000001'
const activeToken = 'active-token'

function createActiveEstablishment() {
  const now = new Date('2026-01-01T00:00:00.000Z')

  return {
    id: establishmentId,
    name: 'Active Establishment',
    status: EstablishmentStatus.Active,
    createdAt: now,
    updatedAt: now,
  } satisfies Establishment
}

function createActiveManager(overrides: Partial<User> = {}) {
  const now = new Date('2026-01-01T00:00:00.000Z')

  return {
    id: managerId,
    establishmentId,
    name: 'Active Manager',
    email: 'manager@example.com',
    profile: UserProfile.Manager,
    status: UserStatus.Active,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  } satisfies User
}

describe('Get Auth Session Controller [GET /auth/session]', () => {
  const betterAuthFixture = new BetterAuthFixture()
  let fixture: IdentityModuleFixture

  beforeAll(async () => {
    fixture = await IdentityModuleFixture.register(betterAuthFixture)
  })

  beforeEach(async () => {
    await betterAuthFixture.clear()
    await fixture.resetDatabase()
  })

  afterAll(async () => {
    await fixture?.close()
  })

  it('rejects a missing or invalid authorization header neutrally', async () => {
    const app = fixture.app.getHttpServer()

    const [missing, invalid] = await Promise.all([
      request(app).get('/auth/session'),
      request(app).get('/auth/session').set('Authorization', 'Basic token'),
    ])

    expect(missing.status).toBe(401)
    expect(invalid.status).toBe(401)
    expect(missing.body).toMatchObject({
      title: 'Autenticação necessária',
      message: 'A autenticação é necessária.',
    })
    expect(invalid.body).toMatchObject({
      title: 'Autenticação necessária',
      message: 'A autenticação é necessária.',
    })
  })

  it('rejects a valid provider subject without active local access neutrally', async () => {
    const user = createActiveManager()
    const establishmentsRepository = fixture.get<EstablishmentsRepository>(
      IDENTITY_REPOSITORIES.establishments,
    )
    const usersRepository = fixture.get<UsersRepository>(IDENTITY_REPOSITORIES.users)

    betterAuthFixture.setUser(activeToken, { id: user.id, email: user.email })

    const response = await request(fixture.app.getHttpServer())
      .get('/auth/session')
      .set('Cookie', betterAuthFixture.cookieFor())

    expect(response.status).toBe(401)
    expect(response.body).toMatchObject({
      title: 'Autenticação necessária',
      message: 'A autenticação é necessária.',
    })
    await expect(
      establishmentsRepository.findById(establishmentId),
    ).resolves.toBeUndefined()
    await expect(usersRepository.findByProviderSubject(user.id)).resolves.toBeUndefined()
  })

  it('returns only the server-derived safe account projection', async () => {
    const establishment = createActiveEstablishment()
    const user = createActiveManager()

    await fixture.seeder.run({
      establishments: [establishment],
      users: [user],
      registrationAttempts: [],
    })
    betterAuthFixture.setUser(activeToken, { id: user.id, email: user.email })

    const response = await request(fixture.app.getHttpServer())
      .get('/auth/session')
      .set('Cookie', betterAuthFixture.cookieFor())

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      id: user.id,
      establishmentId: user.establishmentId,
      establishmentName: establishment.name,
      name: user.name,
      email: user.email,
      profile: user.profile,
    })
  })

  it('rejects inactive local access without disclosing its state', async () => {
    const establishment = createActiveEstablishment()
    const user = createActiveManager({ status: UserStatus.Inactive })

    await fixture.seeder.run({
      establishments: [establishment],
      users: [user],
      registrationAttempts: [],
    })
    betterAuthFixture.setUser(activeToken, { id: user.id, email: user.email })

    const response = await request(fixture.app.getHttpServer())
      .get('/auth/session')
      .set('Cookie', betterAuthFixture.cookieFor())

    expect(response.status).toBe(401)
    expect(response.body).toMatchObject({ title: 'Autenticação necessária' })
  })

  it('keeps the Better Auth session read the web makes unlimited while sign-in stays rate limited', async () => {
    const auth = fixture.app.get(IDENTITY_PROVIDERS.betterAuth)
    const envProvider = fixture.app.get(EnvProvider)
    const baseUrl = envProvider.get('SCOOPS_SERVER_APP_URL')
    const origin = getTrustedOrigins(envProvider.get('SCOOPS_WEB_APP_URL'))[0] ?? ''

    const sessionStatuses: number[] = []
    for (let call = 0; call < 130; call += 1) {
      const response = await auth.handler(new Request(`${baseUrl}/api/auth/get-session`))
      sessionStatuses.push(response.status)
    }

    const signInStatuses: number[] = []
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const response = await auth.handler(
        new Request(`${baseUrl}/api/auth/sign-in/email`, {
          method: 'POST',
          headers: { Origin: origin, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'rate-limit@example.com',
            password: 'wrong-password-1',
          }),
        }),
      )
      signInStatuses.push(response.status)
    }

    expect(sessionStatuses.filter((status) => status !== 200)).toEqual([])
    expect(signInStatuses).toContain(429)
  })
})
