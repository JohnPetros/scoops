/**
 * Test ownership policy for the repository.
 *
 * `required` and `allowed` are the only source categories that may own a
 * direct test. `indirect` is intentionally explicit: those boundaries are
 * verified through their consumers and must not acquire a file-local test.
 * Web UI direct ownership is limited to widget folders; browser boundaries
 * are listed separately and do not include a committed real-service suite.
 */
export default {
  sourcePatterns: {
    required: [
      'packages/core/src/**/use-cases/*.ts',
      'apps/server/src/**/rest/controllers/*.controller.ts',
    ],
    allowed: [
      'apps/server/src/configure-http-app.ts',
      'apps/server/src/**/messaging/**/jobs/*.ts',
      'apps/server/src/**/messaging/outbox/*.ts',
      'apps/server/src/**/database/cutover/**/*.ts',
      'apps/web/src/middlewares/*.ts',
      'apps/web/src/rest/controllers/**/*.ts',
      'apps/web/src/server/**/*.ts',
      'apps/web/src/ui/**/widgets/**/*.ts',
      'apps/web/src/ui/**/widgets/**/*.tsx',
      'apps/web/src/ui/communication/contexts/notification-shell-context/use-notification-shell-provider.ts',
    ],
    indirect: [
      'apps/web/src/constants/browser-env.ts',
      'apps/web/src/rest/axios/**/*.ts',
      'apps/web/src/rest/tanstack/**/*.ts',
      'apps/web/src/server/auth/resolve-auth-session.ts',
      'apps/server/src/shared/messaging/inngest/inngest-broker.ts',
      'apps/server/src/communication/provision/email/**/*.ts',
      'apps/server/src/**/provision/**/*.ts',
      'apps/server/src/identity/provision/better-auth/**/*.ts',
      'apps/server/src/shared/database/drizzle/database-transaction-context.ts',
      'apps/server/src/shared/rest/bootstrap/**/*.ts',
      'apps/server/src/**/database/drizzle/models/**/*.ts',
      'apps/server/src/**/database/drizzle/repositories/**/*.ts',
      'apps/server/src/**/database/drizzle/drizzle-client.ts',
      'apps/server/src/**/database/drizzle/database.module.ts',
      'apps/server/src/**/database/fixtures/**/*.ts',
      'apps/server/src/**/database/mappers/**/*.ts',
      'apps/web/src/rest/services/**/*.ts',
      'apps/web/src/provision/**/*.ts',
      'apps/web/src/ui/**/hooks/*-action.ts',
      'apps/web/src/ui/**/hooks/*-actions.ts',
      'apps/web/src/ui/**/hooks/*-query.ts',
      'apps/web/src/ui/**/hooks/*-queries.ts',
    ],
    excluded: [
      'apps/**/src/**/index.ts',
      'apps/**/src/**/index.tsx',
      'apps/**/src/**/fixtures/**/*.ts',
      'apps/**/src/**/mocks/**/*.ts',
      'apps/**/src/**/tests/**/*.ts',
      'apps/**/src/**/tests/**/*.tsx',
      'apps/**/src/**/*.d.ts',
      'apps/**/src/**/*.generated.ts',
      'packages/**/src/**/index.ts',
      'packages/**/src/**/fixtures/**/*.ts',
      'packages/**/src/**/mocks/**/*.ts',
      'packages/**/src/**/tests/**/*.ts',
      'packages/**/src/**/*.d.ts',
      'packages/**/src/**/*.generated.ts',
    ],
  },
  boundaryTestPatterns: [
    'apps/web/tests/**/*.test.ts',
    'apps/web/tests/**/*.test.tsx',
    'apps/web/tests/communication/layouts/notification-toast.layout.test.ts',
    'apps/web/tests/health/*.test.ts',
    'apps/server/src/**/messaging/**/jobs/**/*.test.ts',
    'apps/server/src/**/templates/**/*.test.ts',
    'apps/server/src/**/templates/**/*.test.tsx',
    'apps/web/src/ui/**/widgets/**/*.test.ts',
    'apps/web/src/ui/**/widgets/**/*.test.tsx',
    'apps/web/src/ui/communication/contexts/notification-shell-context/tests/use-notification-shell-provider.test.ts',
    'apps/web/src/middlewares/tests/*.test.ts',
    'apps/web/src/server/**/tests/*.test.ts',
  ],
  testPathRules: [
    {
      pattern: 'packages/core/src/**/use-cases/**/*.test.ts',
      requiredDirectory: 'tests',
    },
    {
      pattern: 'apps/server/src/**/rest/controllers/**/*.test.ts',
      requiredDirectory: 'tests',
    },
    {
      pattern: 'apps/server/src/**/messaging/inngest/jobs/**/*.test.ts',
      requiredDirectory: 'tests',
    },
    {
      pattern: 'apps/web/src/rest/controllers/**/*.test.ts',
      requiredDirectory: 'tests',
    },
    {
      pattern: 'apps/web/src/ui/**/widgets/**/*.test.ts',
      requiredDirectory: 'tests',
    },
    {
      pattern: 'apps/web/src/ui/**/widgets/**/*.test.tsx',
      requiredDirectory: 'tests',
    },
    {
      pattern:
        'apps/web/src/ui/communication/contexts/notification-shell-context/tests/use-notification-shell-provider.test.ts',
      requiredDirectory: 'tests',
    },
  ],
  forbiddenTestPatterns: [
    'apps/web/src/constants/tests/browser-env.test.ts',
    'apps/web/src/rest/axios/tests/axios-rest-client.test.ts',
    'apps/web/src/server/auth/tests/resolve-auth-session.test.ts',
    'apps/server/src/shared/messaging/inngest/inngest-broker.test.ts',
    'apps/web/src/rest/services/**/*.test.ts',
    'apps/web/src/rest/services/**/*.test.tsx',
    'apps/web/src/ui/**/hooks/tests/**/*.test.ts',
    'apps/web/src/ui/**/hooks/tests/**/*.test.tsx',
  ],
}
