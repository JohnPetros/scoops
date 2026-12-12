import { describe, expect, it } from 'vitest'

import { parseSeedEnv } from '@/shared/database/seed-env'

const STAGING_PASSWORD = 'staging-seed-password'

function issuePaths(environment: NodeJS.ProcessEnv) {
  try {
    parseSeedEnv(environment)
  } catch (error) {
    return (error as { issues: { path: PropertyKey[] }[] }).issues.map(({ path }) =>
      path.join('.'),
    )
  }
  return []
}

describe('Seed env', () => {
  it('should use the development password when none is set in dev', () => {
    expect(parseSeedEnv({ SCOOPS_SERVER_APP_MODE: 'dev' })).toEqual({
      SCOOPS_SERVER_APP_MODE: 'dev',
      SCOOPS_SEED_USER_PASSWORD: '12345678',
    })
  })

  it('should treat an empty password as unset in dev', () => {
    expect(
      parseSeedEnv({ SCOOPS_SERVER_APP_MODE: 'dev', SCOOPS_SEED_USER_PASSWORD: '' })
        .SCOOPS_SEED_USER_PASSWORD,
    ).toBe('12345678')
  })

  it('should use the configured password in dev', () => {
    expect(
      parseSeedEnv({
        SCOOPS_SERVER_APP_MODE: 'dev',
        SCOOPS_SEED_USER_PASSWORD: STAGING_PASSWORD,
      }).SCOOPS_SEED_USER_PASSWORD,
    ).toBe(STAGING_PASSWORD)
  })

  it('should use the configured password in stg', () => {
    expect(
      parseSeedEnv({
        SCOOPS_SERVER_APP_MODE: 'stg',
        SCOOPS_SEED_USER_PASSWORD: STAGING_PASSWORD,
      }),
    ).toEqual({
      SCOOPS_SERVER_APP_MODE: 'stg',
      SCOOPS_SEED_USER_PASSWORD: STAGING_PASSWORD,
    })
  })

  it('should require the password in stg', () => {
    expect(issuePaths({ SCOOPS_SERVER_APP_MODE: 'stg' })).toEqual([
      'SCOOPS_SEED_USER_PASSWORD',
    ])
    expect(
      issuePaths({ SCOOPS_SERVER_APP_MODE: 'stg', SCOOPS_SEED_USER_PASSWORD: '' }),
    ).toEqual(['SCOOPS_SEED_USER_PASSWORD'])
  })

  it('should reject the public development password in stg', () => {
    expect(
      issuePaths({
        SCOOPS_SERVER_APP_MODE: 'stg',
        SCOOPS_SEED_USER_PASSWORD: '12345678',
      }),
    ).toEqual(['SCOOPS_SEED_USER_PASSWORD'])
  })

  it('should reject a password outside the account password length', () => {
    expect(
      issuePaths({ SCOOPS_SERVER_APP_MODE: 'dev', SCOOPS_SEED_USER_PASSWORD: 'short' }),
    ).toEqual(['SCOOPS_SEED_USER_PASSWORD'])
    expect(
      issuePaths({
        SCOOPS_SERVER_APP_MODE: 'stg',
        SCOOPS_SEED_USER_PASSWORD: 'x'.repeat(65),
      }),
    ).toEqual(['SCOOPS_SEED_USER_PASSWORD'])
  })

  it('should refuse any mode other than dev and stg', () => {
    expect(
      issuePaths({
        SCOOPS_SERVER_APP_MODE: 'prod',
        SCOOPS_SEED_USER_PASSWORD: STAGING_PASSWORD,
      }),
    ).toEqual(['SCOOPS_SERVER_APP_MODE'])
  })
})
