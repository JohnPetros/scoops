// Validates the env file a deploy writes against the app's real environment
// schema, so missing or invalid settings fail by name before reaching Coolify.
// Usage:
//   node --experimental-strip-types scripts/validate-deploy-env.mjs \
//     <server|web> <env-file> --mode <stg|prod> --release-sha <sha>
// Messages name settings only and never print their values.
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

import { parseDotenv } from './coolify-deploy.mjs'

const SCHEMA_MODULES = {
  server: {
    path: '../packages/validation/src/environment/server-env-schema.ts',
    exportName: 'serverEnvSchema',
  },
  web: {
    path: '../packages/validation/src/environment/browser-env-schema.ts',
    exportName: 'browserEnvSchema',
  },
}

// Settings whose schema defaults point at local services, so a deploy must set them.
const REQUIRED_SETTINGS = {
  server: [
    'SCOOPS_SERVER_APP_MODE',
    'SCOOPS_SERVER_APP_URL',
    'SCOOPS_WEB_APP_URL',
    'ASAAS_API_URL',
  ],
  web: [
    'SCOOPS_WEB_APP_MODE',
    'VITE_SCOOPS_WEB_APP_MODE',
    'VITE_SCOOPS_SERVER_APP_URL',
    'VITE_SCOOPS_SERVER_API_PREFIX',
    'SCOOPS_SERVER_APP_URL',
  ],
}

const HTTPS_SETTINGS = {
  server: ['SCOOPS_SERVER_APP_URL', 'SCOOPS_WEB_APP_URL'],
  web: ['VITE_SCOOPS_SERVER_APP_URL', 'SCOOPS_SERVER_APP_URL'],
}

const MODE_SETTINGS = {
  server: ['SCOOPS_SERVER_APP_MODE'],
  web: ['SCOOPS_WEB_APP_MODE', 'VITE_SCOOPS_WEB_APP_MODE'],
}

// Server secrets live only in Coolify, so the server file holds a subset of its
// schema and only issues about the settings it contains apply. The web file is
// complete, because the web build reads every setting from the workflow.
const PARTIAL_APPS = new Set(['server'])

// The schema runs its cross-field checks (such as the Asaas URL per mode) only when
// every required setting parses, so the secrets that live only in Coolify get a
// valid stand-in while absent. Issues about absent names are dropped afterwards.
const SERVER_SECRET_STAND_INS = {
  SCOOPS_PDV_PREVIEW_TOKEN_SECRET: 'x'.repeat(32),
  SCOOPS_BILLING_TRIAL_EMAIL_HASH_SECRET: 'x'.repeat(32),
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  ASAAS_API_KEY: 'x',
  ASAAS_WEBHOOK_TOKEN: 'x'.repeat(32),
  RESEND_API_KEY: 'x',
}

// The Vite config maps these settings onto the browser schema the same way.
const BROWSER_SETTING_NAMES = {
  scoopsServerAppUrl: 'VITE_SCOOPS_SERVER_APP_URL',
  scoopsServerApiPrefix: 'VITE_SCOOPS_SERVER_API_PREFIX',
  scoopsWebAppMode: 'VITE_SCOOPS_WEB_APP_MODE',
  sentryDsn: 'VITE_SENTRY_DSN',
  scoopsReleaseSha: 'VITE_SCOOPS_RELEASE_SHA',
  posthogEnabled: 'VITE_POSTHOG_ENABLED',
  posthogProjectToken: 'VITE_POSTHOG_PROJECT_TOKEN',
  posthogApiHost: 'VITE_POSTHOG_API_HOST',
}

export function validateDeployEnv({ app, env, mode, releaseSha, schema }) {
  if (!SCHEMA_MODULES[app]) throw new Error(`Unknown app: ${app}`)

  return [
    ...findMissingSettings(app, env),
    ...findModeMismatches(app, env, mode),
    ...findInsecureUrls(app, env),
    ...(app === 'web' ? findWebMismatches(env, releaseSha) : []),
    ...findSchemaIssues(app, env, releaseSha, schema),
  ]
}

function findMissingSettings(app, env) {
  return REQUIRED_SETTINGS[app]
    .filter((name) => !env[name])
    .map((name) => `${name} is required`)
}

function findModeMismatches(app, env, mode) {
  return MODE_SETTINGS[app]
    .filter((name) => env[name] && env[name] !== mode)
    .map((name) => `${name} must be ${mode} for this environment`)
}

function findInsecureUrls(app, env) {
  return HTTPS_SETTINGS[app]
    .filter((name) => env[name] && !isHttpsUrl(env[name]))
    .map((name) => `${name} must be an https URL`)
}

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

function findWebMismatches(env, releaseSha) {
  const issues = []
  if ((env.VITE_SENTRY_DSN ?? '') !== (env.SENTRY_DSN ?? '')) {
    issues.push('VITE_SENTRY_DSN must equal SENTRY_DSN')
  }
  for (const name of ['SCOOPS_RELEASE_SHA', 'VITE_SCOOPS_RELEASE_SHA']) {
    if (env[name] !== releaseSha) issues.push(`${name} must be the release SHA`)
  }
  return issues
}

function findSchemaIssues(app, env, releaseSha, schema) {
  const input =
    app === 'web'
      ? toBrowserEnv(env)
      : {
          ...SERVER_SECRET_STAND_INS,
          ...env,
          SCOOPS_RELEASE_SHA: env.SCOOPS_RELEASE_SHA ?? releaseSha,
        }
  const result = schema.safeParse(input)
  if (result.success) return []

  return result.error.issues
    .map(({ path, message }) => {
      const key = String(path[0] ?? '')
      const name = app === 'web' ? (BROWSER_SETTING_NAMES[key] ?? key) : key
      return { name, message }
    })
    .filter(({ name }) => !PARTIAL_APPS.has(app) || name in env)
    .map(({ name, message }) => `${name || 'environment'}: ${message}`)
}

function toBrowserEnv(env) {
  return Object.fromEntries(
    Object.entries(BROWSER_SETTING_NAMES).map(([key, name]) => [key, env[name]]),
  )
}

export async function loadSchema(app) {
  const schemaModule = SCHEMA_MODULES[app]
  if (!schemaModule) throw new Error(`Unknown app: ${app}`)
  const loaded = await import(new URL(schemaModule.path, import.meta.url).href)
  return loaded[schemaModule.exportName]
}

function parseArguments([app, envFilePath, ...options]) {
  const values = {}
  for (let index = 0; index < options.length; index += 2) {
    values[options[index]] = options[index + 1]
  }
  const mode = values['--mode']
  const releaseSha = values['--release-sha']
  if (!app || !envFilePath || !mode || !releaseSha) {
    throw new Error(
      'Usage: validate-deploy-env.mjs <server|web> <env-file> --mode <stg|prod> --release-sha <sha>',
    )
  }
  return { app, envFilePath, mode, releaseSha }
}

async function main(argv) {
  const { app, envFilePath, mode, releaseSha } = parseArguments(argv)
  const env = parseDotenv(await readFile(envFilePath, 'utf8'))
  const schema = await loadSchema(app)
  const issues = validateDeployEnv({ app, env, mode, releaseSha, schema })

  if (issues.length > 0) {
    console.error(`The ${app} env file is invalid for ${mode}:`)
    for (const issue of issues) console.error(`  - ${issue}`)
    process.exitCode = 1
    return
  }
  console.log(`The ${app} env file is valid for ${mode}.`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await main(process.argv.slice(2))
}
