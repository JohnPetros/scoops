import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)
const SCRIPT = fileURLToPath(new URL('../validate-deploy-env.mjs', import.meta.url))
const RELEASE_SHA = 'a'.repeat(40)
const SECRET = 's'.repeat(32)

const VALID_WEB_ENV = {
  SCOOPS_WEB_APP_MODE: 'stg',
  VITE_SCOOPS_WEB_APP_MODE: 'stg',
  VITE_SCOOPS_SERVER_APP_URL: 'https://web-staging.scoops.test',
  VITE_SCOOPS_SERVER_API_PREFIX: '/api/server',
  SCOOPS_SERVER_APP_URL: 'https://server-staging.scoops.test',
  SCOOPS_RELEASE_SHA: RELEASE_SHA,
  VITE_SCOOPS_RELEASE_SHA: RELEASE_SHA,
  SENTRY_DSN: '',
  VITE_SENTRY_DSN: '',
  PORT: '8080',
}

const VALID_SERVER_ENV = {
  DATABASE_URL: 'postgresql://user:password@db.scoops.test:5432/postgres',
  SCOOPS_SERVER_APP_MODE: 'stg',
  SCOOPS_SERVER_APP_URL: 'https://web-staging.scoops.test',
  SCOOPS_WEB_APP_URL: 'https://web-staging.scoops.test',
  BETTER_AUTH_SECRET: SECRET,
  SCOOPS_PDV_PREVIEW_TOKEN_SECRET: SECRET,
  SCOOPS_EMAIL_PROVIDER: 'resend',
  RESEND_API_KEY: 're_test',
  SCOOPS_EMAIL_SENDER: 'no-reply@scoops.test',
  SENTRY_DSN: '',
  PORT: '8080',
}

async function validate(app, env, mode = 'stg') {
  const directory = await mkdtemp(path.join(tmpdir(), 'validate-deploy-env-'))
  const envFile = path.join(directory, `${app}.env`)
  const source = Object.entries(env)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n')
  await writeFile(envFile, source)

  try {
    const { stdout } = await run(process.execPath, [
      '--experimental-strip-types',
      '--no-warnings',
      SCRIPT,
      app,
      envFile,
      '--mode',
      mode,
      '--release-sha',
      RELEASE_SHA,
    ])
    return { ok: true, output: stdout }
  } catch (error) {
    return { ok: false, output: error.stderr }
  }
}

test('accepts a complete staging web env file', async () => {
  const result = await validate('web', VALID_WEB_ENV)

  assert.equal(result.ok, true, result.output)
})

test('names the renamed and missing settings of a stale web env file', async () => {
  const { SCOOPS_SERVER_APP_URL: _, ...staleEnv } = VALID_WEB_ENV
  const result = await validate('web', {
    ...staleEnv,
    SCOOPS_SERVER_PROXY_URL: 'https://old-server.herokuapp.test',
  })

  assert.equal(result.ok, false)
  assert.match(
    result.output,
    /SCOOPS_SERVER_PROXY_URL was renamed to SCOOPS_SERVER_APP_URL/u,
  )
  assert.match(result.output, /SCOOPS_SERVER_APP_URL is required/u)
  assert.doesNotMatch(result.output, /herokuapp/u)
})

test('reports web schema issues under their env setting names', async () => {
  const result = await validate('web', {
    ...VALID_WEB_ENV,
    VITE_SCOOPS_SERVER_API_PREFIX: 'api/server',
  })

  assert.equal(result.ok, false)
  assert.match(result.output, /VITE_SCOOPS_SERVER_API_PREFIX: /u)
})

test('rejects a web env file built for another mode', async () => {
  const result = await validate('web', VALID_WEB_ENV, 'prod')

  assert.equal(result.ok, false)
  assert.match(result.output, /SCOOPS_WEB_APP_MODE must be prod/u)
  assert.match(result.output, /VITE_SCOOPS_WEB_APP_MODE must be prod/u)
})

test('requires a Sentry DSN for production web builds', async () => {
  const result = await validate(
    'web',
    { ...VALID_WEB_ENV, SCOOPS_WEB_APP_MODE: 'prod', VITE_SCOOPS_WEB_APP_MODE: 'prod' },
    'prod',
  )

  assert.equal(result.ok, false)
  assert.match(result.output, /VITE_SENTRY_DSN: Sentry DSN is required in production/u)
})

test('accepts a complete staging server env file', async () => {
  const result = await validate('server', VALID_SERVER_ENV)

  assert.equal(result.ok, true, result.output)
})

test('requires server settings whose schema defaults are local', async () => {
  const { DATABASE_URL: _, ...env } = VALID_SERVER_ENV
  const result = await validate('server', {
    ...env,
    SCOOPS_WEB_APP_URL: 'http://127.0.0.1:4000',
  })

  assert.equal(result.ok, false)
  assert.match(result.output, /DATABASE_URL is required/u)
  assert.match(result.output, /SCOOPS_WEB_APP_URL must be an https URL/u)
})

test('reports server schema issues without printing secret values', async () => {
  const result = await validate('server', {
    ...VALID_SERVER_ENV,
    BETTER_AUTH_SECRET: 'too-short-secret',
  })

  assert.equal(result.ok, false)
  assert.match(result.output, /BETTER_AUTH_SECRET: /u)
  assert.doesNotMatch(result.output, /too-short-secret/u)
})
