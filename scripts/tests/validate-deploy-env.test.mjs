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

// What the server workflow writes: its fixed settings, without the app secrets
// that live only in Coolify.
const ASAAS_SANDBOX_URL = 'https://api-sandbox.asaas.com/v3'
const ASAAS_PRODUCTION_URL = 'https://api.asaas.com/v3'

const VALID_SERVER_ENV = {
  SCOOPS_SERVER_APP_MODE: 'stg',
  SCOOPS_SERVER_APP_URL: 'https://web-staging.scoops.test',
  SCOOPS_WEB_APP_URL: 'https://web-staging.scoops.test',
  SCOOPS_EMAIL_PROVIDER: 'resend',
  SCOOPS_EMAIL_SENDER: 'no-reply@scoops.test',
  ASAAS_API_URL: ASAAS_SANDBOX_URL,
  INNGEST_DEV: '0',
  SENTRY_DSN: '',
  PORT: '8080',
}

const VALID_PRODUCTION_SERVER_ENV = {
  ...VALID_SERVER_ENV,
  SCOOPS_SERVER_APP_MODE: 'prod',
  SCOOPS_SERVER_APP_URL: 'https://scoops.test',
  SCOOPS_WEB_APP_URL: 'https://scoops.test',
  ASAAS_API_URL: ASAAS_PRODUCTION_URL,
  SENTRY_DSN: 'https://public@sentry.test/1',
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

test('names missing and insecure web settings without printing their values', async () => {
  const result = await validate('web', {
    ...VALID_WEB_ENV,
    SCOOPS_SERVER_APP_URL: '',
    VITE_SCOOPS_SERVER_APP_URL: 'http://web-staging.scoops.test',
  })

  assert.equal(result.ok, false)
  assert.match(result.output, /SCOOPS_SERVER_APP_URL is required/u)
  assert.match(result.output, /VITE_SCOOPS_SERVER_APP_URL must be an https URL/u)
  assert.doesNotMatch(result.output, /web-staging\.scoops\.test/u)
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

test('accepts a staging server env file without the Coolify-held secrets', async () => {
  const result = await validate('server', VALID_SERVER_ENV)

  assert.equal(result.ok, true, result.output)
  assert.doesNotMatch(result.output, /BETTER_AUTH_SECRET|RESEND_API_KEY/u)
})

test('requires server settings whose schema defaults are local', async () => {
  const { SCOOPS_SERVER_APP_URL: _, ...env } = VALID_SERVER_ENV
  const result = await validate('server', {
    ...env,
    SCOOPS_WEB_APP_URL: 'http://127.0.0.1:4000',
  })

  assert.equal(result.ok, false)
  assert.match(result.output, /SCOOPS_SERVER_APP_URL is required/u)
  assert.match(result.output, /SCOOPS_WEB_APP_URL must be an https URL/u)
})

test('reports issues of the server settings it holds without printing values', async () => {
  const result = await validate('server', {
    ...VALID_SERVER_ENV,
    SCOOPS_EMAIL_SENDER: 'not-an-email-address',
  })

  assert.equal(result.ok, false)
  assert.match(result.output, /SCOOPS_EMAIL_SENDER: /u)
  assert.doesNotMatch(result.output, /not-an-email-address/u)
})

test('accepts a production server env file with the production Asaas URL', async () => {
  const result = await validate('server', VALID_PRODUCTION_SERVER_ENV, 'prod')

  assert.equal(result.ok, true, result.output)
})

test('refuses a server env file without ASAAS_API_URL by name', async () => {
  const { ASAAS_API_URL: _, ...env } = VALID_SERVER_ENV
  const result = await validate('server', env)

  assert.equal(result.ok, false)
  assert.match(result.output, /ASAAS_API_URL is required/u)
})

test('refuses a local Asaas URL in staging by name', async () => {
  const result = await validate('server', {
    ...VALID_SERVER_ENV,
    ASAAS_API_URL: 'http://127.0.0.1:4010',
  })

  assert.equal(result.ok, false)
  assert.match(result.output, /ASAAS_API_URL: /u)
  assert.doesNotMatch(result.output, /127\.0\.0\.1/u)
})

test('refuses the production Asaas URL in staging by name', async () => {
  const result = await validate('server', {
    ...VALID_SERVER_ENV,
    ASAAS_API_URL: ASAAS_PRODUCTION_URL,
  })

  assert.equal(result.ok, false)
  assert.match(result.output, /ASAAS_API_URL: /u)
})

test('refuses the Sandbox Asaas URL in production by name', async () => {
  const result = await validate(
    'server',
    { ...VALID_PRODUCTION_SERVER_ENV, ASAAS_API_URL: ASAAS_SANDBOX_URL },
    'prod',
  )

  assert.equal(result.ok, false)
  assert.match(result.output, /ASAAS_API_URL: /u)
})

test('refuses a short Asaas webhook token put in the env file by mistake', async () => {
  const shortToken = 'a'.repeat(31)
  const result = await validate('server', {
    ...VALID_SERVER_ENV,
    ASAAS_WEBHOOK_TOKEN: shortToken,
  })

  assert.equal(result.ok, false)
  assert.match(result.output, /ASAAS_WEBHOOK_TOKEN: /u)
  assert.doesNotMatch(result.output, new RegExp(shortToken, 'u'))
})

test('accepts a 32-character Asaas webhook token present in the env file', async () => {
  const result = await validate('server', {
    ...VALID_SERVER_ENV,
    ASAAS_WEBHOOK_TOKEN: 'b'.repeat(32),
  })

  assert.equal(result.ok, true, result.output)
})

test('refuses an empty Asaas API key put in the env file by mistake', async () => {
  const result = await validate('server', { ...VALID_SERVER_ENV, ASAAS_API_KEY: '' })

  assert.equal(result.ok, false)
  assert.match(result.output, /ASAAS_API_KEY: /u)
})

test('accepts a server env file whose trusted proxies mix presets, addresses and ranges', async () => {
  const result = await validate('server', {
    ...VALID_SERVER_ENV,
    SCOOPS_SERVER_TRUSTED_PROXIES: 'loopback, 10.0.0.0/8, 2001:db8::/32, 203.0.113.7',
  })

  assert.equal(result.ok, true, result.output)
})

test('accepts a server env file without trusted proxies through the schema default', async () => {
  const result = await validate('server', VALID_SERVER_ENV)

  assert.equal(result.ok, true, result.output)
})

for (const invalidList of ['not-an-ip', '10.0.0.0/33', 'loopback,,', '']) {
  test(`refuses the trusted proxies "${invalidList}" by name`, async () => {
    const result = await validate('server', {
      ...VALID_SERVER_ENV,
      SCOOPS_SERVER_TRUSTED_PROXIES: invalidList,
    })

    assert.equal(result.ok, false)
    assert.match(result.output, /SCOOPS_SERVER_TRUSTED_PROXIES: /u)
  })
}
